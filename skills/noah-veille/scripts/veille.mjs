#!/usr/bin/env node
// Noah Studio : veille sur TikTok et Instagram. Classe les vidéos de chaque compte contre la médiane
// de SON compte, et capture les 3 premières secondes des meilleures.
// Usage :
//   node veille.mjs tiktok @artiste1 @artiste2 ... [--n 20] [--images]
//       TikTok, gratuit (yt-dlp).
//   node veille.mjs classer <videos.json> [--images]
//       Instagram (ou autre) : un fichier JSON déjà rempli par Claude depuis Treg ou Chrome, au format
//       [{"plateforme":"instagram","compte":"@x","url":"...","vues":123,"date":"AAAA-MM-JJ","legende":"...","video":"<lien mp4 direct, facultatif>"}]
// Sortie : ~/Documents/NoahStudio/veille/AAAA-MM-JJ/ (donnees.json, resultats.md, images/)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
const mode = args[0];
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? Number(args[i + 1]) : def; };
const flag = (name) => args.includes(name);
const items = args.slice(1).filter((a, i, all) => !a.startsWith('--') && all[i] !== undefined && all[i - 1 + 1 - 1] !== '--n' && !(i > 0 && all[i - 1] === '--n'));
const N = opt('--n', 20);
if (!['tiktok', 'classer'].includes(mode) || !items.length) {
  console.error('Usage : node veille.mjs tiktok @compte1 @compte2 [--n 20] [--images]  |  node veille.mjs classer <videos.json> [--images]');
  process.exit(1);
}

const day = new Date().toISOString().slice(0, 10);
const OUT = path.join(os.homedir(), 'Documents', 'NoahStudio', 'veille', day);
fs.mkdirSync(OUT, { recursive: true });

// Où trouver un outil (sur Mac : ffmpeg-full installé par Noah Studio).
function outil(nom) {
  const exe = process.platform === 'win32' ? `${nom}.exe` : nom;
  const dirs = [path.join(os.homedir(), 'Documents', 'NoahStudio', '.outils', 'bin')];
  if (process.platform === 'darwin') for (const b of ['/opt/homebrew', '/usr/local']) dirs.push(`${b}/opt/ffmpeg-full/bin`, `${b}/bin`);
  for (const d of dirs) { const f = path.join(d, exe); if (fs.existsSync(f)) return f; }
  return nom;
}
function run(cmd, argv, { timeout = 120000 } = {}) {
  return new Promise((resolve) => {
    const p = spawn(outil(cmd), argv, { env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }, windowsHide: true });
    let out = '', err = '';
    const t = setTimeout(() => p.kill(), timeout);
    p.stdout.on('data', (d) => (out += d.toString('utf8')));
    p.stderr.on('data', (d) => (err += d.toString('utf8')));
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -1, out, err: String(e) }); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}
const ytdlp = (argv, o) => run('yt-dlp', ['--no-warnings', '--encoding', 'utf-8', ...argv], o);
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
const fmt = (n) => (n == null ? '?' : Number(n).toLocaleString('fr-FR'));
const handle = (h) => '@' + String(h).replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/, '').replace(/^@/, '').replace(/[/?].*$/, '');

async function pool(list, size, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, list.length) }, async () => { while (i < list.length) { const k = i++; await fn(list[k], k); } }));
}

let videos = [];
const comptes = [];

if (mode === 'tiktok') {
  for (const raw of items) {
    const h = handle(raw);
    const r = await ytdlp(['--flat-playlist', '--playlist-end', String(N), '-J', `https://www.tiktok.com/${h}`], { timeout: 180000 });
    let entries = [];
    try { entries = JSON.parse(r.out).entries || []; } catch { /* rien */ }
    const vids = entries.filter((e) => e && e.view_count != null).map((e) => ({
      plateforme: 'tiktok', compte: h, url: e.url, vues: e.view_count, likes: e.like_count ?? null,
      date: e.timestamp ? new Date(e.timestamp * 1000).toISOString().slice(0, 10) : '', duree: e.duration ?? null,
      legende: (e.title || '').trim(),
    }));
    if (!vids.length) { comptes.push({ compte: h, plateforme: 'tiktok', trouve: false }); console.log(`PAS TROUVÉ ou aucune vidéo : ${h}`); continue; }
    videos.push(...vids);
    console.log(`OK : ${h} : ${vids.length} vidéos TikTok lues`);
  }
} else {
  const f = items[0];
  if (!fs.existsSync(f)) { console.error(`ERREUR : fichier introuvable : ${f}`); process.exit(1); }
  videos = JSON.parse(fs.readFileSync(f, 'utf8')).filter((v) => v && v.url && Number.isFinite(Number(v.vues)))
    .map((v) => ({ ...v, vues: Number(v.vues), compte: v.compte?.startsWith('@') ? v.compte : '@' + v.compte }));
  console.log(`OK : ${videos.length} vidéos lues dans ${path.basename(f)}`);
}

