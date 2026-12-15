// Noah Studio : outils partagés du montage (profil, polices, ffmpeg, sous-titres ASS).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export const HOME = path.join(os.homedir(), 'Documents', 'NoahStudio');
export const FONTS_DIR = path.join(HOME, 'polices');

// Les polices proposées (libres, Google Fonts). Le nom = celui à donner aux sous-titres.
export const POLICES = [
  { nom: 'Anton', fichier: 'Anton-Regular.ttf', url: 'ofl/anton/Anton-Regular.ttf', style: 'haute et serrée, très lisible' },
  { nom: 'Bebas Neue', fichier: 'BebasNeue-Regular.ttf', url: 'ofl/bebasneue/BebasNeue-Regular.ttf', style: 'fine et propre' },
  { nom: 'Archivo Black', fichier: 'ArchivoBlack-Regular.ttf', url: 'ofl/archivoblack/ArchivoBlack-Regular.ttf', style: 'large et grasse' },
  { nom: 'Permanent Marker', fichier: 'PermanentMarker-Regular.ttf', url: 'apache/permanentmarker/PermanentMarker-Regular.ttf', style: 'écrite au marqueur' },
  { nom: 'Rubik Mono One', fichier: 'RubikMonoOne-Regular.ttf', url: 'ofl/rubikmonoone/RubikMonoOne-Regular.ttf', style: 'ronde et pleine' },
  { nom: 'Abril Fatface', fichier: 'AbrilFatface-Regular.ttf', url: 'ofl/abrilfatface/AbrilFatface-Regular.ttf', style: 'élégante, avec empattements' },
];
const FONT_BASE = 'https://raw.githubusercontent.com/google/fonts/main/';
// Les polices des styles vidéo (libres, Google Fonts), téléchargées avec les autres. Pas proposées au choix de police.
export const POLICES_STYLES = [
  { nom: 'Arimo', fichier: 'Arimo[wght].ttf', url: 'ofl/arimo/Arimo%5Bwght%5D.ttf' },
  { nom: 'Poppins', fichier: 'Poppins-Bold.ttf', url: 'ofl/poppins/Poppins-Bold.ttf' },
  { nom: 'Creepster', fichier: 'Creepster-Regular.ttf', url: 'ofl/creepster/Creepster-Regular.ttf' },
  { nom: 'Oswald', fichier: 'Oswald[wght].ttf', url: 'ofl/oswald/Oswald%5Bwght%5D.ttf' },
  { nom: 'Playfair Display', fichier: 'PlayfairDisplay[wght].ttf', url: 'ofl/playfairdisplay/PlayfairDisplay%5Bwght%5D.ttf' },
  { nom: 'Tilt Neon', fichier: 'TiltNeon[XROT,YROT].ttf', url: 'ofl/tiltneon/TiltNeon%5BXROT,YROT%5D.ttf' },
  { nom: 'Cormorant Garamond', fichier: 'CormorantGaramond-Italic[wght].ttf', url: 'ofl/cormorantgaramond/CormorantGaramond-Italic%5Bwght%5D.ttf' },
];
export const policeStyle = (nom) => path.join(FONTS_DIR, [...POLICES, ...POLICES_STYLES].find((p) => p.nom === nom).fichier);

// Où trouver un outil (ffmpeg, ffprobe, yt-dlp, whisper-cli). Sur Mac, l'installeur met ffmpeg-full (avec libass, pour les paroles).
export function outil(nom) {
  const exe = process.platform === 'win32' ? `${nom}.exe` : nom;
  const dirs = [path.join(HOME, '.outils', 'bin')];
  if (process.platform === 'darwin') for (const b of ['/opt/homebrew', '/usr/local']) dirs.push(`${b}/opt/ffmpeg-full/bin`, `${b}/bin`);
  for (const d of dirs) { const f = path.join(d, exe); if (fs.existsSync(f)) return f; }
  return nom;
}

