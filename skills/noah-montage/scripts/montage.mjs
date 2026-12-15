#!/usr/bin/env node
// Noah Studio : monte un reel 9:16 sur le vrai son.
// Usage :
//   node montage.mjs --son <son> --cale cale.json --debut 49.6 --fin 64.6 [--paroles paroles.json]
//     [--accroche "texte"] [--rotation 0|90|-90|180] [--cadrage 0.5] [--etalonnage auto|non]
//     [--mesures 2] [--majuscules oui|non] [--apercu] [--sortie fichier.mp4] [--style karaoke|brat-justifie|...]
//   Vidéo lyricale sans l'artiste : remplace --cale par --fond <dossier de vidéos> (Pexels ou les siennes)
//     ou par --fond-uni [#couleur] (fond uni, couleur du style par défaut). --couleur-style #hex : change la couleur du style.
// - cale.json : sortie de caler.mjs (où chaque rush se place dans le son).
// - --debut/--fin : le passage du son à garder (en secondes dans le son).
// - plusieurs rushes : on change de rush toutes les --mesures mesures, pile sur le temps fort.
// - --apercu : petit rendu rapide (540x960) pour valider avant le rendu final.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { HOME, run, outil, profil, ensureFonts, assHeader, burnArgs } from './lib.mjs';
import { STYLES } from './styles.mjs';

const args = process.argv.slice(2);
const val = (n, d = null) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const SON = val('--son'), CALE = val('--cale'), FOND = val('--fond'), UNI = args.includes('--fond-uni');
const STYLE = val('--style', 'karaoke');
if (!STYLES[STYLE]) { console.error(`ERREUR : style inconnu. Styles : ${Object.keys(STYLES).join(', ')}`); process.exit(1); }
const DEBUT = Number(val('--debut')), FIN = Number(val('--fin'));
const APERCU = args.includes('--apercu');
const W = APERCU ? 540 : 1080, H = APERCU ? 960 : 1920, FPS = 30;
if (!SON || !(CALE || FOND || UNI) || !(FIN > DEBUT)) { console.error('Usage : node montage.mjs --son <son> (--cale cale.json | --fond <dossier> | --fond-uni) --debut <s> --fin <s> [options]'); process.exit(1); }

const P = profil();
await ensureFonts();
const cale = CALE ? JSON.parse(fs.readFileSync(CALE, 'utf8')).rushes.filter((r) => r.ok) : [];
if (CALE && !cale.length) { console.error('ERREUR : aucun rush bien calé sur ce son.'); process.exit(2); }
// Vidéos de fond (vidéo lyricale) : un dossier ou un fichier
const fonds = FOND ? (fs.statSync(FOND).isDirectory() ? fs.readdirSync(FOND).filter((f) => /\.(mp4|mov|m4v|webm)$/i.test(f)).sort().map((f) => path.join(FOND, f)) : [FOND]) : [];
if (FOND && !fonds.length) { console.error('ERREUR : aucune vidéo dans ' + FOND); process.exit(2); }

const WORK = path.join(HOME, '.travail', `montage-${Date.now()}`); fs.mkdirSync(WORK, { recursive: true });
const day = new Date().toISOString().slice(0, 10);
const OUT = val('--sortie') || path.join(HOME, 'montage', 'exports', `${day}-${(P.son || 'reel').replace(/[^\w-]+/g, '-').toLowerCase()}-${Math.round(DEBUT)}s${APERCU ? '-apercu' : ''}.mp4`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });

// ---------- 1. Les temps forts du son (pour couper pile sur le rythme) ----------
async function pcm(file, sr) {
  return new Promise((resolve) => {
    const p = spawn(outil('ffmpeg'), ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-'], { windowsHide: true });
    const c = []; p.stdout.on('data', (d) => c.push(d)); p.on('close', () => { const b = Buffer.concat(c); resolve(new Float32Array(b.buffer, b.byteOffset, b.length >> 2)); });
  });
}
async function beatGrid() {
  const SR = 8000, HOP = 80, x = await pcm(SON, SR);
  const n = Math.floor(x.length / HOP), e = new Float32Array(n), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < HOP; j++) s += x[i * HOP + j] ** 2; e[i] = Math.log(1e-9 + s / HOP); }
  for (let i = 1; i < n; i++) o[i] = Math.max(0, e[i] - e[i - 1]);
  // tempo : autocorrélation des attaques entre 70 et 180 BPM
  let bestLag = 50, best = -1;
  for (let lag = Math.round(6000 / 180); lag <= Math.round(6000 / 70); lag++) { let s = 0; for (let i = 0; i + lag < n; i++) s += o[i] * o[i + lag]; if (s > best) { best = s; bestLag = lag; } }
  // phase : là où les attaques tombent le plus souvent sur la grille
  let bestPh = 0, bp = -1;
  for (let ph = 0; ph < bestLag; ph++) { let s = 0; for (let i = ph; i < n; i += bestLag) s += o[i]; if (s > bp) { bp = s; bestPh = ph; } }
  const period = bestLag / 100, beats = [];
  for (let t = bestPh / 100; t < n / 100; t += period) beats.push(t);
  return { bpm: +(60 / period).toFixed(1), beats, period };
}

