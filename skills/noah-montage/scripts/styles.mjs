// Noah Studio : les styles de paroles. Chaque style reçoit les mots (temps en secondes depuis le début du reel)
// et rend : des styles ASS, des lignes ASS, un « look » d'image (filtre ffmpeg) et une couleur de fond par défaut.
import { assColor, contrast, assStyle, assLine, assEscape, mesureur, policeStyle, fontFamily } from './lib.mjs';

// ---------- outils communs ----------
// Regroupe les mots par ligne de paroles (celles de l'artiste), en coupant les lignes trop longues en deux.
export function lignes(mots, maxMots = 8) {
  const out = []; let cur = [];
  mots.forEach((w, i) => {
    cur.push(w);
    const nx = mots[i + 1];
    const coupe = !nx || (w.ligne != null ? nx.ligne !== w.ligne : nx.debut - w.fin > 0.6 || /[.!?;:,]$/.test(w.mot));
    if (coupe) { out.push(cur); cur = []; }
  });
  return out.flatMap((l) => {
    if (l.length <= maxMots) return [l];
    const n = Math.ceil(l.length / maxMots), t = Math.ceil(l.length / n), parts = [];
    for (let i = 0; i < l.length; i += t) parts.push(l.slice(i, i + t));
    return parts;
  });
}
// Fin d'affichage d'une ligne : au début de la suivante, ou 1 s après son dernier mot.
const finLigne = (ls, i, D) => Math.min(ls[i + 1]?.[0].debut ?? Infinity, ls[i][ls[i].length - 1].fin + 1.0, D);
const propre = (m) => m.replace(/[,.;:]+$/, '');

// ---------- Karaoké (le style de départ) : 1 à 3 mots, le mot chanté en couleur ----------
function karaoke(c) {
  const { mots, W, k, P, D, MAJ, accroche } = c;
  const COUL = P.couleur, FONT = P.famille;
  const styles = [
    assStyle({ name: 'Mot', font: FONT, size: Math.round(122 * k), primary: assColor('#FFFFFF'), outline: assColor('#000000'), outlineW: Math.round(6 * k), shadow: Math.round(3 * k), back: '&H64000000', align: 2, mv: Math.round(560 * k), ml: Math.round(70 * k), mr: Math.round(70 * k) }),
    assStyle({ name: 'Accroche', font: FONT, size: Math.round(140 * k), primary: assColor(contrast(COUL)), outline: assColor(COUL), back: assColor(COUL), border: 3, outlineW: Math.round(18 * k), shadow: 0, align: 8, mv: Math.round(330 * k), ml: Math.round(90 * k), mr: Math.round(90 * k) }),
  ];
  const ev = [];
  if (accroche) ev.push(assLine(0, Math.min(3, D), 'Accroche', `{\\fad(120,200)}${assEscape(MAJ ? accroche.toUpperCase() : accroche)}`));
  const chunks = []; let ch = [];
  mots.forEach((w, i) => {
    ch.push(w);
    const nx = mots[i + 1], len = ch.reduce((s, x) => s + x.mot.length + 1, 0);
    if (!nx || ch.length >= 3 || len + nx.mot.length > 14 || (w.ligne != null ? nx.ligne !== w.ligne : /[,.!?;:]$/.test(w.mot) || /^\p{Lu}/u.test(nx.mot)) || nx.debut - w.fin > 0.5) { chunks.push(ch); ch = []; }
  });
  const clean = (m) => propre(MAJ ? m.toUpperCase() : m);
  chunks.forEach((g, gi) => {
    const end = Math.min(chunks[gi + 1]?.[0].debut ?? Infinity, g[g.length - 1].fin + 0.6);
    g.forEach((w, wi) => {
      const a = Math.max(w.debut, 0), b = Math.min(wi < g.length - 1 ? g[wi + 1].debut : end, D);
      if (b - a < 0.02) return;
      const txt = g.map((x, xi) => (xi === wi ? `{\\c${assColor(COUL)}}${assEscape(clean(x.mot))}{\\c${assColor('#FFFFFF')}}` : assEscape(clean(x.mot)))).join(' ');
      ev.push(assLine(a, b, 'Mot', (wi === 0 ? '{\\fscx92\\fscy92\\t(0,90,\\fscx100\\fscy100)}' : '') + txt));
    });
  });
  return { styles, events: ev, look: '', fond: '#000000' };
}

