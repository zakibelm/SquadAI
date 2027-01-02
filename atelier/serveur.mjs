#!/usr/bin/env node
// Serveur de l'atelier : sert la page, relaie Zaki et Camille, et n'accepte une décision que signée.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { MANDATS, RACINE, Refus, SOURCE, empreinteFichier, listerFichiers, refuser } from '../moteur/commun.mjs';
import * as M from '../moteur/mandat.mjs';
import * as S from '../moteur/studio.mjs';
import { Ajouts } from './ajouts.mjs';
import { Camille } from './camille.mjs';
import { Defis, clePublique, codeAppareil, lireAppareils, verifierSignature } from './signature.mjs';

const PAGE = path.join(SOURCE, 'atelier', 'page');
const FICHIERS = { '/': ['index.html', 'text/html'], '/atelier.js': ['atelier.js', 'text/javascript'], '/atelier.css': ['atelier.css', 'text/css'] };
const DUREE_SESSION = 12 * 3600e3, MO = 1024 * 1024;
const DECISION = /^node (?:\.\/)?z12\.mjs (approuver|refuser|reprendre|sceller) ([a-z0-9][a-z0-9-]*)/;
const jeton = () => crypto.randomBytes(32).toString('base64url');
const empreinte = (x) => crypto.createHash('sha256').update(x).digest('hex');

