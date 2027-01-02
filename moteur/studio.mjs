// Studio vidéo : Léo prépare dans studio/<nom>/, un service enfermé (sans réseau) fabrique le son et l'image.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { RACINE, refuser } from './commun.mjs';

export const STUDIO = path.join(RACINE, 'studio');
export const PORTE = process.env.STUDIO_PORTE ?? '/run/squad-media.sock';
export const TEXTES = /\.(html|css|js|json|txt|md|svg|srt|vtt|ass)$/i;
export const MEDIAS = { mp4: 'video/mp4', webm: 'video/webm', wav: 'audio/wav', mp3: 'audio/mpeg', png: 'image/png', jpg: 'image/jpeg' };
const NOM = /^[a-z0-9][a-z0-9-]{0,59}$/, son = 'wav|mp3', film = 'mp4|webm|mov';
const f = (ext) => new RegExp(`^[\\w][\\w-]*\\.(?:${ext})$`, 'i'), LANGUE = /^(?:fr|ar|en|es)$/, MOTS = /^[a-z0-9]+(?:-[a-z0-9]+){0,9}$/;
// Chaque action a une forme fixe : rien d'autre n'atteint les outils.
export const ACTIONS = {
  voix: { forme: '<texte.txt> <sortie.wav> [fr|ar]', regles: [f('txt'), f('wav'), /^(?:fr|ar)$/], facultatif: 1 },
  verifier: { forme: '', regles: [], facultatif: 0 },
  rendre: { forme: '<sortie.mp4>', regles: [f('mp4')], facultatif: 0 },
  transcrire: { forme: '<son ou vidéo> <sortie.srt|vtt|ass> [fr|ar|en|es]', regles: [f(`${son}|${film}`), f('srt|vtt|ass'), LANGUE], facultatif: 1 },
  incruster: { forme: '<vidéo> <sous-titres.srt|ass> <sortie.mp4>', regles: [f(film), f('srt|ass'), f('mp4')], facultatif: 0 },
  couper: { forme: '<vidéo> <sortie.mp4>', regles: [f(film), f('mp4')], facultatif: 0 },
  apercu: { forme: '<vidéo> <planche.png>', regles: [f(film), f('png')], facultatif: 0 },
  effets: { forme: '<mot-anglais>', regles: [MOTS], facultatif: 0 },
  effet: { forme: '<nom-de-l-effet>', regles: [MOTS], facultatif: 0 },
  son: { forme: '<mots-anglais> <sortie.wav>', regles: [MOTS, f('wav')], facultatif: 0 },
  musique: { forme: '<titre|liste> [sortie.mp3] [secondes]', regles: [MOTS, f('mp3'), /^[1-9]\d{0,2}$/], facultatif: 2 },
  modele: { forme: '<courbe|trajet|telephone|escalier|arbre> <donnees.json> <sortie.mp4>', regles: [/^(?:courbe|trajet|telephone|escalier|arbre)$/, f('json'), f('mp4')], facultatif: 0 },
  mixer: { forme: '<vidéo avec voix> <musique.mp3|wav> <sortie.mp4>', regles: [f(film), f(son), f('mp4')], facultatif: 0 },
  recadrer: { forme: '<vidéo> <sortie.mp4>', regles: [f(film), f('mp4')], facultatif: 0 },
  analyser: { forme: '<vidéo> <planche.png>', regles: [f(film), f('png')], facultatif: 0 },
};

export const nomValide = (nom) => NOM.test(nom ?? '');
export function demande(nom, action, args = []) {
  if (!nomValide(nom)) refuser('Nom de projet requis : minuscules, chiffres et tirets.');
  const a = Object.hasOwn(ACTIONS, action ?? '') ? ACTIONS[action] : refuser(`Action requise : ${Object.keys(ACTIONS).join(', ')}.`);
  if (!Array.isArray(args) || args.length > a.regles.length || args.length < a.regles.length - a.facultatif || !args.every((x, i) => typeof x === 'string' && a.regles[i].test(x))) refuser(`Usage : node z12.mjs studio <nom> ${action} ${a.forme}`.trim());
  return { nom, action, args };
}

const contenu = (d) => fs.readdirSync(path.join(STUDIO, d), { withFileTypes: true }).filter((e) => e.isFile() && MEDIAS[e.name.split('.').pop().toLowerCase()]);
export function lister() {
  if (!fs.existsSync(STUDIO)) return [];
  return fs.readdirSync(STUDIO).filter(nomValide).flatMap((nom) => {
    try {
      const fichiers = contenu(nom).map((e) => { const s = fs.statSync(path.join(STUDIO, nom, e.name)); return { nom: e.name, type: MEDIAS[e.name.split('.').pop().toLowerCase()], date: Math.round(s.mtimeMs), taille: s.size }; }).sort((a, b) => b.date - a.date);
      return [{ nom, date: fichiers[0]?.date ?? 0, fichiers }];
    } catch { return []; }
  }).sort((a, b) => b.date - a.date);
}
// Chemin d'un média à montrer. Un lien qui sort du studio est refusé.
export function media(nom, fichier) {
  const ext = String(fichier ?? '').split('.').pop().toLowerCase(), p = path.join(STUDIO, String(nom), String(fichier));
  if (!nomValide(nom) || !/^[\w][\w.-]*$/.test(fichier ?? '') || !Object.hasOwn(MEDIAS, ext) || !fs.existsSync(p) || fs.realpathSync(p) !== path.join(fs.realpathSync(STUDIO), nom, fichier)) refuser('Média introuvable.');
  return { chemin: p, type: MEDIAS[ext] };
}

export function produire(nom, action, args) {
  const d = demande(nom, action, args);
  if (!fs.existsSync(path.join(STUDIO, nom))) refuser(`Dossier absent : écris d'abord les fichiers dans studio/${nom}/.`);
  return new Promise((ok, echec) => {
    let recu = '';
    const s = net.connect(PORTE, () => s.write(`${JSON.stringify(d)}\n`));
    s.setEncoding('utf8');
    s.on('data', (x) => { recu += x; });
    s.on('error', () => echec(Object.assign(new Error('Le service média ne répond pas sur ce serveur.'), { attendu: true })));
    s.on('close', () => {
      let r; try { r = JSON.parse(recu.trim().split('\n').pop()); } catch { r = { ok: false, sortie: 'Le service média s\'est arrêté avant la fin : durée ou mémoire dépassée.' }; }
      if (r.ok) ok(r.sortie); else echec(Object.assign(new Error(r.sortie), { attendu: true }));
    });
  });
}