// ---------- Brat : minuscules étroites un peu floues, lignes justifiées de bord à bord ----------
// Police Arimo (équivalent libre d'Arial) resserrée, comme la tendance « brat ».
function bratBloc(c, { uneLigne = false } = {}) {
  const { mots, W, H, k, D, accroche, couleurStyle, P, fondUni } = c;
  const FONT = 'Arimo', mes = mesureur(policeStyle(FONT)), SX = 0.8;
  // Brat = la typo. Le fond garde sa vraie image, juste une légère teinte dans la couleur de la DA de l'artiste.
  const da = couleurStyle || P?.couleur || '#FFFFFF';
  const encre = fondUni ? contrast(da) : '#FFFFFF';
  const x0 = Math.round(93 * k), boxW = W - x0 - Math.round(135 * k); // à droite : la colonne des boutons Instagram
  const ev = [];
  const mot = (w, x, y, size, a, b) => {
    const pos = `\\an7\\pos(${Math.round(x)},${Math.round(y)})\\fs${Math.round(size)}\\fscx${SX * 100}`, t = assEscape(propre(w.toLowerCase()));
    // sur une vidéo : un halo sombre très doux derrière les lettres, pour lire sur n'importe quelle image
    if (!fondUni) ev.push(assLine(a, b, 'Brat', `{${pos}\\1c&H000000&\\3c&H000000&\\1a&H90&\\3a&H90&\\bord${(3 * k).toFixed(1)}\\blur${(5 * k).toFixed(1)}}${t}`, 1));
    if (!fondUni) ev.push(assLine(a, b, 'Brat', `{${pos}\\1c&H000000&\\3c&H000000&\\1a&H80&\\3a&H80&\\bord${(10 * k).toFixed(1)}\\blur${(15 * k).toFixed(1)}}${t}`, 1));
    ev.push(assLine(a, b, 'Brat', `{${pos}\\blur${(2.2 * k).toFixed(1)}}${t}`, 2));
  };
  const ls = lignes(mots, uneLigne ? 4 : 9);
  ls.forEach((l, li) => {
    const fin = finLigne(ls, li, D);
    const words = l.map((w) => propre(w.mot.toLowerCase()));
    const gapMin = (s) => mes(' ', s, SX) * 1.2;
    let rows, size;
    if (uneLigne) {
      // toute la ligne sur une seule rangée, à la taille qui remplit la largeur
      const nat = words.reduce((t, w) => t + mes(w, 100, SX), 0) + gapMin(100) * (words.length - 1);
      size = Math.min(520 * k, (boxW / nat) * 100);
      rows = [l.map((w, i) => ({ w, t: words[i] }))];
    } else {
      // la plus grande taille qui tient en 3 rangées au plus
      for (size = 720 * k; size >= 90 * k; size -= 8 * k) {
        rows = []; let row = [], wsum = 0;
        for (let i = 0; i < l.length; i++) {
          const wd = mes(words[i], size, SX);
          if (wd > boxW) { rows = null; break; }
          if (row.length && wsum + gapMin(size) + wd > boxW) { rows.push(row); row = []; wsum = 0; }
          wsum += (row.length ? gapMin(size) : 0) + wd; row.push({ w: l[i], t: words[i] });
        }
        if (rows) { rows.push(row); if (rows.length <= 3) break; }
      }
    }
    const lh = size * 0.74, y0 = H * 0.47 - (rows.length * lh) / 2 - size * 0.12;
    rows.forEach((row, ri) => {
      const ws = row.map((r) => mes(r.t, size, SX)), sum = ws.reduce((a, b) => a + b, 0);
      // justifié de bord à bord ; un mot seul reste à gauche
      const gap = row.length > 1 ? (boxW - sum) / (row.length - 1) : 0;
      let x = x0;
      row.forEach((r, i) => { mot(r.t, x, y0 + ri * lh, size, Math.max(0, r.w.debut), fin); x += ws[i] + gap; });
    });
  });
  if (accroche) ev.push(assLine(0, Math.min(3, D), 'Brat', `{\\an8\\pos(${W / 2},${Math.round(260 * k)})\\fs${Math.round(78 * k)}\\fscx${SX * 100}\\blur${(1.6 * k).toFixed(1)}}${assEscape(accroche.toLowerCase())}`));
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(da.slice(i, i + 2), 16));
  const T = 0.12; // part de la couleur de la DA, sur la COULEUR seulement : la lumière de la vidéo ne bouge pas
  const U0 = 128 - 0.148 * r - 0.291 * g + 0.439 * b, V0 = 128 + 0.439 * r - 0.368 * g - 0.071 * b;
  // sur une vidéo : un voile sombre très doux derrière la zone du texte, constant, pour lire même sur un ciel blanc
  if (!fondUni) ev.unshift(assLine(0, D, 'Brat', `{\\an7\\pos(${-W},${Math.round(H * 0.30)})\\p1\\1c&H000000&\\1a&HDC&\\bord0\\shad0\\blur${Math.round(110 * k)}}m 0 0 l ${3 * W} 0 ${3 * W} ${Math.round(H * 0.46)} 0 ${Math.round(H * 0.46)}{\\p0}`, 0));
  return {
    styles: [assStyle({ name: 'Brat', font: FONT, size: 120, primary: assColor(encre), outline: assColor(encre), back: '&HFF000000', outlineW: 0, shadow: 0, align: 7 })],
    events: ev,
    // sur une vidéo : noir et blanc éclairci, puis teinté dans la couleur brat (le texte noir reste lisible)
    look: `,lutyuv=u='val*${1 - T}+${(U0 * T).toFixed(1)}':v='val*${1 - T}+${(V0 * T).toFixed(1)}'`,
    fond: da,
  };
}