// ---------- 2. Le découpage : quel rush à quel moment ----------
const covers = (r, t) => t >= r.debut_dans_le_son + r.zone_calee[0] - 0.01 && t <= r.debut_dans_le_son + r.zone_calee[1] + 0.01;
const grid = await beatGrid();
const MESURES = Number(val('--mesures', 2));
const cutEvery = grid.period * 4 * MESURES;
const cuts = [DEBUT];
if (cale.length > 1 || fonds.length) {
  const firstBeat = grid.beats.find((b) => b > DEBUT + cutEvery * 0.5);
  for (let t = firstBeat ?? FIN; t < FIN - 1; t += cutEvery) cuts.push(t);
}
cuts.push(FIN);
const segments = [];
let last = -1;
const dureeDe = async (f) => Number((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])).out) || 0;
if (UNI) segments.push({ uni: true, duree: FIN - DEBUT });
else if (fonds.length) {
  // un plan par coupe, chaque vidéo à son tour ; on prend le milieu de la vidéo (souvent le plus beau moment)
  const durs = await Promise.all(fonds.map(dureeDe));
  for (let i = 0; i < cuts.length - 1; i++) {
    const k = i % fonds.length, d = cuts[i + 1] - cuts[i], dur = durs[k];
    segments.push({ rush: fonds[k], depuis: Math.max(0, Math.min(dur - d - 0.1, dur * 0.3)), duree: d, boucle: dur < d + 0.2 });
  }
}
for (let i = 0; CALE && i < cuts.length - 1; i++) {
  const [a, b] = [cuts[i], cuts[i + 1]];
  const ok = cale.map((r, k) => ({ r, k })).filter(({ r }) => covers(r, a) && covers(r, b));
  if (!ok.length) { console.error(`ERREUR : aucun rush ne couvre ${a.toFixed(1)} à ${b.toFixed(1)} s du son. Choisis un passage entre ${Math.min(...cale.map((r) => r.debut_dans_le_son + r.zone_calee[0])).toFixed(1)} et ${Math.max(...cale.map((r) => r.debut_dans_le_son + r.zone_calee[1])).toFixed(1)} s.`); process.exit(3); }
  const pick = ok.find(({ k }) => k !== last) || ok[0];
  last = pick.k;
  segments.push({ rush: pick.r.rush, depuis: a - pick.r.debut_dans_le_son, duree: b - a });
}

