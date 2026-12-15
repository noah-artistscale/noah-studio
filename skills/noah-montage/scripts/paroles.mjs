#!/usr/bin/env node
// Noah Studio : les paroles d'un passage du son, mot par mot, avec leur moment exact.
// Usage :
//   node paroles.mjs <son> --debut 49.6 --fin 90.3 [--texte mes-paroles.txt] [--elevenlabs] [--sortie dossier]
// Sans --texte : Whisper (gratuit, sur l'ordinateur) écoute le passage et écrit les paroles.
// Avec --texte : on garde SES paroles (le texte exact), et on prend seulement le moment de chaque mot.
// --elevenlabs : calage plus précis par ElevenLabs (clé rangée dans le coffre de l'ordinateur), avec --texte.
// Sortie : paroles.json [{mot, debut, fin}] (secondes dans le son) + paroles.txt (une ligne par phrase, à corriger).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { run, HOME, findWhisper } from './lib.mjs';
import { readKey } from './cle.mjs';

const args = process.argv.slice(2);
const val = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const song = args[0];
const debut = Number(val('--debut') ?? 0), fin = Number(val('--fin') ?? 0);
const texte = val('--texte');
const out = val('--sortie') || path.join(HOME, 'montage', 'travail');
if (!song || !fs.existsSync(song) || !(fin > debut)) { console.error('Usage : node paroles.mjs <son> --debut <s> --fin <s> [--texte paroles.txt] [--elevenlabs]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });

const seg = path.join(out, 'passage.wav');
await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(debut), '-t', String(fin - debut), '-i', song, '-ac', '1', '-ar', '16000', seg]);

// --- Whisper (gratuit) ---

async function whisperWords() {
  const w = findWhisper();
  if (!w) { console.error('ERREUR : Whisper introuvable. Relance l\'installation de Noah Studio.'); process.exit(2); }
  const base = path.join(out, 'whisper');
  const r = await run(w.bin, ['-m', w.model, '-f', seg, '-l', 'fr', '-ml', '1', '-sow', '-oj', '-of', base], { timeout: 1800000 });
  if (!fs.existsSync(base + '.json')) { console.error('ERREUR Whisper :', r.err.slice(-400)); process.exit(3); }
  const d = JSON.parse(fs.readFileSync(base + '.json', 'utf8'));
  return d.transcription.map((s) => ({ mot: s.text.trim(), debut: s.offsets.from / 1000, fin: s.offsets.to / 1000 })).filter((x) => x.mot && !/^\[.*\]$/.test(x.mot));
}