// Médiane par compte, puis « x sa médiane » pour chaque vidéo.
const byAccount = {};
for (const v of videos) (byAccount[`${v.plateforme}:${v.compte}`] ||= []).push(v);
for (const [key, list] of Object.entries(byAccount)) {
  const med = median(list.map((v) => v.vues));
  list.forEach((v) => { v.x_mediane = med ? +(v.vues / med).toFixed(1) : null; });
  const [plateforme, compte] = key.split(':');
  comptes.push({ compte, plateforme, trouve: true, videos_lues: list.length, mediane: med });
}
const ranked = [...videos].sort((a, b) => (b.x_mediane ?? 0) - (a.x_mediane ?? 0) || b.vues - a.vues);

async function firstSeconds(v, idx) {
  const dir = path.join(OUT, 'images'); fs.mkdirSync(dir, { recursive: true });
  const base = path.join(dir, `${idx + 1}-${v.plateforme}-${v.compte.replace('@', '')}`);
  const file = base + '.mp4', img = base + '.jpg';
  if (v.video) await run('ffmpeg', ['-y', '-v', 'error', '-t', '4', '-i', v.video, '-an', file], { timeout: 120000 });
  else await ytdlp(['-f', 'bv*[height<=854]/wv*/w', '--download-sections', '*0-4', '-o', file, v.url], { timeout: 180000 });
  if (!fs.existsSync(file)) return null;
  // 4 images côte à côte : 0 s, 0,7 s, 1,5 s, 2,5 s
  await run('ffmpeg', ['-y', '-v', 'error', '-i', file, '-vf', "select='eq(n\\,0)+gte(t\\,0.7)*lt(prev_t\\,0.7)+gte(t\\,1.5)*lt(prev_t\\,1.5)+gte(t\\,2.5)*lt(prev_t\\,2.5)',scale=270:-2,tile=4x1", '-frames:v', '1', '-fps_mode', 'vfr', img]);
  fs.rmSync(file, { force: true });
  return fs.existsSync(img) ? img : null;
}
if (flag('--images')) await pool(ranked.slice(0, 5), 2, async (v, i) => { v.image_debut = await firstSeconds(v, i); });

fs.writeFileSync(path.join(OUT, 'donnees.json'), JSON.stringify({ date: day, mode, comptes, videos: ranked }, null, 2), 'utf8');
const md = [
  `# Veille du ${day}`,
  '',
  '## Comptes lus',
  ...comptes.map((c) => (c.trouve ? `- ${c.compte} (${c.plateforme}) : ${c.videos_lues} vidéos, médiane ${fmt(c.mediane)} vues` : `- ${c.compte} (${c.plateforme}) : pas trouvé ou aucune vidéo`)),
  '',
  '## Les vidéos qui marchent le mieux (comparées à leur propre compte)',
  '| # | Compte | Plateforme | Vues | x sa médiane | Date | Légende | Lien |',
  '|---|---|---|---|---|---|---|---|',
  ...ranked.slice(0, 10).map((v, i) => `| ${i + 1} | ${v.compte} | ${v.plateforme} | ${fmt(v.vues)} | ${v.x_mediane ?? '-'} | ${v.date || '?'} | ${(v.legende || '').replace(/[|\n]/g, ' ').slice(0, 60)} | ${v.url} |`),
  '',
  flag('--images') ? '## Les 3 premières secondes (4 images côte à côte)\n' + ranked.slice(0, 5).map((v, i) => `- ${i + 1}. ${v.image_debut || 'image indisponible'}`).join('\n') : '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'resultats.md'), md, 'utf8');
console.log(`FINI : ${path.join(OUT, 'resultats.md')}`);
