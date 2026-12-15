#!/usr/bin/env node
// Noah Studio : image d'aperçu des polices proposées, écrites dans la couleur de l'artiste.
// Usage : node apercu-polices.mjs [texte] [--couleur #hex]
// Sortie : ~/Documents/NoahStudio/polices/apercu.png
import fs from 'node:fs';
import path from 'node:path';
import { HOME, FONTS_DIR, POLICES, ensureFonts, profil, assColor, assHeader, assStyle, assLine, assEscape, burnArgs, run, fontFamily } from './lib.mjs';

const args = process.argv.slice(2);
const ci = args.indexOf('--couleur');
const p = profil();
const color = ci >= 0 ? args[ci + 1] : p.couleur;
const text = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--couleur') || (p.son ? p.son.toUpperCase() : 'MON SON');

await ensureFonts();
// Les polices importées par l'artiste (en plus des 6 proposées) sont aussi montrées.
const extra = fs.readdirSync(FONTS_DIR).filter((f) => /\.(ttf|otf)$/i.test(f) && !POLICES.some((x) => x.fichier === f))
  .map((f) => ({ nom: fontFamily(path.join(FONTS_DIR, f)), fichier: f, style: 'ta police' }));
const list = [...POLICES, ...extra].slice(0, 8);

const work = path.join(HOME, '.travail', 'apercu'); fs.mkdirSync(work, { recursive: true });
const rowH = 1920 / list.length;
const styles = [assStyle({ name: 'L', font: 'Anton', size: 34, primary: assColor('#BBBBBB'), outlineW: 0, shadow: 0, align: 7, ml: 60, mv: 0 })];
const events = [];
list.forEach((f, i) => {
  styles.push(assStyle({ name: `F${i}`, font: f.nom, size: Math.min(150, rowH * 0.5), primary: assColor(color), outline: assColor('#000000'), outlineW: 3, shadow: 0, align: 7, ml: 60, mv: 0 }));
  const y = Math.round(i * rowH + 20);
  events.push(assLine(0, 5, 'L', `{\\pos(60,${y})}${i + 1}. ${assEscape(f.nom)} : ${assEscape(f.style)}`));
  events.push(assLine(0, 5, `F${i}`, `{\\pos(60,${y + 52})}${assEscape(text)}`));
});
const ass = path.join(work, 'apercu.ass');
fs.writeFileSync(ass, assHeader(styles) + events.join('\n') + '\n', 'utf8');
const b = await burnArgs(ass); b.prepare();
const out = path.join(HOME, 'polices', 'apercu.png');
const r = await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=0x141414:s=1080x1920:d=1', '-vf', b.filter, '-frames:v', '1', out], { cwd: b.cwd });
if (r.code !== 0 || !fs.existsSync(out)) { console.error('ERREUR aperçu :', r.err.slice(-500)); process.exit(1); }
console.log(`OK : ${out}`);
console.log(list.map((f, i) => `${i + 1}. ${f.nom} = ${path.join(FONTS_DIR, f.fichier)}`).join('\n'));
