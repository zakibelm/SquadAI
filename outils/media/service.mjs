#!/usr/bin/env node
// Lancé par systemd pour chaque demande, sans réseau et sans accès au reste du serveur. Une ligne JSON entre, une ligne JSON sort.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { STUDIO, demande } from '../../moteur/studio.mjs';

const MEDIA = process.env.MEDIA_COMMANDE ?? '/usr/local/bin/media', GSAP = process.env.MEDIA_GSAP ?? '/usr/local/lib/squad/media/node/node_modules/gsap/dist/gsap.min.js';
const STYLE = "FontSize=13,Bold=1,Outline=1,Shadow=0,Alignment=2,MarginV=104,MarginL=34,MarginR=66";
const COMMANDES = {
  voix: ([t, s, l = 'fr']) => [['voix', `@${t}`, s, '--langue', l]],
  verifier: () => [['hyperframes', 'check', '.']],
  rendre: ([s]) => [['hyperframes', 'render', '.', '-o', s, '--quiet'], ['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,width,height:format=duration,size', '-of', 'csv=p=0', s]],
  transcrire: ([e, s, l]) => [['transcrire', e, s, ...(l ? ['--langue', l] : [])]],
  incruster: ([v, t, s]) => [['ffmpeg', '-v', 'error', '-y', '-i', v, '-vf', `subtitles=${t}:force_style='${STYLE}'`, '-c:a', 'copy', '-movflags', '+faststart', s]],
  couper: ([v, s]) => [['auto-editor', v, '-o', s, '--no-open', '--progress', 'none']],
  apercu: ([v, s]) => [['ffmpeg', '-v', 'error', '-y', '-i', v, '-vf', 'fps=1,scale=270:-2,tile=6x3:padding=6', '-frames:v', '1', '-update', '1', s]],
};
const lancer = (args, cwd) => new Promise((ok) => {
  const p = spawn(MEDIA, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }); let t = '';
  for (const s of [p.stdout, p.stderr]) { s.setEncoding('utf8'); s.on('data', (x) => { t = (t + x).slice(-20000); }); }
  p.on('error', (e) => ok({ code: 1, t: e.message }));
  p.on('close', (code) => ok({ code: code ?? 1, t }));
});
const propre = (t) => t.replace(/\x1b\[[0-9;]*m/g, '').split(/[\r\n]+/).filter((l) => l.trim() && !/@hf-|Framey|desktop app|^\[hyperframes\] check:|%\s/.test(l)).join('\n').slice(-5000);

const ligne = await new Promise((ok) => readline.createInterface({ input: process.stdin }).once('line', ok).once('close', () => ok('')));
let r;
try {
  const { nom, action, args } = (({ nom, action, args }) => demande(nom, action, args))(JSON.parse(ligne)), dossier = path.join(STUDIO, nom);
  if (fs.realpathSync(dossier) !== path.join(fs.realpathSync(STUDIO), nom)) throw new Error('Dossier refusé.');
  if (['rendre', 'verifier'].includes(action) && !fs.existsSync(path.join(dossier, 'gsap.min.js'))) fs.copyFileSync(GSAP, path.join(dossier, 'gsap.min.js'));
  const textes = []; let code = 0;
  for (const c of COMMANDES[action](args)) { const x = await lancer(c, dossier); textes.push(propre(x.t)); code = x.code; if (code) break; }
  r = { ok: code === 0, sortie: textes.filter(Boolean).join('\n') || (code ? `Échec (code ${code}).` : 'Terminé.') };
} catch (e) { r = { ok: false, sortie: e.message }; }
process.stdout.write(`${JSON.stringify(r)}\n`, () => process.exit(0));
