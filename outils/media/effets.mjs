#!/usr/bin/env node
// Prépare le catalogue d'effets de HyperFrames pour un rendu sans réseau : effets.mjs <registry> <node_modules> <sortie> [ancien catalogue, pour garder les essais déjà faits]
import fs from 'node:fs';
import path from 'node:path';
const [registre, modules, sortie, ancien] = process.argv.slice(2);
const essais = new Map(ancien && fs.existsSync(ancien) ? JSON.parse(fs.readFileSync(ancien, 'utf8')).map((e) => [e.nom, e.rendu]) : []);
// Adresse d'une bibliothèque en ligne -> fichier installé localement. Un effet qui en demande une autre est écarté.
const LIBS = [
  [/https:\/\/cdn\.jsdelivr\.net\/npm\/gsap@[\d.]+\/dist\/([A-Za-z]+\.min\.js)/g, 'gsap/dist/'],
  [/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.147\.0\/((?:build|examples\/js)\/[\w./-]+\.js)/g, 'three147/'],
  [/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/(three\.min\.js)/g, 'three128/build/'],
  [/https:\/\/cdn\.jsdelivr\.net\/npm\/lottie-web@5\.12\.2\/(build\/player\/lottie_light\.min\.js)/g, 'lottie-web/'],
  [/https:\/\/cdn\.jsdelivr\.net\/npm\/d3-delaunay@6\.0\.4\/(dist\/d3-delaunay\.min\.js)/g, 'd3-delaunay/'],
];
const catalogue = [], ecartes = [];
for (const genre of ['blocks', 'components']) for (const nom of fs.readdirSync(path.join(registre, genre)).sort()) {
  const d = path.join(registre, genre, nom), carte = path.join(d, 'registry-item.json');
  if (!fs.existsSync(carte)) continue;
  const j = JSON.parse(fs.readFileSync(carte, 'utf8')), cible = path.join(sortie, nom), libs = new Set();
  const fichiers = []; let refus = /^[a-z0-9-]+$/.test(nom) ? '' : 'nom';
  if (/^carousel-(?:circle|orbit|path|text|vision)|^(?:heygen-avatar-promo-card|north-korea-locked-down|blue-sweater-intro-video|vpn-youtube-spot)$/.test(nom)) refus = 'photos de vraies personnes ou publicité toute faite';
  for (const x of j.files) {
    const de = path.join(d, x.path), vers = path.normalize(x.target);
    if (vers.startsWith('..') || path.isAbsolute(vers) || !fs.existsSync(de)) { refus ||= `fichier ${x.target}`; continue; }
    if (!/\.(html|js|css)$/.test(vers)) { fichiers.push([vers, fs.readFileSync(de)]); continue; }
    let t = fs.readFileSync(de, 'utf8');
    for (const [motif, dossier] of LIBS) t = t.replace(motif, (_, f) => { const l = `libs/${dossier.split('/')[0]}-${path.basename(f)}`; if (fs.existsSync(path.join(modules, dossier, f))) { libs.add(`${l}|${dossier}${f}`); return l; } return _; });
    // Les polices en ligne sont retirées : le studio n'a que les siennes.
    t = t.replace(/<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>/g, '').replace(/@import\s+url\(\s*["']?https:\/\/fonts\.googleapis[^)]*\)\s*;/g, '');
    const reste = t.match(/https?:\/\/(?:cdn|cdnjs|unpkg|esm|www\.gstatic|static)\.[^"'\s)]+\.(?:m?js|wasm)\b|https?:\/\/[^"'\s)]+\/\+esm|https:\/\/www\.gstatic\.com\/draco[^"'\s)]*/);
    if (reste) refus ||= reste[0];
    fichiers.push([vers, t]);
  }
  const page = fichiers.find(([v]) => v.startsWith('compositions/') && v.endsWith('.html'));
  if (!page) refus ||= 'pas de page';
  if (refus) { ecartes.push(`${nom} (${refus})`); continue; }
  for (const [v, t] of fichiers) { fs.mkdirSync(path.dirname(path.join(cible, v)), { recursive: true }); fs.writeFileSync(path.join(cible, v), t); }
  for (const l of libs) { const [v, de] = l.split('|'); fs.mkdirSync(path.join(cible, 'libs'), { recursive: true }); fs.copyFileSync(path.join(modules, de), path.join(cible, v)); }
  const aide = path.join(d, 'README.md');
  if (fs.existsSync(aide)) fs.copyFileSync(aide, path.join(cible, 'AIDE.md'));
  const id = page[1].match(/data-composition-id="([\w-]+)"/)?.[1] ?? null;
  catalogue.push({ nom, genre: genre === 'blocks' ? 'bloc' : 'composant', titre: j.title, description: j.description, mots: [...(j.tags ?? []), ...(j.jobs ?? []), j.family].filter(Boolean), page: page[0], id, duree: j.duration ?? null, format: j.dimensions ? `${j.dimensions.width}x${j.dimensions.height}` : null, variables: (j.variables ?? []).map(({ id: i, type, default: defaut }) => ({ id: i, type, defaut })), rendu: essais.get(nom) });
}
fs.writeFileSync(path.join(sortie, 'catalogue.json'), JSON.stringify(catalogue));
console.log(`Effets prêts : ${catalogue.length}. Écartés : ${ecartes.length}${ecartes.length ? ` : ${ecartes.join(', ')}` : ''}`);
