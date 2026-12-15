// Noah Studio : range un reel monté dans son dossier de publication (l'artiste poste lui-même).
// Usage : node preparer.mjs <reel.mp4> [--nom mon-son] [--sortie dossier]
// Crée ~/Documents/NoahStudio/publication/<date>-<nom>/video.mp4 après avoir vérifié que la vidéo se lit.
// Les légendes (legende-instagram.txt, legende-tiktok.txt) et A-POSTER.md sont écrits ensuite par Claude, dans ce dossier.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { outil } from '../../noah-montage/scripts/lib.mjs';

const args = process.argv.slice(2);
const val = (k) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : null; };
const SRC = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!SRC || !fs.existsSync(SRC)) { console.error('Usage : node preparer.mjs <reel.mp4> [--nom <son>] [--sortie <dossier>]'); process.exit(1); }

const pr = spawnSync(outil('ffprobe'), ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', SRC], { encoding: 'utf8', windowsHide: true });
let info = null; try { info = JSON.parse(pr.stdout); } catch {}
const v = info?.streams?.[0]; const D = parseFloat(info?.format?.duration);
if (!v || !(D > 1)) { console.error('ERREUR : vidéo illisible.'); process.exit(1); }

const nom = (val('--nom') || path.basename(SRC, path.extname(SRC))).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase();
const OUT = val('--sortie') || path.join(os.homedir(), 'Documents', 'NoahStudio', 'publication', `${new Date().toISOString().slice(0, 10)}-${nom}`);
fs.mkdirSync(OUT, { recursive: true });
fs.copyFileSync(SRC, path.join(OUT, 'video.mp4'));
const vertical = v.height > v.width;
console.log(`OK : ${OUT}\n${v.width}x${v.height}, ${D.toFixed(1)} s${vertical ? '' : '\nATTENTION : la vidéo n\'est pas verticale.'}`);
