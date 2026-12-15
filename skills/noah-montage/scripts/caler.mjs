#!/usr/bin/env node
// Noah Studio : trouve où chaque rush se place dans le vrai son (le rush a été filmé pendant que le son tournait).
// Usage : node caler.mjs <son.mp3|wav> <rush1> [rush2 ...] [--json sortie.json]
// Sortie : pour chaque rush, « debut_dans_le_son » (secondes) : le moment du son qui correspond à la 1re image du rush,
// et une note de confiance. Confiance < 3 = le rush ne contient probablement pas ce son.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { outil } from './lib.mjs';

const args = process.argv.slice(2);
const ji = args.indexOf('--json');
const jsonOut = ji >= 0 ? args[ji + 1] : null;
const files = args.filter((a, i) => a !== '--json' && args[i - 1] !== '--json');
const [song, ...rushes] = files;
if (!song || !rushes.length) { console.error('Usage : node caler.mjs <son> <rush1> [rush2 ...] [--json sortie.json]'); process.exit(1); }

const SR = 8000, HOP = 80; // 10 ms par point d'enveloppe

function decode(file) {
  return new Promise((resolve, reject) => {
    const p = spawn(outil('ffmpeg'), ['-v', 'error', '-i', file, '-map', '0:a:0', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { windowsHide: true });
    const chunks = []; let err = '';
    p.stdout.on('data', (d) => chunks.push(d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      const b = Buffer.concat(chunks);
      if (code !== 0 || b.length < SR * 4) return reject(new Error(`Pas de son lisible dans ${path.basename(file)} ${err.slice(-200)}`));
      resolve(new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4)));
    });
  });
}

// Enveloppe des attaques (là où le son « frappe ») : robuste au micro du téléphone et à la pièce.
function onsets(x) {
  const n = Math.floor(x.length / HOP), e = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < HOP; j++) { const v = x[i * HOP + j]; s += v * v; } e[i] = Math.log(1e-9 + s / HOP); }
  const o = new Float32Array(n);
  for (let i = 1; i < n; i++) o[i] = Math.max(0, e[i] - e[i - 1]);
  let m = 0; for (const v of o) m += v; m /= n;
  let sd = 0; for (const v of o) sd += (v - m) ** 2; sd = Math.sqrt(sd / n) || 1;
  for (let i = 0; i < n; i++) o[i] = (o[i] - m) / sd;
  return o;
}

function bestLag(a, b) {
  // corrélation de b (rush) glissé le long de a (son) ; lag = position de b[0] dans a (peut être négatif)
  let best = -Infinity, bestK = 0; const scores = [];
  for (let k = -b.length + 200; k < a.length - 200; k++) {
    let s = 0, n = 0;
    const i0 = Math.max(0, -k), i1 = Math.min(b.length, a.length - k);
    for (let i = i0; i < i1; i++) { s += a[i + k] * b[i]; n++; }
    if (n < 200) continue;
    s /= Math.sqrt(n);
    scores.push([k, s]);
    if (s > best) { best = s; bestK = k; }
  }
  // 2e meilleur pic, à plus de 0,5 s du premier : sert à la note de confiance
  let second = -Infinity;
  for (const [k, s] of scores) if (Math.abs(k - bestK) > 50 && s > second) second = s;
  const mean = scores.reduce((t, [, s]) => t + s, 0) / scores.length;
  const sd = Math.sqrt(scores.reduce((t, [, s]) => t + (s - mean) ** 2, 0) / scores.length) || 1;
  return { lag: bestK, score: best, confiance: +((best - mean) / sd).toFixed(1), ecart_second: +((best - second) / sd).toFixed(1) };
}

