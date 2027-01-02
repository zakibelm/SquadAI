#!/usr/bin/env node
// Lancé par systemd pour chaque demande, sans réseau et sans accès au reste du serveur. Une ligne JSON entre, une ligne JSON sort.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { STUDIO, demande } from '../../moteur/studio.mjs';

const MEDIA = process.env.MEDIA_COMMANDE ?? '/usr/local/bin/media', BASE = process.env.MEDIA_BASE ?? '/usr/local/lib/squad/media', GSAP = process.env.MEDIA_GSAP ?? `${BASE}/node/node_modules/gsap/dist/gsap.min.js`;
const STYLE = "FontSize=13,Bold=1,Outline=1,Shadow=0,Alignment=2,MarginV=104,MarginL=34,MarginR=66";
const COMMANDES = {
  voix: ([t, s, l = 'fr']) => [['voix', `@${t}`, s, '--langue', l]],
  verifier: () => [['hyperframes', 'check', '.']],
  rendre: ([s]) => [['hyperframes', 'render', '.', '-o', s, '--quiet'], ['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,width,height:format=duration,size', '-of', 'csv=p=0', s]],
  transcrire: ([e, s, l]) => [['transcrire', e, s, ...(l ? ['--langue', l] : [])]],
  incruster: ([v, t, s]) => [['ffmpeg', '-v', 'error', '-y', '-i', v, '-vf', `subtitles=${t}:force_style='${STYLE}'`, '-c:a', 'copy', '-movflags', '+faststart', s]],
  couper: ([v, s]) => [['auto-editor', v, '-o', s, '--no-open', '--progress', 'none']],
  apercu: ([v, s]) => [['ffmpeg', '-v', 'error', '-y', '-i', v, '-vf', 'fps=1,scale=270:-2,tile=6x3:padding=6', '-frames:v', '1', '-update', '1', s]],
  son: ([m, s]) => { const pret = path.join(BASE, 'sons', `${m}.mp3`); return fs.existsSync(pret) ? [['ffmpeg', '-v', 'error', '-y', '-i', pret, '-ar', '48000', s]] : [['son', m.replaceAll('-', ' '), '-o', s]]; },
  // La musique baisse quand la voix parle, puis le tout est ramené au volume attendu par les réseaux (-14 LUFS).
  mixer: ([v, m, s]) => [['ffmpeg', '-v', 'error', '-y', '-i', v, '-stream_loop', '-1', '-i', m, '-filter_complex', '[0:a]aresample=48000,asplit[voix][cle];[1:a]aresample=48000,volume=0.35[fond];[fond][cle]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[bas];[voix][bas]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1:LRA=11,aresample=48000[a]', '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', s]],
  recadrer: ([v, s]) => [['ffmpeg', '-v', 'error', '-y', '-i', v, '-filter_complex', '[0:v]split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=40,eq=brightness=-0.12[fond];[b]scale=1080:1920:force_original_aspect_ratio=decrease[net];[fond][net]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p[v]', '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-c:a', 'copy', '-movflags', '+faststart', s]],
};
const lireJson = (f) => JSON.parse(fs.readFileSync(path.join(BASE, f), 'utf8'));
const voulu = (nom) => lireJson('effets/catalogue.json').find((e) => e.nom === nom && e.rendu !== false) ?? (() => { throw new Error(`Effet inconnu : ${nom}. Cherche avec « effets <mot-anglais> ».`); })();
// Actions qui ne se résument pas à une commande.
const SPECIALES = {
  effets: async ([mot]) => {
    const mots = mot.split('-'), t = lireJson('effets/catalogue.json').filter((e) => e.rendu !== false && mots.every((m) => `${e.nom} ${e.titre} ${e.description} ${e.mots.join(' ')}`.toLowerCase().includes(m)));
    return t.length ? `${t.length} effets${t.length > 40 ? ', les 40 premiers' : ''}\n${t.slice(0, 40).map((e) => `${e.nom} (${[e.genre, e.format, e.duree && `${e.duree} s`, !e.id && 'à coller'].filter(Boolean).join(', ')}) : ${e.description}`).join('\n')}` : 'Aucun effet pour ce mot. Essaie en anglais : transition, chart, caption, text, cursor, logo, map, background.';
  },
  effet: async ([nom], dossier) => {
    const e = voulu(nom), de = path.join(BASE, 'effets', nom), gardes = [];
    for (const f of fs.readdirSync(de, { recursive: true }).filter((f) => fs.statSync(path.join(de, f)).isFile())) {
      const vers = path.join(dossier, f === 'AIDE.md' ? `compositions/AIDE-${nom}.md` : f), haut = path.dirname(vers);
      fs.mkdirSync(haut, { recursive: true });
      if (!`${fs.realpathSync(haut)}${path.sep}`.startsWith(`${fs.realpathSync(dossier)}${path.sep}`)) throw new Error('Dossier refusé.');
      try { fs.copyFileSync(path.join(de, f), vers, fs.constants.COPYFILE_EXCL); } catch (x) { if (x.code !== 'EEXIST') throw x; gardes.push(f); }
    }
    const [l, h] = (e.format ?? '').split('x');
    return [`${nom} est dans ton projet : ${e.page}`, gardes.length && `Déjà présents, laissés tels quels : ${gardes.length} fichier(s).`,
      e.id ? `À monter ainsi :\n<div id="${nom}" class="clip" data-composition-id="${e.id}" data-composition-src="${e.page}" data-start="0" data-duration="${e.duree ?? 3}" data-track-index="1"${l ? ` data-width="${l}" data-height="${h}"` : ''}${e.variables.length ? " data-variable-values='{...}'" : ''}></div>` : 'Extrait à coller : ouvre la page et reprends son HTML, son style et son animation dans index.html.',
      e.variables.length && `Variables : ${e.variables.map((v) => `${v.id} (${v.type}, défaut ${JSON.stringify(v.defaut)?.slice(0, 90)})`).join(' ; ')}`,
      'Les textes, noms et chiffres fournis sont des exemples : remplace-les tous.'].filter(Boolean).join('\n');
  },
  musique: async ([titre, s, secondes], dossier) => {
    const t = lireJson('musique/catalog.json').tracks, x = t.find((m) => m.id === titre), liste = t.map((m) => `${m.id} : ${m.mood.join(', ')}, ${Math.round(m.bpm)} bpm, ${Math.round(m.duration)} s`).join('\n');
    if (titre === 'liste') return liste;
    if (!x || !s) throw new Error(`${x ? 'Il manque le fichier de sortie.' : 'Titre inconnu.'} Titres :\n${liste}`);
    const d = Math.min(Number(secondes ?? x.duration), Math.floor(x.duration)), r = await lancer(['ffmpeg', '-v', 'error', '-y', '-i', path.join(BASE, 'musique', x.file), '-t', String(d), '-af', `afade=t=out:st=${Math.max(0, d - 1.5)}:d=1.5`, '-b:a', '192k', s], dossier);
    if (r.code) throw new Error(propre(r.t)); return `${s} : ${d} s. Musique créée par IA, libre d'usage commercial ; une réclamation automatique d'une plateforme reste possible.`;
  },
  // Le modèle travaille dans un dossier à part : ses données ne choisissent ni le fichier de sortie, ni une autre page.
  modele: async ([type, donnees, s], dossier) => {
    const d = JSON.parse(fs.readFileSync(path.join(dossier, donnees), 'utf8')), t = fs.mkdtempSync(path.join(os.tmpdir(), 'modele-'));
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Les données doivent être un objet JSON.');
    delete d.out; delete d.template; fs.writeFileSync(path.join(t, 'film.json'), JSON.stringify(d));
    const r = await lancer(['modele', type, path.join(t, 'film.json')], t);
    if (r.code) throw new Error(propre(r.t));
    fs.copyFileSync(path.join(t, 'film.mp4'), path.join(dossier, s)); fs.rmSync(t, { recursive: true, force: true });
    return `${s} est prêt, 1080x1920, sans son. Regarde-le avec apercu.`;
  },
  analyser: async ([v, s], dossier) => {
    const infos = await lancer(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', v], dossier);
    if (infos.code) throw new Error(propre(infos.t));
    const j = JSON.parse(infos.t), duree = Number(j.format.duration), im = j.streams.find((x) => x.codec_type === 'video'), audio = j.streams.some((x) => x.codec_type === 'audio');
    if (!im) throw new Error('Aucune image dans ce fichier.');
    const c = await lancer(['ffmpeg', '-v', 'error', '-y', '-i', v, '-an', '-vf', "select='gt(scene,0.3)',metadata=print:file=-", '-f', 'null', '-'], dossier);
    const coupes = [...c.t.matchAll(/pts_time:([\d.]+)/g)].map((x) => Number(x[1])), plans = [0, ...coupes].map((d, i, a) => [d, a[i + 1] ?? duree]);
    const vues = plans.slice(0, 24).map(([a, b]) => ((a + b) / 2).toFixed(2));
    const pl = await lancer(['ffmpeg', '-v', 'error', '-y', '-i', v, '-vf', `select='${vues.map((t) => `lt(prev_pts*TB,${t})*gte(pts*TB,${t})`).join('+')}',scale=270:-2,tile=6x${Math.ceil(vues.length / 6)}:padding=6`, '-frames:v', '1', '-update', '1', s], dossier);
    const son = audio ? await lancer(['ffmpeg', '-hide_banner', '-nostats', '-i', v, '-vn', '-af', 'ebur128', '-f', 'null', '-'], dossier) : null, lufs = son?.t.match(/I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:\s+-?[\d.]+ LUFS)/)?.[1];
    if (pl.code) throw new Error(propre(pl.t));
    return `${im.width}x${im.height}, ${duree.toFixed(1)} s, ${plans.length} plans, ${(duree / plans.length).toFixed(1)} s par plan en moyenne${lufs ? `, son à ${lufs} LUFS` : ', sans son'}\nCoupes franches mesurées : ${coupes.map((x) => x.toFixed(1)).join(', ') || 'aucune'} (les fondus ne sont pas vus)\nPlanche : une image au milieu de chaque plan${plans.length > 24 ? ', 24 premiers' : ''}.`;
  },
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
  if (Object.hasOwn(SPECIALES, action)) textes.push(await SPECIALES[action](args, dossier));
  else for (const c of COMMANDES[action](args)) { const x = await lancer(c, dossier); textes.push(propre(x.t)); code = x.code; if (code) break; }
  r = { ok: code === 0, sortie: textes.filter(Boolean).join('\n') || (code ? `Échec (code ${code}).` : 'Terminé.') };
} catch (e) { r = { ok: false, sortie: e.message }; }
process.stdout.write(`${JSON.stringify(r)}\n`, () => process.exit(0));
