// Installe les fichiers .skill localement et vérifie leur empreinte contre le registre.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { RACINE, SOURCE, ecrireJson, empreinteDossier, lireJson, refuser, sha } from './commun.mjs';

export const SKILLS = lireJson(path.join(SOURCE, 'config', 'skills.json'));
const CIBLE = path.join(RACINE, '.claude', 'skills');
const EMPREINTES = path.join(CIBLE, 'empreintes.json');
// Le registre ne garantit que SKILL.md. Les annexes de texte passent, jamais un script.
const TEXTE = /\.(md|txt|csv|json)$/i;

export function lireZip(buf) {
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
  if (fin < 0) refuser('archive illisible');
  const fichiers = [];
  let p = buf.readUInt32LE(fin + 16);
  for (let n = buf.readUInt16LE(fin + 10); n > 0; n--) {
    if (buf.readUInt32LE(p) !== 0x02014b50) refuser('archive endommagée');
    const methode = buf.readUInt16LE(p + 10), taille = buf.readUInt32LE(p + 20), reel = buf.readUInt32LE(p + 24);
    const ln = buf.readUInt16LE(p + 28), lx = buf.readUInt16LE(p + 30), lc = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    const nom = buf.toString('utf8', p + 46, p + 46 + ln);
    p += 46 + ln + lx + lc;
    if (nom.endsWith('/')) continue;
    if (reel > 20e6) refuser(`fichier trop gros : ${nom}`);
    if (nom.includes('\\') || nom.includes(':') || nom.startsWith('/') || nom.split('/').includes('..')) refuser(`chemin dangereux : ${nom}`);
    const debut = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const brut = buf.subarray(debut, debut + taille);
    fichiers.push({ nom, contenu: methode === 0 ? brut : methode === 8 ? zlib.inflateRawSync(brut, { maxOutputLength: 20e6 }) : refuser('compression non prise en charge') });
  }
  return fichiers;
}

export function installer(source) {
  if (!fs.existsSync(source ?? '')) refuser(`Dossier ou archive introuvable : ${source}`);
  const archives = fs.statSync(source).isDirectory()
    ? fs.readdirSync(source).filter((f) => f.endsWith('.skill')).map((f) => ({ nom: f, contenu: fs.readFileSync(path.join(source, f)) }))
    : source.endsWith('.skill') ? [{ nom: path.basename(source), contenu: fs.readFileSync(source) }]
      : lireZip(fs.readFileSync(source)).filter((f) => f.nom.endsWith('.skill'));
  if (!archives.length) refuser('Aucun fichier .skill trouvé.');
  const installes = new Set(), ecartes = [], connues = fs.existsSync(EMPREINTES) ? lireJson(EMPREINTES) : {};
  for (const a of archives) {
    try {
      const fichiers = lireZip(a.contenu);
      const md = fichiers.find((f) => /^([^/]+\/)?SKILL\.md$/.test(f.nom)) ?? refuser('SKILL.md absent');
      const prefixe = md.nom.slice(0, -'SKILL.md'.length);
      const nom = md.contenu.toString('utf8').match(/^name:\s*["']?([a-z0-9-]+)/m)?.[1];
      const ref = SKILLS.find((s) => s.nom === nom) ?? refuser(`« ${nom} » n'est pas au registre`);
      if (!sha(md.contenu).startsWith(ref.empreinte)) refuser('empreinte différente du registre : à relire avant installation');
      const dest = path.join(CIBLE, nom);
      fs.rmSync(dest, { recursive: true, force: true });
      for (const f of fichiers.filter((x) => x.nom.startsWith(prefixe))) {
        if (!TEXTE.test(f.nom)) { ecartes.push(`${nom} : ${f.nom} non installé, ce n'est pas un texte`); continue; }
        const cible = path.join(dest, f.nom.slice(prefixe.length));
        fs.mkdirSync(path.dirname(cible), { recursive: true });
        fs.writeFileSync(cible, f.contenu);
      }
      connues[nom] = empreinteDossier(dest); installes.add(nom);
    } catch (e) { ecartes.push(`${a.nom} : ${e.message}`); }
  }
  if (installes.size) ecrireJson(EMPREINTES, connues);
  return { installes: [...installes].sort(), ecartes };
}

export function verifier() {
  const connues = fs.existsSync(EMPREINTES) ? lireJson(EMPREINTES) : {};
  return SKILLS.map((s) => {
    const f = path.join(CIBLE, s.nom, 'SKILL.md');
    return { ...s, etat: !fs.existsSync(f) ? 'absent' : sha(fs.readFileSync(f)).startsWith(s.empreinte) && connues[s.nom] === empreinteDossier(path.join(CIBLE, s.nom)) ? 'conforme' : 'modifié' };
  });
}