// ---------- Les 13 autres styles ----------
// Règle commune : la couleur d'accent = la couleur de la DA de l'artiste (jamais une couleur imposée),
// texte dans la zone sûre Instagram (x 93 à 945, y 250 à 1540), ombre douce + voile léger pour lire sur toute vidéo.
const proches = (a, b) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 90;
};
function ctx(c, fondDefaut = '#000000') {
  const { k, W } = c;
  const da = (c.couleurStyle || c.P?.couleur || '#FFFFFF').toUpperCase();
  const bg = c.fondUni ? (c.fondHex || fondDefaut).toUpperCase() : null;
  const encre = bg ? contrast(bg) : '#FFFFFF';
  const accent = bg && proches(da, bg) ? encre : da;
  const x0 = Math.round(93 * k), x1 = W - Math.round(135 * k);
  return { da, bg, encre, accent, x0, x1, boxW: x1 - x0, cx: Math.round((x0 + x1) / 2) };
}
const fam = (nom) => fontFamily(policeStyle(nom));
const retrecir = (X, px) => ({ ...X, x1: X.x1 - px, boxW: X.boxW - px, cx: Math.round((X.x0 + X.x1 - px) / 2) });
const f1 = (v) => v.toFixed(1);
// deux ombres douces centrées (pas sur fond uni)
function ombres(c, a, b, st, tags, t) {
  if (c.fondUni) return [];
  const k = c.k;
  return [
    assLine(a, b, st, `{${tags}\\1c&H000000&\\3c&H000000&\\1a&H90&\\3a&H90&\\bord${f1(3 * k)}\\blur${f1(5 * k)}\\shad0}${t}`, 1),
    assLine(a, b, st, `{${tags}\\1c&H000000&\\3c&H000000&\\1a&H80&\\3a&H80&\\bord${f1(10 * k)}\\blur${f1(15 * k)}\\shad0}${t}`, 1),
  ];
}
// voile sombre très léger, constant, derrière la zone du texte (pas sur fond uni)
// une couleur plus sombre (pour un contour qui se lit sur un ciel clair)
const fonce = (hex, f = 0.45) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
// un mot dans la couleur de la DA : toujours avec un contour sombre net, lisible sur un ciel blanc
const enAccent = (c, X) => `\\1c${assColor(X.accent)}\\3c${assColor(fonce(X.accent, 0.22))}\\3a&H00&\\bord${f1(3.5 * c.k)}`;
const contour = (c) => (c.fondUni ? '' : `\\3c&H000000&\\3a&H30&\\bord${f1(3.5 * c.k)}`);
// ombre portée plus dense sous une lueur (Néon, Lueur VHS), pour les ciels clairs
const sousLueur = (c, a, b, st, tags, t) => (c.fondUni ? [] : [assLine(a, b, st, `{${tags}\\1c&H000000&\\3c&H000000&\\1a&H50&\\3a&H50&\\bord${f1(6 * c.k)}\\blur${f1(9 * c.k)}\\shad0}${t}`, 1)]);
const voile = (c, st) => (c.fondUni ? [] : [assLine(0, c.D, st, `{\\an7\\pos(${-c.W},${Math.round(c.H * 0.3)})\\p1\\1c&H000000&\\1a&HDC&\\bord0\\shad0\\blur${Math.round(110 * c.k)}}m 0 0 l ${3 * c.W} 0 ${3 * c.W} ${Math.round(c.H * 0.46)} 0 ${Math.round(c.H * 0.46)}{\\p0}`, 0)]);
// tout l'écran d'une couleur, un instant (flash)
const flash = (c, st, a, dur, hex, alpha = '00') => assLine(a, Math.min(a + dur, c.D), st, `{\\an7\\pos(0,0)\\p1\\1c${assColor(hex)}\\1a&H${alpha}&\\bord0\\shad0\\blur0}m 0 0 l ${c.W} 0 ${c.W} ${c.H} 0 ${c.H}{\\p0}`, 5);
// accroche en haut (3 premières secondes)
function accrocheStd(c, st, X, police, tags = '') {
  if (!c.accroche) return [];
  const t = assEscape(c.accroche), mes = mesureur(policeStyle(police));
  const size = Math.min(78 * c.k, (X.boxW / Math.max(1, mes(c.accroche, 100, 1))) * 100);
  const pos = `\\an8\\pos(${X.cx},${Math.round(270 * c.k)})\\fs${Math.round(size)}${tags}`;
  return [...ombres(c, 0, Math.min(3, c.D), st, pos, t), assLine(0, Math.min(3, c.D), st, `{${pos}}${t}`, 3)];
}
// un mot à la fois : de son début au début du suivant
function motAMot(mots, D) {
  return mots.map((w, i) => ({ w, i, a: Math.max(0, w.debut), b: Math.min(mots[i + 1]?.debut ?? Infinity, w.fin + 0.6, D) })).filter((x) => x.b - x.a > 0.03);
}
// coupe des mots en rangées qui tiennent dans maxW ; null si un mot est trop large
function rangees(ts, mes, size, SX, maxW, gapF = 1.15) {
  const gap = mes(' ', size, SX) * gapF, rows = []; let row = [], sum = 0;
  for (let i = 0; i < ts.length; i++) {
    const wd = mes(ts[i], size, SX);
    if (wd > maxW) return null;
    if (row.length && sum + gap + wd > maxW) { rows.push(row); row = []; sum = 0; }
    sum += (row.length ? gap : 0) + wd; row.push({ i, t: ts[i], wd });
  }
  if (row.length) rows.push(row);
  return { rows, gap };
}
// la plus grande taille qui tient (rangées max, hauteur max)
function ajuste(ts, mes, SX, maxW, { maxRows = 3, maxSize, minSize, lh = 0.9, maxH = 800, gapF = 1.15 }) {
  let best;
  for (let size = maxSize; size >= minSize; size -= 4) {
    const r = rangees(ts, mes, size, SX, maxW, gapF);
    best = r ? { size, ...r } : best;
    if (r && r.rows.length <= maxRows && r.rows.length * size * lh <= maxH) return { size, ...r };
  }
  return best || { size: minSize, ...rangees(ts, mes, minSize, SX, 1e9) };
}
// position de chaque mot (coin haut gauche), alignement gauche / centre / droite / justifié
function placer(R, X, yc, lh, align) {
  const out = [], H = R.rows.length * R.size * lh, y0 = yc - H / 2;
  R.rows.forEach((row, ri) => {
    const sum = row.reduce((s, r) => s + r.wd, 0);
    let gap = R.gap, x;
    const tot = sum + gap * (row.length - 1);
    if (align === 'justify' && row.length > 1) { gap = (X.boxW - sum) / (row.length - 1); x = X.x0; }
    else x = align === 'left' ? X.x0 : align === 'right' ? X.x1 - tot : X.cx - tot / 2;
    row.forEach((r) => { out[r.i] = { x, y: y0 + ri * R.size * lh, wd: r.wd }; x += r.wd + gap; });
  });
  return out;
}
const pos7 = (p, size, SX = 1, SY = 1) => `\\an7\\pos(${Math.round(p.x)},${Math.round(p.y)})\\fs${Math.round(size)}\\fscx${Math.round(SX * 100)}\\fscy${Math.round(SY * 100)}`;
const styleDe = (name, police, X) => assStyle({ name, font: fam(police), size: 100, primary: assColor(X.encre), outline: '&H00000000', back: '&HFF000000', outlineW: 0, shadow: 0, align: 7 });
// un bloc de paroles posé ligne par ligne, chaque mot apparaît quand il est chanté
function blocParLigne(c, X, st, police, o) {
  const mes = mesureur(policeStyle(police)), ev = [], ls = lignes(c.mots, o.maxMots || 8);
  ls.forEach((l, li) => {
    const fin = finLigne(ls, li, c.D), ts = l.map((w) => o.casse(propre(w.mot)));
    const lay = typeof o.layout === 'function' ? o.layout(li) : o.layout;
    const R = ajuste(ts, mes, o.SX || 1, X.boxW, { maxRows: lay.maxRows || 3, maxSize: lay.maxSize * c.k, minSize: 40 * c.k, lh: o.lh, maxH: lay.maxH || c.H * 0.4, gapF: o.gapF || 1.15 });
    const P = placer(R, X, lay.yc, o.lh, lay.align);
    l.forEach((w, i) => {
      const a = o.dEntiere ? Math.max(0, l[0].debut) : Math.max(0, w.debut), t = assEscape(ts[i]);
      o.mot({ ev, w, i, l, li, a, b: fin, t, p: P[i], size: R.size, last: i === l.length - 1, longest: ts[i].length === Math.max(...ts.map((x) => x.length)) && ts.findIndex((x) => x.length === Math.max(...ts.map((y) => y.length))) === i });
    });
    if (o.parLigne) o.parLigne({ ev, l, li, a: Math.max(0, l[0].debut), b: fin });
  });
  return ev;
}

