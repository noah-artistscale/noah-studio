#!/usr/bin/env node
// Noah Studio : télécharge des vidéos de fond libres de droits (vidéo lyricale sans l'artiste à l'écran).
// Source : Pixabay (clé gratuite), ou Pexels si l'artiste a déjà une clé. Clés rangées dans le coffre de l'ordinateur.
// Usage : node fonds-stock.mjs "<recherche en anglais>" [--n 6] [--source pixabay|pexels] [--sortie dossier] [--min 6]
//   ex. node fonds-stock.mjs "night city rain" --n 6
// Sortie : les vidéos .mp4 + credits.txt (qui a filmé quoi : à mettre en légende si l'artiste veut créditer).
// Licences (vérifiées) : usage gratuit, modification autorisée, crédit apprécié mais pas obligatoire.
// Interdit : revendre la vidéo telle quelle, montrer une personne reconnaissable de façon blessante, utiliser une marque visible pour vendre.
// Règle Pixabay : une même recherche n'est pas refaite avant 24 h (on garde la réponse en cache).
import fs from 'node:fs';
import path from 'node:path';
import { HOME, run } from './lib.mjs';
import { readKey } from './cle.mjs';

const args = process.argv.slice(2);
const val = (n, d = null) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const q = args[0];
const N = Number(val('--n', 6)), MIN = Number(val('--min', 6));
if (!q || q.startsWith('--')) { console.error('Usage : node fonds-stock.mjs "<recherche>" [--n 6] [--source pixabay|pexels]'); process.exit(1); }
const slug = q.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
const OUT = val('--sortie') || path.join(HOME, 'montage', 'fonds', slug);
const CACHE = path.join(HOME, '.travail', 'cache-fonds'); fs.mkdirSync(CACHE, { recursive: true });

let source = val('--source');
const keys = { pixabay: await readKey('pixabay'), pexels: await readKey('pexels') };
if (!source) source = keys.pixabay ? 'pixabay' : keys.pexels ? 'pexels' : null;
if (!source || !keys[source]) { console.error(`ERREUR : pas de clé ${source || 'Pixabay'} rangée. Dis « range ma clé Pixabay ».`); process.exit(2); }

function fail(status) { console.error(`ERREUR ${source} ${status}${[400, 401, 403].includes(status) ? ' : clé refusée, range-la à nouveau' : ''}`); process.exit(3); }
async function chercher() {
  const cf = path.join(CACHE, `${source}-${slug}.json`);
  if (fs.existsSync(cf) && Date.now() - fs.statSync(cf).mtimeMs < 24 * 3600e3) return JSON.parse(fs.readFileSync(cf, 'utf8'));
  let r, items;
  if (source === 'pixabay') {
    r = await fetch(`https://pixabay.com/api/videos/?key=${encodeURIComponent(keys.pixabay)}&q=${encodeURIComponent(q.slice(0, 100))}&video_type=film&safesearch=true&per_page=100`);
    if (!r.ok) fail(r.status);
    items = (await r.json()).hits.map((h) => ({
      id: h.id, page: h.pageURL, auteur: h.user, duree: h.duration,
      fichiers: ['large', 'medium', 'small'].map((k) => h.videos[k]).filter((f) => f && f.url).map((f) => ({ url: f.url, w: f.width, h: f.height })),
    }));
  } else {
    r = await fetch(`https://api.pexels.com/v1/videos/search?query=${encodeURIComponent(q)}&orientation=portrait&size=medium&per_page=40`, { headers: { Authorization: keys.pexels } });
    if (!r.ok) fail(r.status);
    items = (await r.json()).videos.map((v) => ({
      id: v.id, page: v.url, auteur: v.user.name, duree: v.duration,
      fichiers: v.video_files.filter((f) => f.file_type === 'video/mp4').map((f) => ({ url: f.link, w: f.width, h: f.height })),
    }));
  }
  fs.writeFileSync(cf, JSON.stringify(items));
  return items;
}

// on préfère les vidéos verticales ; s'il en manque, des horizontales (recadrées au centre au montage)
const best = (l) => l.filter((f) => Math.max(f.w, f.h) >= 1280 && Math.max(f.w, f.h) <= 2048).sort((a, b) => Math.abs(Math.max(a.w, a.h) - 1920) - Math.abs(Math.max(b.w, b.h) - 1920))[0];
const items = (await chercher()).filter((it) => it.duree >= MIN).map((it) => ({ ...it, f: best(it.fichiers) })).filter((it) => it.f);
const verticales = items.filter((it) => it.f.h > it.f.w), horizontales = items.filter((it) => it.f.h <= it.f.w);
const choix = [...verticales, ...horizontales].slice(0, N);
if (!choix.length) { console.error(`PAS TROUVÉ : aucune vidéo pour « ${q} ». Essaie d'autres mots (en anglais).`); process.exit(4); }

// Une vidéo presque immobile (photo animée) fait « image figée » dans un reel : on la jette.
async function mouvement(file) {
  const r = await run('ffmpeg', ['-v', 'error', '-ss', '1', '-t', '3', '-i', file, '-vf', 'scale=160:-2,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-']);
  const v = [...r.out.matchAll(/YAVG=([\d.]+)/g)].map((m) => Number(m[1]));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}
fs.mkdirSync(OUT, { recursive: true });
const credits = [];
const reserve = [...verticales, ...horizontales].slice(N);
for (const it of choix) {
  const file = path.join(OUT, `${source}-${it.id}.mp4`);
  if (!fs.existsSync(file)) {
    const d = await fetch(it.f.url);
    if (!d.ok) { console.error(`(raté : ${it.page})`); continue; }
    fs.writeFileSync(file, Buffer.from(await d.arrayBuffer()));
  }
  const mv = await mouvement(file);
  if (mv < 0.2) {
    fs.rmSync(file, { force: true });
    console.log(`(jetée, presque immobile : ${it.page})`);
    if (reserve.length) choix.push(reserve.shift());
    continue;
  }
  credits.push(`Vidéo de ${it.auteur} sur ${source === 'pixabay' ? 'Pixabay' : 'Pexels'} : ${it.page}`);
  console.log(`OK : ${path.basename(file)} (${it.f.w}x${it.f.h}${it.f.h > it.f.w ? ', verticale' : ', horizontale recadrée'}, ${it.duree} s) de ${it.auteur}`);
}
fs.writeFileSync(path.join(OUT, 'credits.txt'), credits.join('\n') + '\n', 'utf8');
console.log(`${verticales.length} verticale(s) trouvée(s) sur ${items.length}. Dossier : ${OUT}`);
