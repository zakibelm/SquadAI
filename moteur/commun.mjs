// Fonctions partagées : chemins, lecture, empreintes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const SOURCE = fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
// Z12_RACINE sert aux tests : les données vont ailleurs, le code et la config restent ici.
export const RACINE = process.env.Z12_RACINE ? fs.realpathSync(process.env.Z12_RACINE) : SOURCE;
export const MANDATS = path.join(RACINE, 'mandats');
export const COFFRE = path.join(RACINE, 'coffre');
export const POSTES = ['camille', 'victor', 'clara', 'ines', 'iris', 'leo', 'maya', 'nadia', 'sam', 'hugo', 'otto'];

export class Refus extends Error {}
export const refuser = (message) => { throw new Refus(message); };

export function lireJson(fichier) {
  if (!fs.existsSync(fichier)) refuser(`Fichier absent : ${path.relative(RACINE, fichier)}`);
  try { return JSON.parse(fs.readFileSync(fichier, 'utf8').replace(/^\uFEFF/, '')); }
  catch (e) { refuser(`JSON illisible dans ${path.relative(RACINE, fichier)} : ${e.message}`); }
}

// Écriture atomique : un arrêt au milieu ne laisse pas un registre tronqué.
export function ecrireJson(fichier, donnees) {
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  const tmp = `${fichier}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(donnees, null, 2) + '\n');
  fs.renameSync(tmp, fichier);
}

// Deux postes peuvent écrire en même temps : un seul à la fois modifie un mandat.
const dormir = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export function verrouiller(id, action) {
  const verrou = path.join(MANDATS, `.verrou-${id}`), limite = Date.now() + 15000;
  fs.mkdirSync(MANDATS, { recursive: true });
  for (;;) {
    try { fs.mkdirSync(verrou); break; } catch (e) {
      if (!['EEXIST', 'EPERM', 'EACCES'].includes(e.code)) throw e;
      // Un verrou de plus d'une minute vient d'une commande interrompue.
      try { if (Date.now() - fs.statSync(verrou).mtimeMs > 60000) { fs.rmdirSync(verrou); continue; } } catch { continue; }
      if (Date.now() > limite) refuser(`Le mandat ${id} est occupé par une autre commande. Réessaie.`);
      dormir(40);
    }
  }
  try { return action(); } finally { fs.rmSync(verrou, { recursive: true, force: true }); }
}

export const sha = (contenu) => crypto.createHash('sha256').update(contenu).digest('hex');

export function listerFichiers(dossier, base = dossier) {
  if (!fs.existsSync(dossier)) return [];
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dossier, e.name);
    if (e.isSymbolicLink()) refuser(`Lien symbolique interdit : ${path.relative(RACINE, p)}`);
    return e.isDirectory() ? listerFichiers(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  }).sort();
}

export function empreinteDossier(dossier) {
  return sha(listerFichiers(dossier).map((f) => `${f}\0${sha(fs.readFileSync(path.join(dossier, f)))}`).join('\n'));
}

export const empreinteFichier = (f) => (fs.existsSync(f) ? sha(fs.readFileSync(f)) : null);
export const nombre = (v) => typeof v === 'number' && Number.isFinite(v);
export const texte = (v) => typeof v === 'string' && v.trim().length > 0 && !/^(à fixer|a fixer|todo|n\/a)\b/i.test(v.trim());