// 1. Colonnes Étroites : mots étroits empilés, décalés gauche / droite
function colonnes(c) {
  const X = ctx(c), F = 'Oswald', mes = mesureur(policeStyle(F)), SX = 0.72, st = 'Col', ev = [...voile(c, st)];
  const ls = lignes(c.mots, 6);
  ls.forEach((l, li) => {
    const fin = finLigne(ls, li, c.D), ts = l.map((w) => propre(w.mot.toLowerCase())), n = ts.length;
    const widest = Math.max(...ts.map((t) => mes(t, 100, SX)));
    const size = Math.min(230 * c.k, (c.H * 0.46) / (n * 0.8), ((X.boxW * 0.8) / widest) * 100), lh = size * 0.8;
    const y0 = c.H * 0.5 - (n * lh) / 2 - size * 0.1;
    ts.forEach((t, i) => {
      const wd = mes(t, size, SX), x = X.x0 + (X.boxW - wd) * (i % 2 ? 0.92 : 0.08), y = y0 + i * lh;
      const a = Math.max(0, l[i].debut), base = `\\an7\\move(${Math.round(x)},${Math.round(y + 26 * c.k)},${Math.round(x)},${Math.round(y)},0,160)\\fs${Math.round(size)}\\fscx${SX * 100}\\fad(120,0)`;
      ev.push(...ombres(c, a, fin, st, base, assEscape(t)), assLine(a, fin, st, `{${base}${contour(c)}}${assEscape(t)}`, 2));
    });
  });
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F, `\\fscx${SX * 100}`)], look: '', fond: '#000000' };
}