// whisper.cpp (transcription gratuite) : le programme et son modèle.
export function findWhisper() {
  const exe = process.platform === 'win32' ? 'whisper-cli.exe' : 'whisper-cli';
  const W = path.join(HOME, '.outils', 'whisper');
  const dirs = [W, path.join(os.homedir(), 'whisper', 'whisper-cuda'), path.join(os.homedir(), 'whisper')];
  if (process.platform === 'darwin') dirs.push('/opt/homebrew/bin', '/usr/local/bin');
  for (const d of dirs) {
    const bin = [path.join(d, exe), path.join(d, 'Release', exe), path.join(d, 'bin', exe)].find((f) => fs.existsSync(f));
    if (!bin) continue;
    const model = [d, path.dirname(d), W].flatMap((m) => (fs.existsSync(m) ? fs.readdirSync(m).filter((f) => /^ggml-.*\.bin$/.test(f)).map((f) => path.join(m, f)) : []))[0];
    if (model) return { bin, model };
  }
  return null;
}

export function run(cmd, argv, { cwd, timeout = 600000 } = {}) {
  return new Promise((resolve) => {
    const p = spawn(outil(cmd), argv, { cwd, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    let out = '', err = '';
    const t = setTimeout(() => p.kill(), timeout);
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -1, out, err: String(e) }); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}

export async function ensureFonts() {
  fs.mkdirSync(FONTS_DIR, { recursive: true });
  for (const p of [...POLICES, ...POLICES_STYLES]) {
    const f = path.join(FONTS_DIR, p.fichier);
    if (fs.existsSync(f) && fs.statSync(f).size > 10000) continue;
    const r = await fetch(FONT_BASE + p.url);
    if (!r.ok) throw new Error(`Police introuvable : ${p.nom} (${r.status})`);
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
}

// Lit le nom de famille écrit dans un fichier .ttf / .otf (table « name »), pour une police importée.
export function fontFamily(file) {
  const b = fs.readFileSync(file);
  const n = b.readUInt16BE(4);
  for (let i = 0; i < n; i++) {
    const rec = 12 + i * 16;
    if (b.toString('latin1', rec, rec + 4) !== 'name') continue;
    const off = b.readUInt32BE(rec + 8);
    const count = b.readUInt16BE(off + 2), strOff = off + b.readUInt16BE(off + 4);
    let best = null;
    for (let j = 0; j < count; j++) {
      const r = off + 6 + j * 12;
      const platform = b.readUInt16BE(r), nameId = b.readUInt16BE(r + 6), len = b.readUInt16BE(r + 8), o = b.readUInt16BE(r + 10);
      if (nameId !== 1 && nameId !== 16) continue;
      const raw = b.subarray(strOff + o, strOff + o + len);
      const s = platform === 3 || platform === 0 ? Buffer.from(raw).swap16().toString('utf16le') : raw.toString('latin1');
      if (nameId === 16) return s; // nom de famille typographique : le plus précis
      best = best || s;
    }
    return best;
  }
  return path.basename(file).replace(/\.[^.]+$/, '');
}

export function profil() {
  const f = path.join(HOME, 'artiste', 'profil.json');
  const p = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  p.couleur = p.couleur || '#FFFFFF';
  if (p.police && fs.existsSync(p.police)) p.famille = fontFamily(p.police);
  else { p.police = path.join(FONTS_DIR, POLICES[0].fichier); p.famille = POLICES[0].nom; }
  return p;
}

// #RRGGBB -> &H00BBGGRR (couleur ASS)
export const assColor = (hex, alpha = 0) => {
  const h = hex.replace('#', '');
  return `&H${alpha.toString(16).padStart(2, '0').toUpperCase()}${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`.toUpperCase();
};
// Texte lisible sur la couleur : noir sur couleur claire, blanc sur couleur foncée.
export const contrast = (hex) => {
  const h = hex.replace('#', ''); const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#000000' : '#FFFFFF';
};
export const assTime = (t) => {
  t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
};
export const assEscape = (s) => String(s).replace(/\\/g, '\\\\').replace(/\{/g, '(').replace(/\}/g, ')').replace(/\n/g, '\\N');

export function assHeader(styles, w = 1080, h = 1920) {
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: ${w}\nPlayResY: ${h}\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n${styles.join('\n')}\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
}
export const assStyle = (o) => `Style: ${o.name},${o.font},${o.size},${o.primary},${o.secondary || o.primary},${o.outline || '&H00000000'},${o.back || '&H80000000'},0,0,0,0,100,100,${o.spacing ?? 0},0,${o.border ?? 1},${o.outlineW ?? 4},${o.shadow ?? 2},${o.align ?? 2},${o.ml ?? 80},${o.mr ?? 80},${o.mv ?? 300},1`;
export const assLine = (start, end, style, text, layer = 0) => `Dialogue: ${layer},${assTime(start)},${assTime(end)},${style},,0,0,0,,${text}`;

// Brûle un fichier .ass sur une vidéo ou une image. Lancé depuis le dossier du .ass pour éviter les soucis de chemins Windows.
export async function burnArgs(assFile) {
  const dir = path.dirname(assFile);
  return { cwd: dir, filter: `subtitles=${path.basename(assFile)}:fontsdir=fonts` , prepare: () => {
    const fd = path.join(dir, 'fonts'); fs.mkdirSync(fd, { recursive: true });
    for (const f of fs.readdirSync(FONTS_DIR).filter((x) => /\.(ttf|otf)$/i.test(x))) fs.copyFileSync(path.join(FONTS_DIR, f), path.join(fd, f));
  } };
}

// Mesure la largeur d'un texte avec la vraie police (tables cmap + hmtx), pour placer les mots au pixel près.
// Taille ASS : libass cale la hauteur (usWinAscent + usWinDescent) de la police sur la taille demandée.
const _mes = new Map();
export function mesureur(fontFile) {
  if (_mes.has(fontFile)) return _mes.get(fontFile);
  const b = fs.readFileSync(fontFile), n = b.readUInt16BE(4), T = {};
  for (let i = 0; i < n; i++) { const r = 12 + i * 16; T[b.toString('latin1', r, r + 4)] = b.readUInt32BE(r + 8); }
  const upem = b.readUInt16BE(T.head + 18), nH = b.readUInt16BE(T.hhea + 34);
  const cell = T['OS/2'] ? b.readUInt16BE(T['OS/2'] + 74) + b.readUInt16BE(T['OS/2'] + 76) : b.readInt16BE(T.hhea + 4) - b.readInt16BE(T.hhea + 6);
  // cmap : sous-table Unicode (format 4 ou 12)
  const cm = T.cmap, nt = b.readUInt16BE(cm + 2); let glyph = () => 0;
  for (let i = 0; i < nt; i++) {
    const pid = b.readUInt16BE(cm + 4 + i * 8), eid = b.readUInt16BE(cm + 6 + i * 8), off = cm + b.readUInt32BE(cm + 8 + i * 8), fmt = b.readUInt16BE(off);
    if (!((pid === 3 && (eid === 1 || eid === 10)) || pid === 0)) continue;
    if (fmt === 12) { const ng = b.readUInt32BE(off + 12); glyph = (c) => { for (let g = 0; g < ng; g++) { const o = off + 16 + g * 12, s = b.readUInt32BE(o), e = b.readUInt32BE(o + 4); if (c >= s && c <= e) return b.readUInt32BE(o + 8) + c - s; } return 0; }; break; }
    if (fmt === 4) {
      const segX2 = b.readUInt16BE(off + 6), ends = off + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
      glyph = (c) => { for (let s = 0; s < segX2 / 2; s++) { const e = b.readUInt16BE(ends + s * 2); if (c > e) continue; const st = b.readUInt16BE(starts + s * 2); if (c < st) return 0; const d = b.readInt16BE(deltas + s * 2), ro = b.readUInt16BE(ranges + s * 2); if (!ro) return (c + d) & 0xffff; const gi = b.readUInt16BE(ranges + s * 2 + ro + (c - st) * 2); return gi ? (gi + d) & 0xffff : 0; } return 0; };
    }
  }
  const adv = (g) => b.readUInt16BE(T.hmtx + Math.min(g, nH - 1) * 4);
  const f = (text, size, scaleX = 1) => { let w = 0; for (const ch of String(text)) w += adv(glyph(ch.codePointAt(0))); return (w / cell) * size * scaleX; };
  f.ascent = T['OS/2'] ? b.readUInt16BE(T['OS/2'] + 74) / cell : 0.8;
  _mes.set(fontFile, f);
  return f;
}
