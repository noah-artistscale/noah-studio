// Noah Studio : la planche des styles, faite sur LES paroles et LES fonds de l'artiste (jamais un exemple tout fait).
// Usage : node galerie-styles.mjs --son <son> --paroles <paroles.json> (--fond <dossier> | --fond-uni [#hex] | --cale <cale.json>)
//         [--sortie ~/Documents/NoahStudio/polices/styles.png]
// Prend la première phrase d'au moins 4 mots, rend chaque style en aperçu rapide, garde l'image où le dernier mot est chanté.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOME, FONTS_DIR, run, ensureFonts } from './lib.mjs';
import { STYLES } from './styles.mjs';

const args = process.argv.slice(2);
const val = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const SON = val('--son'), PAROLES = val('--paroles');
const SRC = args.includes('--fond-uni') ? ['--fond-uni', ...(val('--fond-uni') ? [val('--fond-uni')] : [])] : val('--fond') ? ['--fond', val('--fond')] : val('--cale') ? ['--cale', val('--cale')] : null;
if (!SON || !PAROLES || !SRC) { console.error('Usage : node galerie-styles.mjs --son <son> --paroles <paroles.json> (--fond <dossier> | --fond-uni | --cale <cale.json>)'); process.exit(1); }
const OUT = val('--sortie') || path.join(FONTS_DIR, 'styles.png');
const DIR = path.dirname(fileURLToPath(import.meta.url));
const WORK = path.join(HOME, '.travail', 'galerie'); fs.rmSync(WORK, { recursive: true, force: true }); fs.mkdirSync(WORK, { recursive: true });
await ensureFonts();

// la phrase témoin
const mots = JSON.parse(fs.readFileSync(PAROLES, 'utf8'));
const groupes = []; for (const w of mots) { const g = groupes[groupes.length - 1]; if (g && g[0].ligne === w.ligne && w.ligne != null) g.push(w); else groupes.push([w]); }
const ph = groupes.find((g) => g.length >= 4) || groupes[0];
const debut = Math.max(0, ph[0].debut - 0.3), fin = ph[ph.length - 1].fin + 0.4, suite = mots[mots.indexOf(ph[ph.length - 1]) + 1]?.debut ?? Infinity,
  t = Math.max(0.1, Math.min(ph[ph.length - 1].debut + 0.35, suite - 0.2) - debut);
console.log(`phrase témoin : « ${ph.map((w) => w.mot).join(' ')} »`);

// chaque style, 3 à la fois
const noms = Object.keys(STYLES);
const rendre = async (s, i) => {
  const mp4 = path.join(WORK, `${s}.mp4`), png = path.join(WORK, `${String(i + 1).padStart(2, '0')}.png`);
  const r = await run('node', [path.join(DIR, 'montage.mjs'), '--son', SON, '--paroles', PAROLES, ...SRC, '--style', s, '--mesures', '8', '--debut', debut.toFixed(2), '--fin', fin.toFixed(2), '--apercu', '--sortie', mp4]);
  if (!fs.existsSync(mp4)) throw new Error(`style ${s} : ${r.err || r.out}`);
  fs.writeFileSync(path.join(WORK, `l${i}.txt`), `${i + 1}. ${STYLES[s].nom}`, 'utf8');
  await run('ffmpeg', ['-v', 'error', '-y', '-ss', t.toFixed(2), '-i', mp4, '-frames:v', '1', '-vf',
    `scale=300:-2,pad=300:590:0:0:0x111111,drawtext=fontfile=Poppins-Bold.ttf:textfile=l${i}.txt:fontcolor=white:fontsize=24:x=(w-tw)/2:y=548:y_align=font`, png], { cwd: WORK });
};
fs.copyFileSync(path.join(FONTS_DIR, 'Poppins-Bold.ttf'), path.join(WORK, 'Poppins-Bold.ttf'));
for (let i = 0; i < noms.length; i += 3) await Promise.all(noms.slice(i, i + 3).map((s, j) => rendre(s, i + j)));
const cols = 4, rows = Math.ceil(noms.length / cols);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
await run('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', '%02d.png', '-vf', `tile=${cols}x${rows}:padding=10:margin=10:color=0x111111`, '-frames:v', '1', OUT], { cwd: WORK });
console.log(fs.existsSync(OUT) ? `OK : ${OUT} (${noms.length} styles)` : 'ERREUR : planche non créée');