// 2. Lueur VHS : texte étroit blanc qui brille dans ta couleur, image façon cassette
function lueur(c) {
  const X = ctx(c), F = 'Arimo', st = 'Vhs', k = c.k, SX = 0.85;
  const ev = [...voile(c, st), ...blocParLigne(c, X, st, F, {
    SX, lh: 0.95, casse: (s) => s.toLowerCase(), layout: { maxRows: 3, maxSize: 175, align: 'center', yc: c.H * 0.5 },
    mot: ({ ev, a, b, t, p, size }) => {
      const base = `\\an7\\move(${Math.round(p.x + 16 * k)},${Math.round(p.y)},${Math.round(p.x)},${Math.round(p.y)},0,90)\\fs${Math.round(size)}\\fscx${SX * 100}`;
      ev.push(...ombres(c, a, b, st, base, t), ...sousLueur(c, a, b, st, base, t),
        assLine(a, b, st, `{${base}\\1c${assColor(X.accent)}\\3c${assColor(X.accent)}\\1a&H50&\\3a&H40&\\bord${f1(6 * k)}\\blur${f1(18 * k)}}${t}`, 2),
        assLine(a, b, st, `{${base}\\3c${assColor(X.accent)}\\bord${f1(1.5 * k)}\\blur${f1(1.5 * k)}}${t}`, 3));
    },
  })];
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F, `\\fscx${SX * 100}`)], look: ',format=gbrp,rgbashift=rh=-5:bh=5,format=yuv420p,noise=alls=12:allf=t+u', fond: '#000000' };
}

// 3. Mot Vedette : un seul mot à la fois, énorme, qui claque ; le dernier mot de la phrase dans ta couleur
function vedette(c) {
  const X = ctx(c), F = 'Poppins', mes = mesureur(policeStyle(F)), st = 'Ved', ev = [...voile(c, st)];
  const derniers = new Set(lignes(c.mots, 8).map((l) => l[l.length - 1]));
  for (const { w, a, b } of motAMot(c.mots, c.D)) {
    const t = propre(w.mot.toLowerCase()), size = Math.min(250 * c.k, (X.boxW / mes(t, 100, 1)) * 100);
    const base = `\\an5\\pos(${X.cx},${Math.round(c.H * 0.5)})\\fs${Math.round(size)}\\b1\\fscx125\\fscy125\\t(0,110,\\fscx100\\fscy100)`;
    ev.push(...ombres(c, a, b, st, base, assEscape(t)), assLine(a, b, st, `{${base}${derniers.has(w) ? enAccent(c, X) : ''}}${assEscape(t)}`, 2));
  }
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F, '\\b1')], look: '', fond: '#000000' };
}

// 4. Étirement : serif élégant étiré en hauteur, qui s'allonge à l'apparition
function etirement(c) {
  const X = ctx(c), F = 'Playfair Display', st = 'Eti', SX = 0.82, SY = 2.1, k = c.k;
  const ev = [...voile(c, st), ...blocParLigne(c, X, st, F, {
    SX, lh: SY * 0.78, casse: (s) => s.toLowerCase(), layout: { maxRows: 2, maxSize: 130, align: 'center', yc: c.H * 0.47, maxH: c.H * 0.42 },
    mot: ({ ev, a, b, t, p, size }) => {
      const base = `\\an7\\pos(${Math.round(p.x)},${Math.round(p.y)})\\fs${Math.round(size)}\\fscx${SX * 100}\\fscy140\\t(0,220,\\fscy${SY * 100})`;
      ev.push(...ombres(c, a, b, st, base, t), assLine(a, b, st, `{${base}${contour(c)}}${t}`, 2));
    },
  })];
  return { styles: [styleDe(st, 'Playfair Display', X)], events: [...ev, ...accrocheStd(c, st, X, F)], look: '', fond: '#000000' };
}

// 5. Affiche Choc : grosses capitales larges, lignes justifiées comme une affiche ; le dernier mot dans ta couleur
function affiche(c) {
  const X = ctx(c), F = 'Archivo Black', st = 'Aff';
  const ev = [...voile(c, st), ...blocParLigne(c, X, st, F, {
    lh: 0.92, casse: (s) => s.toUpperCase(), layout: { maxRows: 4, maxSize: 260, align: 'justify', yc: c.H * 0.48, maxH: c.H * 0.42 },
    mot: ({ ev, a, b, t, p, size, last, l }) => {
      const base = pos7(p, size) + '\\fad(60,0)';
      ev.push(...ombres(c, a, b, st, base, t), assLine(a, b, st, `{${base}${last && l.length > 1 ? enAccent(c, X) : ''}}${t}`, 2));
    },
  })];
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F)], look: '', fond: '#000000' };
}