// Affinage à l'échantillon près (1/8000 s) autour du résultat grossier, sur l'enveloppe brute.
const env = (x) => { const y = new Float32Array(x.length); let p = 0; for (let i = 0; i < x.length; i++) { p = 0.99 * p + 0.01 * Math.abs(x[i]); y[i] = p; } return y; };
function refine(a, b, coarseSec, start = Math.min(SR * 2, Math.max(0, b.length - Math.min(b.length, SR * 12))), len = Math.min(b.length, SR * 12)) {
  let best = -Infinity, bestD = 0;
  for (let d = -SR * 0.03; d <= SR * 0.03; d += 4) {
    const off = Math.round(coarseSec * SR + d);
    let s = 0, ma = 0, mb = 0, n = 0;
    for (let i = start; i < start + len; i += 2) { const j = i + off; if (j < 0 || j >= a.length) continue; ma += a[j]; mb += b[i]; n++; }
    if (n < SR) continue; ma /= n; mb /= n;
    let va = 0, vb = 0;
    for (let i = start; i < start + len; i += 2) { const j = i + off; if (j < 0 || j >= a.length) continue; const x = a[j] - ma, y = b[i] - mb; s += x * y; va += x * x; vb += y * y; }
    const c = s / Math.sqrt(va * vb || 1);
    if (c > best) { best = c; bestD = d; }
  }
  return { sec: coarseSec + bestD / SR, corr: best };
}

const songPcm = await decode(song);
const songOn = onsets(songPcm);
const songEnv = env(songPcm);

// Vérifie, fenêtre par fenêtre (6 s, tous les 2 s), que le son du rush suit bien le vrai son au même calage.
// Renvoie la plus longue zone du rush bien calée (le son a pu être coupé ou relancé pendant la prise).
function zoneCalee(rushEnv, sec, dur) {
  const W = 6, STEP = 2, wins = [];
  for (let t = 0; t + W <= dur + 0.01; t += STEP) wins.push({ t, c: refine(songEnv, rushEnv, sec, Math.round(t * SR), W * SR).corr });
  // une seule fenêtre faible (un passage calme, un bruit) ne casse pas la zone ; deux de suite, oui
  let best = [0, 0], cur = null;
  wins.forEach((w, i) => {
    const weak = w.c < 0.15, nextWeak = (wins[i + 1]?.c ?? 1) < 0.15, prevWeak = (wins[i - 1]?.c ?? 1) < 0.15;
    if (!weak || (!nextWeak && !prevWeak && cur)) { cur = cur ? [cur[0], w.t + W] : [w.t, w.t + W]; if (cur[1] - cur[0] > best[1] - best[0]) best = [...cur]; }
    else cur = null;
  });
  return { zone: [+best[0].toFixed(1), +Math.min(dur, best[1]).toFixed(1)], fenetres: wins.map((w) => +w.c.toFixed(2)) };
}
const results = [];
for (const r of rushes) {
  try {
    const pcm = await decode(r);
    const res = bestLag(songOn, onsets(pcm));
    const coarse = res.lag * HOP / SR;
    const rushEnv = env(pcm);
    const rf = refine(songEnv, rushEnv, coarse), fine = rf.sec;
    const dur = pcm.length / SR;
    const zc = zoneCalee(rushEnv, fine, dur);
    const ok = res.confiance >= 3 && res.ecart_second >= 1.5 && rf.corr >= 0.2 && dur >= 3;
    results.push({ rush: r, debut_dans_le_son: +fine.toFixed(3), duree: +dur.toFixed(2), couvre: [+(fine).toFixed(2), +(fine + dur).toFixed(2)], confiance: res.confiance, ecart_second: res.ecart_second, ressemblance: +rf.corr.toFixed(2), zone_calee: zc.zone, fenetres: zc.fenetres, ok });
    console.log(`${ok ? 'OK' : 'DOUTEUX'} : ${path.basename(r)} commence à ${fine.toFixed(2)} s du son (confiance ${res.confiance}, écart ${res.ecart_second}, ressemblance ${rf.corr.toFixed(2)})${ok ? ` · bien calé de ${zc.zone[0]} à ${zc.zone[1]} s du rush` : ''}\n   fenêtres : ${zc.fenetres.join(' ')}`);
  } catch (e) {
    results.push({ rush: r, ok: false, erreur: e.message });
    console.log(`ERREUR : ${path.basename(r)} : ${e.message}`);
  }
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ son: song, rushes: results }, null, 2), 'utf8');
