#!/usr/bin/env node
// Noah Studio : lit le plan de l'artiste (page HTML qu'il a reçue) et en fait une copie lisible.
// Le plan d'origine n'est JAMAIS modifié : ce script le lit seulement.
// Usage : node importer-plan.mjs "<plan.html>" [dossier de sortie]
// Sortie : plan.json (données telles quelles) + plan.md (même contenu, lisible) + plan-original.html.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const src = process.argv[2];
const out = process.argv[3] || path.join(os.homedir(), 'Documents', 'NoahStudio', 'artiste');
if (!src || !fs.existsSync(src)) {
  console.error('ERREUR : fichier introuvable. Donne le chemin de ton plan (.html).');
  process.exit(1);
}

const html = fs.readFileSync(src, 'utf8');

// 1. Cherche les objets de données intégrés (window.XXX = {...}) et garde le plus gros.
function extractObjects(text) {
  const found = [];
  const re = /window\.([A-Za-z_$][\w$]*)\s*=\s*\{/g;
  let m;
  while ((m = re.exec(text))) {
    const start = m.index + m[0].length - 1;
    let i = start, depth = 0, inStr = false, esc = false;
    for (; i < text.length; i++) {
      const c = text[i];
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) break;
    }
    try { found.push(JSON.parse(text.slice(start, i + 1))); } catch { /* pas du JSON pur : ignoré */ }
  }
  return found.sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length);
}

const data = extractObjects(html)[0];
let body;
if (data) {
  // 2. Rendu générique : les données recopiées telles quelles, sans rien interpréter ni réordonner.
  const lines = [];
  const pad = (d) => '  '.repeat(d);
  const sc = (v) => (v === true ? 'oui' : v === false ? 'non' : String(v));
  const isScalar = (v) => v === null || typeof v !== 'object';
  const empty = (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
  const isPairList = (v) => Array.isArray(v) && v.length && v.every((x) => Array.isArray(x) && x.length === 2 && x.every(isScalar));
  const isFlat = (o) => !Array.isArray(o) && Object.values(o).every(isScalar);
  const flatLine = (o) => Object.entries(o).filter(([, x]) => !empty(x)).map(([k, x]) => `${k} : ${sc(x)}`).join(' · ');
  const render = (v, d) => {
    if (isPairList(v)) { v.forEach(([a, b]) => lines.push(`${pad(d)}- ${a} : ${empty(b) ? '(vide)' : sc(b)}`)); return; }
    if (Array.isArray(v)) {
      v.forEach((x) => {
        if (empty(x)) return;
        if (isScalar(x)) lines.push(`${pad(d)}- ${sc(x)}`);
        else if (isFlat(x)) lines.push(`${pad(d)}- ${flatLine(x)}`);
        else {
          const scal = Object.entries(x).filter(([, y]) => isScalar(y) && !empty(y));
          lines.push(`${pad(d)}- ${scal.map(([k, y]) => `${k} : ${sc(y)}`).join(' · ') || '(élément)'}`);
          for (const [k, y] of Object.entries(x)) if (!isScalar(y) && !empty(y)) { lines.push(`${pad(d + 1)}- ${k} :`); render(y, d + 2); }
        }
      });
      return;
    }
    for (const [k, x] of Object.entries(v)) {
      if (empty(x)) continue;
      if (isScalar(x)) lines.push(`${pad(d)}- ${k} : ${sc(x)}`);
      else { lines.push(`${pad(d)}- ${k} :`); render(x, d + 1); }
    }
  };
  const top = Object.entries(data);
  top.filter(([, x]) => isScalar(x) && !empty(x)).forEach(([k, x]) => lines.push(`- ${k} : ${sc(x)}`));
  top.filter(([, x]) => !isScalar(x) && !empty(x)).forEach(([k, x]) => { lines.push('', `## ${k}`); render(x, 0); });
  body = lines.join('\n');
} else {
  // 3. Pas de données intégrées : on garde le texte visible de la page.
  body = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

fs.mkdirSync(out, { recursive: true });
if (data) fs.writeFileSync(path.join(out, 'plan.json'), JSON.stringify(data, null, 2), 'utf8');
fs.writeFileSync(path.join(out, 'plan.md'),
  `---\ndescription: "Copie en lecture seule du plan de l'artiste. Ne jamais la modifier : c'est le plan de son stratège."\nsource: "${path.basename(src)}"\nimporte_le: "${new Date().toISOString().slice(0, 10)}"\n---\n# Mon plan (lecture seule)\n${body}\n`, 'utf8');
fs.copyFileSync(src, path.join(out, 'plan-original.html'));
console.log(`OK : plan lu (${data ? 'données complètes' : 'texte de la page'}) et copié dans ${out}`);
