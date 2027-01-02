// Skills et plugins de Camille. Chaque ajout est préparé, montré à Zaki, puis exécuté après sa signature.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { listerFichiers, refuser, sha } from '../moteur/commun.mjs';
import { lireZip } from '../moteur/skills.mjs';

const NOM = /^[a-z0-9][a-z0-9-]{0,63}$/, PLUGIN = /^[a-z0-9][\w.-]{0,99}@[a-z0-9][\w.-]{0,99}$/i;
const SOURCE = /^(?:[a-z0-9][\w.-]*\/[\w.-]+|https:\/\/[^\s@]+)$/i, TEXTE = /\.(md|txt|csv|json|ya?ml)$/i;
const SYNCHRO = 'synced';
const listerDoux = (base) => { try { return fs.readdirSync(base, { recursive: true }).map(String); } catch { return []; } };
const MAX_FICHIERS = 300, MAX_OCTETS = 20e6;

const entete = (md, cle) => {
  const bloc = md.replace(/\r/g, '').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  const m = bloc.match(new RegExp(`^${cle}:[ \\t]*(.*(?:\\n[ \\t]+.*)*)`, 'm'))?.[1] ?? '';
  return m.replace(/^[>|][+-]?\s*/, '').replace(/\s+/g, ' ').trim().replace(/^(["'])(.*)\1$/, '$2');
};

export class Ajouts {
  constructor({ claude, env, racine, maison }) {
    Object.assign(this, { claude, env, racine, compte: path.join(maison, '.claude', 'skills'), squad: path.join(racine, '.claude', 'skills') });
  }

  #lancer(args) {
    const [programme, ...avant] = [].concat(this.claude);
    return new Promise((ok, echec) => execFile(programme, [...avant, 'plugin', ...args], { cwd: this.racine, env: this.env, timeout: 180e3, maxBuffer: 50e6 }, (e, sortie, erreur) => {
      if (!e) return ok(sortie);
      let m = (erreur || sortie || e.message).trim(); try { const j = JSON.parse(sortie); m = j.message ?? j.error ?? m; } catch { /* texte simple */ }
      echec(Object.assign(new Error(String(m).slice(0, 600)), { attendu: true }));
    }));
  }

  skills() {
    const lire = (origine, base, d) => { try { const md = fs.readFileSync(path.join(base, d, 'SKILL.md'), 'utf8'); return [{ nom: path.basename(d), description: entete(md, 'description').slice(0, 400), origine }]; } catch { return []; } };
    const dossiers = (base) => (fs.existsSync(base) ? fs.readdirSync(base) : []);
    // Claude Code copie lui-même les skills du compte claude.ai dans « synced » : on les montre, sans jamais y écrire.
    const synchronises = [['skills', SYNCHRO], ['plugins', SYNCHRO]].map((x) => path.join(path.dirname(this.compte), ...x))
      .flatMap((base) => listerDoux(base).filter((f) => path.basename(f) === 'SKILL.md').flatMap((f) => lire('claude.ai', base, path.dirname(f))));
    return [...dossiers(this.compte).filter((d) => d !== SYNCHRO).flatMap((d) => lire('atelier', this.compte, d)), ...dossiers(this.squad).flatMap((d) => lire('squad', this.squad, d)), ...synchronises].sort((a, b) => a.nom.localeCompare(b.nom));
  }

  async plugins() {
    const [l, c] = await Promise.all([this.#lancer(['list', '--json']), this.#lancer(['marketplace', 'list', '--json'])]);
    const x = JSON.parse(l);
    return { installes: (Array.isArray(x) ? x : x.installed ?? []).map((p) => ({ id: p.id ?? p.pluginId, version: p.version === 'unknown' ? '' : p.version ?? '', actif: p.enabled !== false, retirable: p.scope === 'user' })).filter((p) => !String(p.id).endsWith('@builtin')), catalogues: JSON.parse(c).map((m) => ({ nom: m.name, source: m.repo ?? m.url ?? m.source ?? '' })) };
  }

  async chercher(mots) {
    if (!this.dispo || Date.now() - this.dispo.date > 10 * 60e3) this.dispo = { date: Date.now(), liste: JSON.parse(await this.#lancer(['list', '--json', '--available'])).available ?? [] };
    const m = String(mots ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    return this.dispo.liste.filter((p) => m.every((x) => `${p.pluginId} ${p.description ?? ''}`.toLowerCase().includes(x))).slice(0, 40).map((p) => ({ id: p.pluginId, description: String(p.description ?? '').slice(0, 300) }));
  }

  #lireSkill(fichiers, archive) {
    const md = fichiers.find((f) => /^([^/]+\/)?SKILL\.md$/.test(f.nom)) ?? refuser(`${archive} : SKILL.md absent.`);
    const t = md.contenu.toString('utf8'), nom = entete(t, 'name'), base = md.nom.slice(0, -'SKILL.md'.length);
    if (!NOM.test(nom) || nom === SYNCHRO) refuser(`${archive} : nom de skill absent ou invalide (minuscules, chiffres et tirets).`);
    if (!entete(t, 'description')) refuser(`${archive} : description absente.`);
    const pieces = fichiers.filter((f) => f.nom.startsWith(base)).map((f) => ({ nom: f.nom.slice(base.length), contenu: f.contenu }));
    return { nom, description: entete(t, 'description'), texte: t, pieces };
  }

  // Ne touche à rien : rend ce qui sera fait et ce que Zaki doit voir avant de signer.
  preparer({ type, ...p }) {
    if (type === 'skill-ajouter') {
      const nomFichier = path.basename(String(p.nomFichier ?? 'SKILL.md')), brut = Buffer.from(String(p.contenu ?? ''), 'base64');
      if (!brut.length) refuser('Fichier vide.');
      let lus;
      if (/\.md$/i.test(nomFichier)) lus = [this.#lireSkill([{ nom: 'SKILL.md', contenu: brut }], nomFichier)];
      else {
        const z = lireZip(brut), sousArchives = z.filter((f) => f.nom.endsWith('.skill'));
        lus = z.some((f) => /^([^/]+\/)?SKILL\.md$/.test(f.nom)) || !sousArchives.length ? [this.#lireSkill(z, nomFichier)] : sousArchives.map((f) => this.#lireSkill(lireZip(f.contenu), f.nom));
      }
      const pieces = lus.flatMap((s) => s.pieces);
      if (pieces.length > MAX_FICHIERS || pieces.reduce((n, f) => n + f.contenu.length, 0) > MAX_OCTETS) refuser('Archive trop grosse.');
      if (new Set(lus.map((s) => s.nom)).size !== lus.length) refuser('Deux skills portent le même nom dans cette archive.');
      const scripts = lus.flatMap((s) => s.pieces.filter((f) => !TEXTE.test(f.nom)).map((f) => `${s.nom}/${f.nom}`));
      return {
        titre: lus.length === 1 ? `Ajouter le skill ${lus[0].nom}` : `Ajouter ${lus.length} skills`,
        details: lus.map((s) => `${s.nom}${fs.existsSync(path.join(this.compte, s.nom)) ? ' (remplace la version actuelle)' : ''} : ${s.description.slice(0, 300)}`),
        avertissement: scripts.length ? `Contient des fichiers qui ne sont pas du texte simple, peut-être des programmes : ${scripts.slice(0, 12).join(', ')}${scripts.length > 12 ? '…' : ''}` : null,
        apercu: lus.length === 1 ? lus[0].texte.slice(0, 20000) : null,
        empreinte: sha(brut),
        faire: async () => { for (const s of lus) this.#poser(s); return lus.length === 1 ? `Skill ${lus[0].nom} ajouté.` : `${lus.length} skills ajoutés.`; },
      };
    }
    if (type === 'skill-retirer') {
      if (!NOM.test(p.nom ?? '') || p.nom === SYNCHRO || !fs.existsSync(path.join(this.compte, p.nom))) refuser('Skill introuvable parmi ceux ajoutés depuis l\'atelier.');
      return { titre: `Retirer le skill ${p.nom}`, details: [`${listerFichiers(path.join(this.compte, p.nom)).length} fichier(s) supprimé(s) du serveur, sans copie.`], avertissement: null, empreinte: p.nom, faire: async () => { fs.rmSync(path.join(this.compte, p.nom), { recursive: true, force: true }); return `Skill ${p.nom} retiré.`; } };
    }
    if (type === 'plugin-ajouter' || type === 'plugin-retirer') {
      if (!PLUGIN.test(p.id ?? '')) refuser('Écris le plugin sous la forme nom@catalogue.');
      const ajout = type === 'plugin-ajouter';
      return {
        titre: `${ajout ? 'Installer' : 'Retirer'} le plugin ${p.id}`, details: [ajout ? 'Il sera téléchargé, puis actif dès le prochain message à Camille.' : 'Le plugin et ses données sont retirés du serveur.'],
        avertissement: ajout ? 'Un plugin peut lancer des programmes sur ton serveur, avec les droits du compte de Camille. Installe seulement ce que tu connais.' : null, empreinte: p.id,
        faire: async () => { await this.#lancer(ajout ? ['install', p.id, '--scope', 'user', '--json'] : ['uninstall', p.id, '--scope', 'user', '--json']); return `Plugin ${p.id} ${ajout ? 'installé' : 'retiré'}.`; },
      };
    }
    if (type === 'catalogue-ajouter') {
      if (!SOURCE.test(p.source ?? '')) refuser('Écris le catalogue sous la forme proprietaire/depot, ou une adresse https.');
      return { titre: `Ajouter le catalogue ${p.source}`, details: ['Ses plugins deviendront visibles dans la recherche. Aucun n\'est installé.'], avertissement: null, empreinte: p.source, faire: async () => { await this.#lancer(['marketplace', 'add', p.source]); this.dispo = null; return `Catalogue ${p.source} ajouté.`; } };
    }
    return refuser('Action inconnue.');
  }

  #poser(s) {
    const dest = path.join(this.compte, s.nom), tmp = path.join(this.compte, `.pose-${process.pid}-${s.nom}`);
    fs.rmSync(tmp, { recursive: true, force: true });
    for (const f of s.pieces) {
      const c = path.join(tmp, f.nom);
      if (!c.startsWith(tmp + path.sep)) refuser(`chemin dangereux : ${f.nom}`);
      fs.mkdirSync(path.dirname(c), { recursive: true }); fs.writeFileSync(c, f.contenu);
    }
    fs.rmSync(dest, { recursive: true, force: true }); fs.renameSync(tmp, dest);
  }
}
