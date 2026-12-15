// Noah Studio : vérifie que tout est installé. Affiche une ligne par point, puis TOUT EST PRÊT (ou ce qui manque).
// Usage : node install/verifier.mjs
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const SKILLS = path.join(os.homedir(), '.claude', 'skills');
const NOMS = ['noah-studio', 'noah-veille', 'noah-montage', 'noah-publication'];
let manque = 0;
const ok = (txt) => console.log(`OK      ${txt}`);
const ko = (txt) => { manque++; console.log(`MANQUE  ${txt}`); };

// 1. Node
const [maj] = process.versions.node.split('.').map(Number);
maj >= 18 ? ok(`Node ${process.versions.node}`) : ko(`Node 18 ou plus (là : ${process.versions.node})`);

// 2. Les 4 skills
for (const n of NOMS) fs.existsSync(path.join(SKILLS, n, 'SKILL.md')) ? ok(`skill ${n}`) : ko(`skill ${n}`);
if (!fs.existsSync(path.join(SKILLS, 'noah-montage', 'scripts', 'lib.mjs'))) { console.log('\nPAS PRÊT : les skills ne sont pas copiés. Relance l\'installeur.'); process.exit(1); }
const lib = await import(pathToFileURL(path.join(SKILLS, 'noah-montage', 'scripts', 'lib.mjs')).href);

// 3. Les outils
const essai = (nom, args) => { const r = spawnSync(lib.outil(nom), args, { encoding: 'utf8', windowsHide: true }); return r.status === 0 ? r.stdout + r.stderr : null; };
const ff = essai('ffmpeg', ['-hide_banner', '-filters']);
if (!ff) ko('ffmpeg');
else /\bsubtitles\b/.test(ff) ? ok('ffmpeg (avec les paroles incrustées)') : ko('ffmpeg sans libass (les paroles ne peuvent pas être incrustées)');
essai('ffprobe', ['-version']) ? ok('ffprobe') : ko('ffprobe');
essai('yt-dlp', ['--version']) ? ok('yt-dlp (veille TikTok)') : ko('yt-dlp');
const w = lib.findWhisper();
if (!w) ko('whisper.cpp + son modèle (transcription automatique)');
else spawnSync(w.bin, ['-h'], { windowsHide: true }).status === 0 ? ok(`transcription (${path.basename(w.model)})`) : ko('whisper.cpp ne démarre pas (transcription automatique)');

// 4. Les dossiers et les polices
for (const d of ['artiste', 'veille', 'montage/rushs', 'montage/sons', 'montage/exports', 'publication', 'polices']) fs.mkdirSync(path.join(lib.HOME, d), { recursive: true });
ok(`dossiers dans ${lib.HOME}`);
try { await lib.ensureFonts(); ok('polices (Google Fonts, licence libre OFL)'); } catch (e) { ko(`polices : ${e.message}`); }

console.log(manque ? `\nPAS PRÊT : ${manque} point(s) manquant(s).` : '\nTOUT EST PRÊT');
process.exit(manque ? 1 : 0);