// 6. Collage Éditorial : la mise en page change à chaque phrase, le mot fort dans une étiquette à ta couleur
function collage(c) {
  const X = ctx(c), F = 'Poppins', st = 'Cla', k = c.k;
  const L = [{ align: 'left', yc: c.H * 0.44, maxSize: 160 }, { align: 'center', yc: c.H * 0.5, maxSize: 200 }, { align: 'right', yc: c.H * 0.56, maxSize: 160 }];
  const ev = [...voile(c, st), ...blocParLigne(c, retrecir(X, 60 * k), st, F, {
    lh: 1.05, casse: (s) => s.toLowerCase(), layout: (li) => ({ ...L[li % 3], maxRows: 3, maxH: c.H * 0.36 }),
    mot: ({ ev, a, b, t, p, size, longest }) => {
      const base = pos7(p, size) + '\\b1';
      if (longest) ev.push(assLine(a, b, 'ClaBoite', `{${base}\\fscx115\\fscy115\\t(0,120,\\fscx100\\fscy100)}${t}`, 2));
      else ev.push(...ombres(c, a, b, st, base + '\\fad(100,0)', t), assLine(a, b, st, `{${base}\\fad(100,0)}${t}`, 2));
    },
  })];
  const boite = assStyle({ name: 'ClaBoite', font: fam(F), size: 100, primary: assColor(contrast(X.accent)), outline: assColor(X.accent), back: assColor(X.accent), border: 3, outlineW: Math.round(12 * k), shadow: 0, align: 7 });
  return { styles: [styleDe(st, F, X), boite], events: [...ev, ...accrocheStd(c, st, X, F, '\\b1')], look: '', fond: '#000000' };
}

// 7. Vague Élégante : italique fin, mots blancs et gris qui montent doucement
function vague(c) {
  const X = ctx(c), F = 'Cormorant Garamond', st = 'Vag', k = c.k;
  const gris = X.bg ? null : '#E4E4E4';
  const ev = [...voile(c, st), ...blocParLigne(c, retrecir(X, 80 * k), st, F, {
    lh: 0.95, gapF: 2.6, casse: (s) => s.toLowerCase(), layout: { maxRows: 3, maxSize: 200, align: 'center', yc: c.H * 0.5 },
    mot: ({ ev, a, b, t, p, size, i }) => {
      const base = `\\an7\\move(${Math.round(p.x)},${Math.round(p.y + 30 * k)},${Math.round(p.x)},${Math.round(p.y)},0,300)\\fs${Math.round(size)}\\i1\\b1\\fad(80,80)`;
      const coul = i % 2 ? enAccent(c, X) : '';
      ev.push(...ombres(c, a, b, st, base, t), assLine(a, b, st, `{${base}${coul}}${t}`, 2));
    },
  })];
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F, '\\i1')], look: '', fond: '#000000' };
}

// 8. Choc Vibrant : capitales lourdes qui tremblent, contour à ta couleur, flash de ta couleur à chaque phrase
function choc(c) {
  const X = ctx(c), F = 'Anton', st = 'Cho', k = c.k;
  const ev = [...voile(c, st), ...blocParLigne(c, retrecir(X, 90 * k), st, F, {
    lh: 0.92, casse: (s) => s.toUpperCase(), layout: { maxRows: 3, maxSize: 250, align: 'center', yc: c.H * 0.48, maxH: c.H * 0.42 },
    mot: ({ ev, a, b, t, p, size, i, li }) => {
      const r = ((i * 7 + li * 3) % 9) - 4, ox = p.x + (p.wd * 0.04) / 2;
      const base = `\\an7\\pos(${Math.round(p.x)},${Math.round(p.y)})\\fs${Math.round(size)}\\frz${r}\\fscx112\\fscy112\\t(0,150,\\frz0\\fscx100\\fscy100)`;
      ev.push(...ombres(c, a, b, st, base, t), assLine(a, b, st, `{${base}\\3c${assColor(fonce(X.accent, 0.5))}\\3a&H00&\\bord${f1(6 * k)}}${t}`, 2));
    },
    parLigne: ({ ev, a }) => ev.push(flash(c, st, a, 0.08, X.accent, '40')),
  })];
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F)], look: '', fond: '#000000' };
}

// 9. Néon : un mot à la fois, tube néon dans ta couleur, grain
function neon(c) {
  const X = ctx(c), F = 'Tilt Neon', st = 'Neo', k = c.k, A = assColor(X.accent);
  const ev = [...voile(c, st), ...blocParLigne(c, retrecir(X, 40 * k), st, F, {
    lh: 1.05, casse: (s) => s.toLowerCase(), layout: { maxRows: 3, maxSize: 170, align: 'center', yc: c.H * 0.5, maxH: c.H * 0.38 },
    mot: ({ ev, a, b, t, p, size }) => {
      // enseigne légèrement penchée ; le tube grésille en s'allumant
      const base = `\\an7\\pos(${Math.round(p.x)},${Math.round(p.y)})\\org(${X.cx},${Math.round(c.H * 0.5)})\\frz3\\fs${Math.round(size)}\\alpha&HC0&\\t(0,40,\\alpha&H00&)\\t(40,70,\\alpha&HA0&)\\t(70,110,\\alpha&H00&)`;
      ev.push(...ombres(c, a, b, st, base, t), ...sousLueur(c, a, b, st, base, t),
        assLine(a, b, st, `{${base}\\1c${A}\\3c${A}\\1a&H70&\\3a&H70&\\bord${f1(12 * k)}\\blur${f1(24 * k)}}${t}`, 2),
        assLine(a, b, st, `{${base}\\1c${A}\\3c${A}\\1a&H40&\\3a&H40&\\bord${f1(3 * k)}\\blur${f1(5 * k)}}${t}`, 3),
        assLine(a, b, st, `{${base}\\1c&HFFFFFF&\\bord0\\blur${f1(0.8 * k)}}${t}`, 4));
    },
  })];
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F)], look: ',noise=alls=14:allf=t+u', fond: '#000000' };
}