export function creerServeur({ origine, dossier, appareils, claude = 'claude', env, connecteurs, reposMs }) {
  fs.mkdirSync(dossier, { recursive: true, mode: 0o700 });
  const fichierDemandes = path.join(dossier, 'demandes-appareils.json');
  const camille = new Camille({ claude, racine: RACINE, env, dossier, connecteurs, reposMs });
  const ajouts = new Ajouts({ claude, env, racine: RACINE, maison: env.HOME });
  const defis = new Defis(), sessions = new Map(), flux = new Set(), actions = new Map();
  const securise = origine.startsWith('https:');

  // ---------- état diffusé ----------
  const resumer = (m) => ({ id: m.id, titre: m.titre, type: m.type, mode: m.mode, statut: m.statut, motif: m.motif, etape: m.etape, etapes: M.parcours(m).etapes.map((e) => ({ id: e.id, titre: e.titre, poste: e.poste, approbation: e.approbation })), cree: m.cree });
  const etatComplet = () => ({
    camille: { ...camille.etat(), demandes: camille.etat().demandes.map(decrire) },
    mandats: M.lister().map(resumer).sort((a, b) => b.cree.localeCompare(a.cree)), douteux: M.douteux(), studio: S.lister(), revision: revisionMandats(),
  });
  const revisionMandats = () => empreinte((fs.existsSync(MANDATS) ? fs.readdirSync(MANDATS) : []).filter((d) => !d.startsWith('.')).flatMap((d) => {
    try { return listerFichiers(path.join(MANDATS, d)).map((f) => { const s = fs.statSync(path.join(MANDATS, d, f)); return `${d}/${f}:${s.size}:${s.mtimeMs}`; }); } catch { return [d]; }
  }).concat(JSON.stringify(S.lister())).join('\n'));
  let minuterie = null;
  const diffuser = () => { minuterie ??= setTimeout(() => { minuterie = null; if (!flux.size) return; const t = `data: ${JSON.stringify(etatComplet())}\n\n`; for (const r of flux) r.write(t); }, 120); };
  camille.on('change', diffuser);
  let revision = '';
  const veille = setInterval(() => { if (!flux.size) return; for (const r of flux) if (!sessionValide(r.jeton)) { r.end(); flux.delete(r); } else r.write(': ok\n\n'); const n = revisionMandats(); if (n !== revision) { revision = n; diffuser(); } }, 3000);
  veille.unref();

  // Ce que Zaki voit d'une demande, et ce que sa signature couvre.
  function decrire(d) {
    const cmd = String(d.entree?.command ?? '').trim().match(DECISION);
    if (d.outil === 'AskUserQuestion') return { ...d, genre: 'question' };
    if (!cmd) return { ...d, genre: 'action' };
    let pieces = [];
    if (cmd[1] === 'approuver') try { pieces = Object.keys(M.charger(cmd[2]).pieces ?? {}); } catch { /* le moteur expliquera */ }
    return { ...d, genre: 'decision', decision: cmd[1], mandat: cmd[2], pieces };
  }
  const contenuDemande = (d) => {
    const x = decrire(d);
    return empreinte(JSON.stringify([d.id, d.outil, d.entree, x.mandat ? empreinteFichier(path.join(MANDATS, x.mandat, 'mandat.json')) : null, ...(x.pieces ?? []).map((f) => empreinteFichier(path.join(MANDATS, x.mandat, f)))]));
  };

  // ---------- sessions ----------
  const sessionValide = (j) => { const s = j && sessions.get(empreinte(j)); return Boolean(s && s.fin > Date.now() && lireAppareils(appareils).some((a) => a.id === s.appareil)); };
  const jetonDe = (q) => String(q.headers.cookie ?? '').match(/(?:^|;\s*)atelier=([\w-]{43})(?:;|$)/)?.[1];
  const signer = (corps, but, contenu) => {
    const r = corps.signature ?? {};
    let defi; try { defi = JSON.parse(Buffer.from(String(r.clientDataJSON ?? ''), 'base64url').toString('utf8')).challenge; } catch { refuser('Signature illisible.'); }
    defis.prendre(defi, but, contenu);
    return verifierSignature(lireAppareils(appareils), r, { defi, origine });
  };
  const defi = (but, contenu) => ({ defi: defis.creer(but, contenu), appareils: lireAppareils(appareils).map((a) => a.id), domaine: new URL(origine).hostname });

  // ---------- mandats ----------
  const mandat = (id) => {
    const m = M.charger(id), e = M.etape(m), base = M.dossier(id);
    const p = M.parcours(m);
    return {
      ...resumer(m), accepte: e.accepte, retours: m.retours,
      manques: m.statut === 'en cours' ? M.problemes(m) : [],
      resume: m.statut === 'attend approbation' ? M.resumeApprobation(id) : null,
      etapes: p.etapes.map((x, i) => ({ id: x.id, titre: x.titre, poste: x.poste, approbation: x.approbation, accepte: x.accepte, fait: m.statut === 'fermé' || i < m.etape, livrables: x.livrables.map((l) => ({ ...l, present: fs.existsSync(path.join(base, l.fichier)) })) })),
      defauts: m.defauts, approbations: m.approbations.map(({ etape, date }) => ({ etape, date })),
      fichiers: listerFichiers(base).filter((f) => f !== 'mandat.json' && f !== 'journal.jsonl'),
      journal: M.journal(id).slice(-200).map(({ registre, ...x }) => x),
    };
  };
  const fichier = (id, nom) => {
    M.charger(id);
    const base = M.dossier(id);
    if (!listerFichiers(base).includes(nom)) refuser('Fichier introuvable.');
    const b = fs.readFileSync(path.join(base, nom));
    if (b.length > 2 * MO) refuser('Fichier trop gros pour être affiché.');
    return { nom, texte: b.includes(0) ? null : b.toString('utf8') };
  };
  // Le moteur attend parfois un verrou : on le lance à part pour ne pas figer la page.
  const moteur = (args) => new Promise((ok, echec) => execFile(process.execPath, [path.join(SOURCE, 'z12.mjs'), ...args], { env: { ...env, Z12_RACINE: RACINE }, timeout: 30e3 }, (e, s, err) => (e ? echec(new Refus((err || e.message).trim())) : ok(s.trim()))));
  const phrase = (t, max = 20000) => (typeof t === 'string' && t.trim() && t.length <= max ? t.trim() : refuser(`Texte requis, ${max} caractères au plus.`));
  const demande = (id) => camille.demandes.get(id) ?? refuser('Cette demande n\'attend plus de réponse.');

  // ---------- routes ----------
  const OUVERTES = {
    'GET /api/session': (q) => ({ connecte: sessionValide(jetonDe(q)), appareils: lireAppareils(appareils).length }),
    'POST /api/connexion/defi': () => defi('connexion'),
    'POST /api/connexion': (q, c, r) => {
      const a = signer(c, 'connexion'), j = jeton();
      for (const [k, s] of sessions) if (s.fin < Date.now()) sessions.delete(k);
      sessions.set(empreinte(j), { appareil: a.id, fin: Date.now() + DUREE_SESSION });
      r.setHeader('Set-Cookie', `atelier=${j}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${DUREE_SESSION / 1000}${securise ? '; Secure' : ''}`);
      return { connecte: true };
    },
    // Dépose une demande. Seul l'administrateur du serveur peut l'accepter : voir appareil.mjs.
    'POST /api/appareils': (q, c) => {
      const a = { id: String(c.id ?? ''), cle: String(c.cle ?? ''), alg: Number(c.alg), nom: String(c.nom ?? '').replace(/[^\p{L}\p{N} .,()-]/gu, '').slice(0, 60) || 'Appareil' };
      if (!/^[\w-]{16,1400}$/.test(a.id) || !/^[\w-]{40,2000}$/.test(a.cle)) refuser('Demande d\'appareil invalide.');
      clePublique(a.cle, a.alg);
      const l = lireAppareils(fichierDemandes).filter((x) => x.id !== a.id && Date.now() - x.date < 24 * 3600e3).slice(-9);
      fs.writeFileSync(fichierDemandes, JSON.stringify([...l, { ...a, date: Date.now() }]), { mode: 0o600 });
      return { code: codeAppareil(a) };
    },
  };
  const FERMEES = {
    'GET /api/etat': () => etatComplet(),
    'POST /api/deconnexion': (q, c, r) => { sessions.delete(empreinte(jetonDe(q))); r.setHeader('Set-Cookie', 'atelier=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'); return {}; },
    'POST /api/message': (q, c) => { camille.envoyer(phrase(c.texte)); return {}; },
    'POST /api/interrompre': () => { camille.interrompre(); return {}; },
    'POST /api/conversation/nouvelle': () => { if (camille.occupee || camille.demandes.size || camille.postes.size) refuser('Camille travaille encore. Interromps-la d\'abord.'); camille.nouvelle(); return {}; },
    'GET /api/mandat': (q, c, r, u) => mandat(u.get('id')),
    'GET /api/fichier': (q, c, r, u) => fichier(u.get('id'), u.get('nom')),
    'POST /api/arreter': async (q, c) => {
      M.charger(c.id);
      const message = await moteur(['arreter', c.id, `--motif=${phrase(c.motif, 500)}`, '--poste', 'camille']);
      if (camille.occupee || camille.demandes.size) camille.interrompre();
      return { message };
    },
    'POST /api/demande/defi': (q, c) => { const d = demande(c.id); return defi(`demande:${d.id}`, contenuDemande(d)); },
    'POST /api/demande/signer': (q, c) => {
      const d = demande(c.id);
      if (d.outil === 'AskUserQuestion') refuser('Une question se répond, elle ne se signe pas.');
      const a = signer(c, `demande:${d.id}`, contenuDemande(d));
      camille.repondre(d.id, { behavior: 'allow', updatedInput: d.entree });
      camille.noter('systeme', `Signé par Zaki (${a.nom}) : ${String(d.entree.command ?? d.outil).slice(0, 300)}`);
      return {};
    },
    'POST /api/demande/refuser': (q, c) => {
      const d = demande(c.id), motif = String(c.motif ?? '').trim().slice(0, 2000);
      camille.repondre(d.id, { behavior: 'deny', message: `Zaki refuse.${motif ? ` Motif : ${motif}` : ' Demande-lui pourquoi avant de continuer.'}` });
      camille.noter('systeme', `Refusé par Zaki${motif ? ` : ${motif}` : '.'}`);
      return {};
    },
    'POST /api/demande/repondre': (q, c) => {
      const d = demande(c.id);
      if (d.outil !== 'AskUserQuestion') refuser('Cette demande exige ta signature.');
      const reponses = Object.fromEntries((d.entree.questions ?? []).map((x) => [x.question, phrase(c.reponses?.[x.question], 4000)]));
      camille.repondre(d.id, { behavior: 'allow', updatedInput: { ...d.entree, answers: reponses } });
      camille.noter('zaki', Object.entries(reponses).map(([k, v]) => `${k}\n${v}`).join('\n\n'));
      return {};
    },
    'GET /api/ajouts': async () => {
      let plugins = { installes: [], catalogues: [] }, erreur = null;
      try { plugins = await ajouts.plugins(); } catch (e) { erreur = e.message; }
      return { skills: ajouts.skills(), ...plugins, erreur };
    },
    'GET /api/ajouts/chercher': async (q, c, r, u) => ({ resultats: await ajouts.chercher(u.get('mots')) }),
    'POST /api/ajouts/preparer': (q, c) => {
      for (const [k, a] of actions) if (a.fin < Date.now()) actions.delete(k);
      if (actions.size >= 10) actions.delete(actions.keys().next().value);
      const a = ajouts.preparer(c), id = jeton();
      actions.set(id, { ...a, fin: Date.now() + 10 * 60e3 });
      return { id, titre: a.titre, details: a.details, avertissement: a.avertissement, apercu: a.apercu ?? null, ...defi(`ajout:${id}`, a.empreinte) };
    },
    'POST /api/ajouts/signer': async (q, c) => {
      const a = actions.get(c.id) ?? refuser('Demande expirée. Recommence.');
      actions.delete(c.id);
      signer(c, `ajout:${c.id}`, a.empreinte);
      const message = await a.faire();
      camille.relancer(); camille.noter('systeme', `${message} Signé par Zaki.`);
      return { message };
    },
  };

  const lireCorps = (q, max) => new Promise((ok, echec) => {
    const morceaux = []; let n = 0;
    q.on('data', (d) => { n += d.length; if (n > max) { echec(new Refus('Envoi trop gros.')); q.destroy(); } else morceaux.push(d); });
    q.on('end', () => { try { const c = JSON.parse(Buffer.concat(morceaux).toString('utf8') || '{}'); ok(c && typeof c === 'object' && !Array.isArray(c) ? c : {}); } catch { echec(new Refus('Envoi illisible.')); } });
    q.on('error', echec);
  });

  // Le lecteur du navigateur demande la vidéo par morceaux.
  const envoyerMedia = (q, r, { chemin, type }) => {
    const taille = fs.statSync(chemin).size, m = String(q.headers.range ?? '').match(/^bytes=(\d*)-(\d*)$/);
    let debut = 0, fin = taille - 1;
    if (m && (m[1] || m[2])) { debut = m[1] ? Number(m[1]) : Math.max(0, taille - Number(m[2])); if (m[1] && m[2]) fin = Math.min(fin, Number(m[2])); }
    if (debut > fin) { r.writeHead(416, { 'Content-Range': `bytes */${taille}` }); return r.end(); }
    r.writeHead(m ? 206 : 200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': fin - debut + 1, ...(m ? { 'Content-Range': `bytes ${debut}-${fin}/${taille}` } : {}) });
    const f = fs.createReadStream(chemin, { start: debut, end: fin }); f.on('error', () => r.destroy()); r.on('close', () => f.destroy()); return f.pipe(r);
  };

  const serveur = http.createServer(async (q, r) => {
    const url = new URL(q.url, 'http://atelier'), cle = `${q.method} ${url.pathname}`;
    const rendre = (code, x) => { if (!r.headersSent) r.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); r.end(JSON.stringify(x)); };
    r.setHeader('Cache-Control', 'no-store'); r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Referrer-Policy', 'no-referrer');
    r.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; media-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    try {
      if (q.method === 'GET' && Object.hasOwn(FICHIERS, url.pathname)) {
        const [nom, type] = FICHIERS[url.pathname];
        r.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` }); return r.end(fs.readFileSync(path.join(PAGE, nom)));
      }
      // Une autre page web ouverte dans le navigateur de Zaki ne peut pas agir ici.
      if (q.method !== 'GET' && q.headers.origin !== origine) return rendre(403, { erreur: 'Origine refusée.' });
      const ouverte = Object.hasOwn(OUVERTES, cle), jetonRecu = jetonDe(q);
      if (!ouverte && !sessionValide(jetonRecu)) return rendre(401, { erreur: 'Connecte-toi.' });
      if (cle === 'GET /api/flux') {
        r.writeHead(200, { 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' });
        r.jeton = jetonRecu; flux.add(r); q.on('close', () => flux.delete(r));
        return r.write(`data: ${JSON.stringify(etatComplet())}\n\n`);
      }
      if (cle === 'GET /api/studio') return envoyerMedia(q, r, S.media(url.searchParams.get('nom'), url.searchParams.get('fichier')));
      const route = ouverte ? OUVERTES[cle] : Object.hasOwn(FERMEES, cle) ? FERMEES[cle] : null;
      if (!route) return rendre(404, { erreur: 'Adresse inconnue.' });
      const corps = q.method === 'GET' ? {} : await lireCorps(q, cle === 'POST /api/ajouts/preparer' ? 28 * MO : 128 * 1024);
      rendre(200, await route(q, corps, r, url.searchParams));
    } catch (e) {
      if (e instanceof Refus || e.attendu) return rendre(400, { erreur: e.message });
      console.error(e); rendre(500, { erreur: 'Erreur du serveur. Le détail est dans son journal.' });
    }
  });
  serveur.on('close', () => { clearInterval(veille); camille.arreter(); });
  return { serveur, camille };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === path.join(SOURCE, 'atelier', 'serveur.mjs')) {
  const e = process.env, dossier = e.ATELIER_DOSSIER ?? path.join(os.homedir(), '.atelier');
  // Liste courte et volontaire : aucune clé API ne passe, donc Claude Code utilise le forfait du compte connecté.
  const env = Object.fromEntries(['PATH', 'HOME', 'USER', 'LANG', 'TZ', 'DISABLE_AUTOUPDATER', 'SystemRoot', 'APPDATA', 'USERPROFILE', 'TEMP'].filter((k) => e[k]).map((k) => [k, e[k]]));
  env.CLAUDE_CODE_SYNC_SKILLS = '1'; // skills et plugins du compte claude.ai connecté
  const port = Number(e.ATELIER_PORT ?? 8712);
  const { serveur } = creerServeur({ origine: e.ATELIER_ORIGINE ?? `http://localhost:${port}`, dossier, appareils: e.ATELIER_APPAREILS ?? path.join(dossier, 'appareils.json'), claude: e.ATELIER_CLAUDE ?? 'claude', env, connecteurs: e.ATELIER_CONNECTEURS });
  // Sur le serveur, systemd ouvre la porte et la donne : seul nginx peut y frapper.
  if (e.LISTEN_FDS === '1') serveur.listen({ fd: 3 }); else serveur.listen(port, '127.0.0.1', () => console.log(`Atelier : http://localhost:${port}`));
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { serveur.close(); serveur.closeAllConnections(); setTimeout(() => process.exit(0), 300); });
}
