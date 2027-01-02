#!/usr/bin/env node
// Rend chaque effet montable une fois, et note dans le catalogue s'il marche ici. essai-effets.mjs [rendus en parallèle] [effet...]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
const BASE = process.env.MEDIA_BASE ?? path.join(import.meta.dirname, '..'), fichier = path.join(BASE, 'effets/catalogue.json');
const [n = '2', ...choix] = process.argv.slice(2), catalogue = JSON.parse(fs.readFileSync(fichier, 'utf8'));
const file = catalogue.filter((e) => e.id && (!choix.length || choix.includes(e.nom))), rates = [];
const lancer = (c, a, cwd) => new Promise((ok) => { const p = spawn(c, a, { cwd, stdio: ['ignore', 'pipe', 'pipe'], timeout: 240000 }); let t = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (x) => { t = (t + x).slice(-4000); }); p.on('error', (e) => ok({ code: 1, t: e.message })); p.on('close', (code) => ok({ code: code ?? 1, t })); });
async function essayer(e) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'effet-')), [l, h] = (e.format ?? '1920x1080').split('x'), s = Math.min(e.duree ?? 3, 4);
  try {
    fs.cpSync(path.join(BASE, 'effets', e.nom), d, { recursive: true }); fs.copyFileSync(path.join(BASE, 'node/node_modules/gsap/dist/gsap.min.js'), path.join(d, 'gsap.min.js'));
    fs.writeFileSync(path.join(d, 'index.html'), `<!doctype html><html lang="fr"><head><meta charset="UTF-8"><script src="gsap.min.js"></script><style>*{margin:0}html,body{width:${l}px;height:${h}px;overflow:hidden;background:#123}#racine{position:relative;width:100%;height:100%}#e{position:absolute;inset:0}</style></head><body><div id="racine" data-composition-id="racine" data-start="0" data-duration="${s}" data-width="${l}" data-height="${h}"><div id="e" class="clip" data-composition-id="${e.id}" data-composition-src="${e.page}" data-start="0" data-duration="${s}" data-track-index="1"></div></div><script>window.__timelines=window.__timelines||{};window.__timelines.racine=gsap.timeline({paused:true});</script></body></html>`);
    const r = await lancer('hyperframes', ['render', '.', '-o', 'x.mp4', '--quiet'], d);
    if (r.code) return `rendu : ${r.t.trim().split('\n').filter((x) => x.trim()).slice(-2).join(' ').slice(0, 200)}`;
    // Une image unie du début à la fin veut dire que l'effet n'a rien dessiné.
    const v = await lancer('ffmpeg', ['-v', 'error', '-i', 'x.mp4', '-vf', 'fps=4,signalstats,metadata=print:file=-', '-f', 'null', '-'], d);
    const vals = (k) => [...v.t.matchAll(new RegExp(`signalstats\\.${k}=([\\d.]+)`, 'g'))].map((m) => Number(m[1])), bas = vals('YLOW'), min = vals('YMIN'), max = vals('YMAX');
    return bas.length && max.some((x, i) => x - min[i] > 12) ? '' : 'image vide';
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
const attente = [...file];
await Promise.all(Array.from({ length: Math.max(1, Number(n) || 1) }, async () => { for (let e; (e = attente.shift());) { const x = await essayer(e).catch((y) => y.message); e.rendu = !x; if (x) { rates.push(e.nom); console.log(`✗ ${e.nom} : ${x}`); } } }));
fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(catalogue)); fs.renameSync(`${fichier}.tmp`, fichier); fs.chmodSync(fichier, 0o644);
console.log(`Rendus réussis : ${file.length - rates.length} sur ${file.length}. ${catalogue.filter((e) => !e.id).length} extraits à coller ne sont pas essayés ici.`);