// 10. Mots Dispersés : mots étroits posés un peu partout, qui apparaissent quand ils sont chantés
function disperses(c) {
  const X = ctx(c), F = 'Permanent Marker', mes = mesureur(policeStyle(F)), st = 'Dis', k = c.k, ev = [...voile(c, st)];
  const ls = lignes(c.mots, 7);
  ls.forEach((l, li) => {
    const fin = finLigne(ls, li, c.D), pris = [];
    l.forEach((w, i) => {
      let s = li * 131 + i * 71 + 7; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
      const t = propre(w.mot.toLowerCase()), size = Math.min((90 + rnd() * 70) * k, ((X.boxW * 0.62) / mes(t, 100, 1)) * 100), wd = mes(t, size, 1), h = size * 1.1, rot = Math.round(rnd() * 16 - 8);
      let x, y, essai = 0;
      do { x = X.x0 + 20 * k + rnd() * (X.boxW - wd - 40 * k); y = c.H * 0.3 + rnd() * (c.H * 0.42 - h); essai++; }
      while (essai < 80 && pris.some((r) => x < r.x + r.w + 30 * k && x + wd + 30 * k > r.x && y < r.y + r.h && y + h > r.y));
      pris.push({ x, y, w: wd, h });
      const base = `\\an5\\pos(${Math.round(x + wd / 2)},${Math.round(y + h / 2)})\\fs${Math.round(size)}\\frz${rot}\\fscx130\\fscy130\\t(0,120,\\fscx100\\fscy100)`, a = Math.max(0, w.debut);
      ev.push(...ombres(c, a, fin, st, base, assEscape(t)), assLine(a, fin, st, `{${base}${i === l.length - 1 ? enAccent(c, X) : ''}}${assEscape(t)}`, 2));
    });
  });
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F)], look: '', fond: '#000000' };
}

// 11. Flash Horreur : lettres qui coulent, un mot à la fois, flash blanc à chaque phrase, image dure et granuleuse
function horreur(c) {
  const X = ctx(c), F = 'Creepster', mes = mesureur(policeStyle(F)), st = 'Hor', k = c.k, ev = [...voile(c, st)];
  const ls = lignes(c.mots, 8), derniers = new Set(ls.map((l) => l[l.length - 1]));
  ls.forEach((l) => ev.push(flash(c, st, Math.max(0, l[0].debut), 0.06, '#FFFFFF', '30')));
  for (const { w, a, b, i } of motAMot(c.mots, c.D)) {
    const t = propre(w.mot.toLowerCase()), size = Math.min(240 * k, ((X.boxW * 0.95) / mes(t, 100, 1)) * 100);
    const base = `\\an5\\pos(${X.cx},${Math.round(c.H * 0.5)})\\fs${Math.round(size)}\\frz${(i % 3) - 1}`;
    ev.push(...ombres(c, a, b, st, base, assEscape(t)), assLine(a, b, st, `{${base}${derniers.has(w) ? enAccent(c, X) : ''}}${assEscape(t)}`, 2));
  }
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F)], look: ',eq=contrast=1.15:saturation=0.45,noise=alls=18:allf=t+u', fond: '#000000' };
}

// 12. Minimal : une petite ligne centrée, la suivante en gris dessous
function minimal(c) {
  const X = ctx(c), F = 'Arimo', mes = mesureur(policeStyle(F)), st = 'Min', k = c.k, ev = [...voile(c, st)];
  const ls = lignes(c.mots, 9), lh = 1.15;
  ls.forEach((l, li) => {
    const a = Math.max(0, l[0].debut), b = finLigne(ls, li, c.D);
    const R = ajuste(l.map((w) => propre(w.mot.toLowerCase())), mes, 1, X.boxW, { maxRows: 2, maxSize: 124 * k, minSize: 84 * k, lh });
    // chaque mot se révèle quand il est chanté (jamais un mot à l'avance)
    const ligne = (fin) => R.rows.map((row) => row.map((x) => { const d = Math.max(0, Math.round((l[x.i].debut - a) * 1000)); return `{\\alpha&HFF&\\t(${d},${d + 80},${fin})}${assEscape(x.t)}`; }).join(' ')).join('\\N');
    const base = `\\an8\\pos(${X.cx},${Math.round(c.H * 0.56)})\\fs${Math.round(R.size)}\\q2`;
    if (!c.fondUni) ev.push(assLine(a, b, st, `{${base}\\1c&H000000&\\3c&H000000&\\bord${f1(3 * k)}\\blur${f1(4 * k)}}${ligne('\\1a&H70&\\3a&H70&')}`, 1));
    ev.push(assLine(a, b, st, `{${base}\\3c&H000000&\\4c&H000000&\\bord${f1(3 * k)}\\shad${f1(2 * k)}}${ligne('\\1a&H00&\\3a&H00&\\4a&H80&')}`, 2));
  });
  return { styles: [styleDe(st, F, X)], events: [...ev, ...accrocheStd(c, st, X, F)], look: '', fond: '#000000' };
}