// --- ElevenLabs (option, plus précis) ---
async function elevenWords(text) {
  const key = await readKey();
  if (!key) { console.error('ERREUR : pas de clé ElevenLabs rangée. Dis « range ma clé ElevenLabs ».'); process.exit(4); }
  const fd = new FormData();
  fd.append('file', new Blob([fs.readFileSync(seg)]), 'passage.wav');
  fd.append('text', text);
  const r = await fetch('https://api.elevenlabs.io/v1/forced-alignment', { method: 'POST', headers: { 'xi-api-key': key }, body: fd });
  if (!r.ok) { console.error(`ERREUR ElevenLabs ${r.status} : ${(await r.text()).slice(0, 300)}`); process.exit(5); }
  const j = await r.json();
  return (j.words || []).map((w) => ({ mot: w.text.trim(), debut: w.start, fin: w.end })).filter((w) => w.mot);
}
// --- Ses paroles à lui (le texte exact), calées sur les moments entendus par Whisper ---
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
function lcs(a, b) {
  const n = a.length, m = b.length, dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] && a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const match = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m;) { if (a[i] && a[i] === b[j]) { match[i] = j; i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  return { score: dp[0][0], match };
}
// Lit le texte collé : une ligne = une phrase à l'écran. Les titres de partie ([Refrain], Couplet 1 :) sont ignorés.
function lireParoles(raw) {
  const words = []; let ligne = 0;
  for (const l of raw.split(/\r?\n/)) {
    const t = l.trim();
    if (!t || /^[\[(].*[\])]$/.test(t) || /^(refrain|couplet|pont|intro|outro|hook|chorus|verse|bridge)\b.{0,12}:?$/i.test(t)) continue;
    for (const w of t.split(/\s+/)) words.push({ mot: w, ligne });
    ligne++;
  }
  return words;
}
// Le passage filmé n'est qu'un bout de la chanson : on cherche les lignes de ses paroles qui collent le mieux à ce qu'on entend.
function trouverPassage(user, heard) {
  const b = heard.map((h) => norm(h.mot)), a = user.map((w) => norm(w.mot));
  const L = Math.min(a.length, Math.round(b.length * 1.4) + 8);
  const starts = user.map((w, i) => (i === 0 || w.ligne !== user[i - 1].ligne ? i : -1)).filter((i) => i >= 0);
  let best = { score: -1, s: 0 };
  for (const s of starts) { const r = lcs(a.slice(s, s + L), b); if (r.score > best.score) best = { score: r.score, s }; }
  const win = user.slice(best.s, best.s + L);
  const { match } = lcs(win.map((w) => norm(w.mot)), b);
  const idx = match.map((m, i) => (m >= 0 ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return null;
  // du début de la ligne du 1er mot retrouvé à la fin de la ligne du dernier
  let i0 = idx[0], i1 = idx[idx.length - 1];
  while (i0 > 0 && win[i0 - 1].ligne === win[i0].ligne) i0--;
  while (i1 < win.length - 1 && win[i1 + 1].ligne === win[i1].ligne) i1++;
  const res = win.slice(i0, i1 + 1).map((w, k) => { const m = match[i0 + k]; return { ...w, debut: m >= 0 ? heard[m].debut : null, fin: m >= 0 ? heard[m].fin : null }; });
  // mots non entendus : répartis entre leurs voisins (0,25 s par mot avant le premier / après le dernier)
  const n = res.length;
  for (let i = 0; i < n; i++) {
    if (res[i].debut != null) continue;
    let p = i - 1; while (p >= 0 && res[p].debut == null) p--;
    let q = i + 1; while (q < n && res[q].debut == null) q++;
    if (p < 0) { res[i].debut = res[q].debut - 0.25 * (q - i); res[i].fin = res[i].debut + 0.25; continue; }
    if (q >= n) { res[i].debut = res[p].fin + 0.25 * (i - p - 1); res[i].fin = res[i].debut + 0.25; continue; }
    const t0 = res[p].fin, t1 = res[q].debut, k = i - p, span = q - p;
    res[i].debut = t0 + ((t1 - t0) * (k - 1)) / span; res[i].fin = t0 + ((t1 - t0) * k) / span;
  }
  return { mots: res, entendus: idx.length, total: n, lignes: [win[i0].ligne + 1, win[i1].ligne + 1] };
}

let words, note = '';
if (texte) {
  const user = lireParoles(fs.readFileSync(texte, 'utf8'));
  if (!user.length) { console.error('ERREUR : le fichier de paroles est vide.'); process.exit(6); }
  const found = trouverPassage(user, await whisperWords());
  if (!found) { console.error('ERREUR : aucun mot de tes paroles n\'a été entendu dans ce passage. Vérifie le son ou le passage choisi.'); process.exit(7); }
  words = found.mots;
  const part = found.entendus / found.total;
  note = ` · passage trouvé : lignes ${found.lignes[0]} à ${found.lignes[1]} de tes paroles · ${found.entendus}/${found.total} mots entendus${part < 0.5 ? ' · DOUTEUX : ces paroles ressemblent peu au passage, vérifie' : ''}`;
  if (args.includes('--elevenlabs')) {
    // calage plus fin : on envoie seulement les lignes du passage
    const el = await elevenWords(words.map((w) => w.mot).join(' '));
    if (el.length === words.length) { words = words.map((w, k) => ({ ...w, debut: el[k].debut, fin: el[k].fin })); note += ' · calage ElevenLabs'; }
    else note += ' · ElevenLabs n\'a pas rendu le même nombre de mots, calage Whisper gardé';
  }
} else {
  words = await whisperWords();
  // sans paroles fournies : une ligne par phrase (ponctuation, majuscule ou silence de plus de 0,6 s)
  let ligne = 0;
  words = words.map((w, i) => { const r = { ...w, ligne }; const nx = words[i + 1]; if (nx && (/[.!?;:,]$/.test(w.mot) || nx.debut - w.fin > 0.6 || /^\p{Lu}/u.test(nx.mot))) ligne++; return r; });
  note = ' · transcription automatique : relis-la, Whisper peut se tromper de mot';
}

const shifted = words.map((w) => ({ mot: w.mot, ligne: w.ligne, debut: +(w.debut + debut).toFixed(3), fin: +(w.fin + debut).toFixed(3) }));
fs.writeFileSync(path.join(out, 'paroles.json'), JSON.stringify(shifted, null, 2), 'utf8');
const lines = [];
shifted.forEach((w, i) => { if (i === 0 || w.ligne !== shifted[i - 1].ligne) lines.push([]); lines[lines.length - 1].push(w.mot); });
fs.writeFileSync(path.join(out, 'paroles.txt'), lines.map((l) => l.join(' ')).join('\n') + '\n', 'utf8');
console.log(`OK : ${shifted.length} mots${note}. Paroles : ${path.join(out, 'paroles.txt')}`);