// ---------- 3. Image : rotation, cadrage 9:16, étalonnage ----------
const ROT = Number(val('--rotation', 0));
const rotF = ROT === 90 ? 'transpose=1,' : ROT === -90 || ROT === 270 ? 'transpose=2,' : ROT === 180 ? 'hflip,vflip,' : '';
const CAD = Math.min(1, Math.max(0, Number(val('--cadrage', 0.5))));
// Mesure la lumière sur plusieurs images (en 8 bits), en ignorant les images noires (main devant l'objectif).
async function mesure(file, t) {
  const r = await run('ffmpeg', ['-v', 'error', '-ss', String(Math.max(0, t)), '-i', file, '-frames:v', '1', '-vf', 'format=yuv420p,signalstats,metadata=print:file=-', '-f', 'null', '-']);
  const g = (k) => Number((r.out.match(new RegExp(`signalstats\\.${k}=([\\d.]+)`)) || [])[1]);
  return { min: g('YMIN'), low: g('YLOW'), high: g('YHIGH'), max: g('YMAX'), avg: g('YAVG'), sat: g('SATAVG') };
}
// Image plate (filmée en log ou trop douce) : on étire la lumière pour retrouver vrais noirs et vrais blancs,
// puis on rend un peu de couleur. Image déjà contrastée : on ne touche à rien.
const ET = val('--etalonnage', CALE ? 'auto' : 'non');
let grade = '';
if (ET !== 'non' && !UNI) {
  const pts = segments.flatMap((s) => [0.2, 0.5, 0.8].map((f) => ({ f: s.rush, t: s.depuis + s.duree * f })));
  const m = (await Promise.all(pts.map((p) => mesure(p.f, p.t)))).filter((x) => x.avg > 40 && Number.isFinite(x.min));
  if (m.length) {
    const avg = (k) => m.reduce((t, x) => t + x[k], 0) / m.length;
    const lo = avg('min'), hi = (avg('high') + avg('max')) / 2, sat = avg('sat');
    const plat = hi - lo < 170, terne = sat < 22;
    if (ET === 'oui' || plat || terne) {
      const cl = (v, a, b) => Math.min(b, Math.max(a, v));
      const a = plat ? cl((lo - 16) / 219 - 0.01, 0, 0.35) : 0, b = plat ? cl((hi - 16) / 219 + 0.02, 0.6, 1) : 1;
      grade = `,colorlevels=rimin=${a.toFixed(3)}:gimin=${a.toFixed(3)}:bimin=${a.toFixed(3)}:rimax=${b.toFixed(3)}:gimax=${b.toFixed(3)}:bimax=${b.toFixed(3)},eq=saturation=${terne ? 1.5 : 1.15}:gamma=1.05`;
    }
    console.log(`Image : ${grade ? `plate ou terne (lumière ${Math.round(lo)}-${Math.round(hi)}, couleur ${sat.toFixed(0)}), étalonnage appliqué` : 'déjà contrastée, rien touché'}`);
  }
}
// ---------- Le style choisi (textes + look de l'image) ----------
const D = FIN - DEBUT, k = W / 1080;
const parolesFile = val('--paroles');
const motsRel = parolesFile ? JSON.parse(fs.readFileSync(parolesFile, 'utf8')).filter((w) => w.fin > DEBUT && w.debut < FIN).map((w) => ({ ...w, debut: w.debut - DEBUT, fin: w.fin - DEBUT })) : [];
const rendu = STYLES[STYLE].rendu({ mots: motsRel, W, H, k, P, D, fondUni: UNI, fondHex: /^#?[0-9a-f]{6}$/i.test(val('--fond-uni') || '') ? '#' + val('--fond-uni').replace('#', '') : null, MAJ: val('--majuscules', 'oui') !== 'non', accroche: val('--accroche'), couleurStyle: val('--couleur-style') });
const look = val('--look', 'oui') === 'non' ? '' : rendu.look;
const vf = `${FOND ? '' : rotF}scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}:(iw-${W})*${CAD}:(ih-${H})/2,fps=${FPS},format=yuv420p${grade}${look}${grade || look ? ',format=yuv420p' : ''}`;
// format=yuv420p AVANT l'étalonnage : sur une source 10 bits (ProRes, log), colorlevels donne une image noire.

const parts = [];
for (const [i, s] of segments.entries()) {
  const f = path.join(WORK, `seg${i}.mp4`);
  const fondUni = (val('--fond-uni') && /^#?[0-9a-f]{6}$/i.test(val('--fond-uni')) ? val('--fond-uni') : rendu.fond).replace('#', '0x');
  const src = s.uni ? ['-f', 'lavfi', '-i', `color=c=${fondUni}:s=${W}x${H}:r=${FPS}:d=${s.duree.toFixed(3)}`] : [...(s.boucle ? ['-stream_loop', '-1'] : []), '-ss', s.depuis.toFixed(3), '-i', s.rush];
  // vidéo de fond + look : chaque plan est d'abord remis à niveau (vrais noirs, vrais blancs) pour que la teinte garde le détail
  let vfs = vf;
  if (FOND && look && rendu.niveler) { // (aucun style ne le demande : on garde la vraie lumière des plans)
    const m = await mesure(s.rush, s.depuis + s.duree / 2);
    if (Number.isFinite(m.low) && Number.isFinite(m.high) && m.high - m.low < 140) { // seulement un plan plat ou trop sombre
      const a = Math.max(0, (m.low - 16) / 219 - 0.03), z = Math.min(1, Math.max(a + 0.15, (m.high - 16) / 219 + 0.06));
      vfs = vf.replace(look, `,colorlevels=rimin=${a.toFixed(3)}:gimin=${a.toFixed(3)}:bimin=${a.toFixed(3)}:rimax=${z.toFixed(3)}:gimax=${z.toFixed(3)}:bimax=${z.toFixed(3)}${look}`);
    }
  }
  const r = await run('ffmpeg', ['-v', 'error', '-y', ...src, '-t', s.duree.toFixed(3), '-an', '-vf', s.uni ? 'format=yuv420p' : vfs, '-c:v', 'libx264', '-preset', APERCU ? 'veryfast' : 'medium', '-crf', APERCU ? '26' : '17', f]);
  if (r.code !== 0) { console.error('ERREUR image :', r.err.slice(-400)); process.exit(4); }
  parts.push(f);
}
fs.writeFileSync(path.join(WORK, 'liste.txt'), parts.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));

// ---------- 4. Textes du style ----------
const ass = path.join(WORK, 'textes.ass');
fs.writeFileSync(ass, assHeader(rendu.styles, W, H) + rendu.events.join('\n') + '\n', 'utf8');
const b = await burnArgs(ass); b.prepare();

// ---------- 5. Assemblage : image + textes + le vrai son (propre, pas celui du micro) ----------
const r = await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'liste.txt', '-ss', DEBUT.toFixed(3), '-t', D.toFixed(3), '-i', SON,
  '-filter_complex', `[0:v]${b.filter}[v];[1:a]afade=t=in:d=0.08,afade=t=out:st=${(D - 0.25).toFixed(3)}:d=0.25[a]`,
  '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', APERCU ? 'veryfast' : 'medium', '-crf', APERCU ? '26' : '18', '-maxrate', '25M', '-bufsize', '50M', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', D.toFixed(3), OUT], { cwd: WORK });
if (r.code !== 0 || !fs.existsSync(OUT)) { console.error('ERREUR assemblage :', r.err.slice(-600)); process.exit(5); }
fs.rmSync(WORK, { recursive: true, force: true });
console.log(`OK : ${OUT}`);
console.log(`${segments.length} plan(s), ${D.toFixed(1)} s, tempo ${grid.bpm} BPM, style ${STYLES[STYLE].nom}`);