// 13. Lettres Géantes : le mot fort de la phrase en lettres géantes, la phrase en petit dessous
function geantes(c) {
  const X = ctx(c), FG = 'Anton', FP = 'Poppins', mg = mesureur(policeStyle(FG)), mp = mesureur(policeStyle(FP)), st = 'Gea', k = c.k, SY = 1.6;
  const ev = [...voile(c, st)], ls = lignes(c.mots, 8), yc = c.H * 0.44;
  // le mot chanté en lettres géantes, la phrase en petit dessous qui se remplit
  for (const { w, a, b } of motAMot(c.mots, c.D)) {
    const key = propre(w.mot).toUpperCase(), size = Math.min(260 * k, (X.boxW / mg(key, 100, 1)) * 100);
    const base = `\\an5\\pos(${X.cx},${Math.round(yc)})\\fs${Math.round(size)}\\fscy${SY * 100}\\fscx110\\t(0,120,\\fscx100)`;
    ev.push(...ombres(c, a, b, `${st}G`, base, assEscape(key)), assLine(a, b, `${st}G`, `{${base}${enAccent(c, X)}\\bord${f1(5 * k)}}${assEscape(key)}`, 2));
  }
  const hKey = 260 * k * SY * 0.82;
  ls.forEach((l, li) => {
    const b = finLigne(ls, li, c.D), ts = l.map((w) => propre(w.mot).toLowerCase());
    const R = ajuste(ts, mp, 1, X.boxW, { maxRows: 2, maxSize: 120 * k, minSize: 60 * k, lh: 1.15 });
    const P = placer(R, X, yc + hKey / 2 + 30 * k + (R.rows.length * R.size * 1.15) / 2, 1.15, 'center');
    l.forEach((w, i) => {
      const t = assEscape(ts[i]), aa = Math.max(0, w.debut), bb = pos7(P[i], R.size) + '\\b1\\fad(80,0)';
      ev.push(...ombres(c, aa, b, st, bb, t), assLine(aa, b, st, `{${bb}}${t}`, 2));
    });
  });
  return { styles: [styleDe(st, FP, X), styleDe(`${st}G`, FG, X)], events: [...ev, ...accrocheStd(c, st, X, FP, '\\b1')], look: '', fond: '#000000' };
}

export const STYLES_PLUS = {
  colonnes: { nom: 'Colonnes Étroites', desc: 'mots étroits empilés, décalés à gauche et à droite', rendu: colonnes },
  'lueur-vhs': { nom: 'Lueur VHS', desc: 'texte blanc qui brille dans ta couleur, image façon cassette', rendu: lueur },
  'mot-vedette': { nom: 'Mot Vedette', desc: 'un seul mot à la fois, énorme, qui claque', rendu: vedette },
  etirement: { nom: 'Étirement', desc: 'serif élégant étiré en hauteur', rendu: etirement },
  'affiche-choc': { nom: 'Affiche Choc', desc: 'grosses capitales justifiées comme une affiche', rendu: affiche },
  collage: { nom: 'Collage Éditorial', desc: 'la mise en page change à chaque phrase, mot fort dans une étiquette', rendu: collage },
  'vague-elegante': { nom: 'Vague Élégante', desc: 'italique élégant, un mot sur deux dans ta couleur, qui monte doucement', rendu: vague },
  'choc-vibrant': { nom: 'Choc Vibrant', desc: 'capitales lourdes qui tremblent, flash de ta couleur', rendu: choc },
  neon: { nom: 'Néon', desc: 'la phrase en enseigne néon penchée, chaque mot s\'allume dans ta couleur quand il est chanté', rendu: neon },
  'mots-disperses': { nom: 'Mots Dispersés', desc: 'mots écrits au marqueur, penchés, posés un peu partout', rendu: disperses },
  'flash-horreur': { nom: 'Flash Horreur', desc: 'lettres qui coulent, flash blanc, image dure', rendu: horreur },
  minimal: { nom: 'Minimal', desc: 'une petite ligne centrée qui se révèle mot à mot', rendu: minimal },
  'lettres-geantes': { nom: 'Lettres Géantes', desc: 'le mot chanté en lettres géantes, la phrase en petit dessous', rendu: geantes },
};

export const STYLES = {
  karaoke: { nom: 'Karaoké', desc: '1 à 3 mots, le mot chanté en couleur, dans ta police', rendu: karaoke },
  'brat-justifie': { nom: 'Brat Justifié', desc: 'minuscules étroites et floues, lignes étirées de bord à bord', rendu: (c) => bratBloc(c) },
  'brat-ligne': { nom: 'Brat Une Ligne', desc: 'brat, toute la phrase sur une seule ligne qui remplit l\'écran', rendu: (c) => bratBloc(c, { uneLigne: true }) },
  ...STYLES_PLUS,
};
