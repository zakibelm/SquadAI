import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DEPOT, ecrire, md, racine, z12 } from './outils.mjs';

const { creerServeur } = await import('../atelier/serveur.mjs');
const { codeAppareil } = await import('../atelier/signature.mjs');
const maison = path.join(racine, 'maison'), dossier = path.join(racine, 'atelier'), appareils = path.join(racine, 'appareils.json'), connecteurs = path.join(racine, 'connecteurs.json');
fs.mkdirSync(maison);
const ORIGINE = 'https://atelier.test';
const { serveur, camille } = creerServeur({ origine: ORIGINE, dossier, appareils, connecteurs, claude: [process.execPath, path.join(DEPOT, 'tests', 'aides', 'faux-claude.mjs')], env: { PATH: process.env.PATH, HOME: maison, SystemRoot: process.env.SystemRoot ?? '' } });

// Un appareil de Zaki, imité : il signe comme le ferait un téléphone.
const paire = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), b = (x) => Buffer.from(x).toString('base64url');
const zaki = { id: b(crypto.randomBytes(24)), cle: b(paire.publicKey.export({ format: 'der', type: 'spki' })), alg: -7, nom: 'PC <b>' };
function signature(defi, { origine = ORIGINE, drapeaux = 5, cle = paire.privateKey, site = 'atelier.test', type = 'webauthn.get' } = {}) {
  const c = Buffer.from(JSON.stringify({ type, challenge: defi, origin: origine })), a = Buffer.concat([crypto.createHash('sha256').update(site).digest(), Buffer.from([drapeaux, 0, 0, 0, 1])]);
  return { id: zaki.id, authenticatorData: b(a), clientDataJSON: b(c), signature: b(crypto.sign('sha256', Buffer.concat([a, crypto.createHash('sha256').update(c).digest()]), cle)) };
}
let base, biscuit = '';
async function api(adresse, corps, plus = {}) {
  const r = await fetch(`${base}/api/${adresse}`, { method: corps === undefined ? 'GET' : 'POST', headers: { ...(corps === undefined ? {} : { origin: ORIGINE }), cookie: biscuit, ...plus }, body: corps === undefined ? undefined : JSON.stringify(corps) });
  return { http: r.status, biscuit: r.headers.get('set-cookie'), ...(await r.json()) };
}
const attendre = async (f) => { for (let i = 0; i < 200; i++) { const x = f(); if (x) return x; await new Promise((ok) => setTimeout(ok, 25)); } throw new Error('délai dépassé'); };
const demande = () => attendre(() => [...camille.demandes.values()][0]);
const dernier = (t) => attendre(() => camille.messages.at(-1)?.texte.includes(t) && !camille.occupee);

before(async () => { await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${serveur.address().port}`; });
after(() => { serveur.close(); serveur.closeAllConnections(); });

test('atelier : rien ne répond sans connexion ni depuis un autre site', async () => {
  for (const r of ['etat', 'flux', 'mandat?id=x', 'ajouts']) assert.equal((await api(r)).http, 401);
  for (const r of ['message', 'demande/signer', 'ajouts/signer', 'arreter']) assert.equal((await api(r, {})).http, 401);
  assert.equal((await api('connexion/defi', {}, { origin: 'https://ailleurs.test' })).http, 403);
});

test('atelier : un appareil ne sert qu\'après l\'accord de l\'administrateur', async () => {
  const { http, code, ...r } = await api('appareils', zaki); assert.equal(http, 200); assert.equal(code, codeAppareil(zaki));
  const d = await api('connexion/defi', {});
  assert.match((await api('connexion', { signature: signature(d.defi) })).erreur, /pas accepté/);
  const outil = (...a) => spawnSync(process.execPath, [path.join(DEPOT, 'atelier', 'appareil.mjs'), ...a], { encoding: 'utf8', env: { ...process.env, ATELIER_DOSSIER: dossier, ATELIER_APPAREILS: appareils } });
  const affiche = codeAppareil(zaki);
  assert.equal(outil('accepter', '0000').status, 1);
  assert.equal(outil('accepter', affiche).status, 0);
  assert.ok(!outil('liste').stdout.includes('<'));
  assert.equal(r.erreur, undefined);
});

test('atelier : la connexion refuse les signatures fausses, rejouées ou sans vérification', async () => {
  const essai = async (o) => api('connexion', { signature: signature((await api('connexion/defi', {})).defi, o) });
  const autre = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
  for (const o of [{ cle: autre }, { drapeaux: 1 }, { origine: 'https://ailleurs.test' }, { site: 'ailleurs.test' }, { type: 'webauthn.create' }]) assert.equal((await essai(o)).http, 400, JSON.stringify(Object.keys(o)));
  const s = signature((await api('connexion/defi', {})).defi), ok = await api('connexion', { signature: s });
  assert.equal(ok.http, 200); assert.match(ok.biscuit, /HttpOnly; SameSite=Strict.*Secure/);
  assert.equal((await api('connexion', { signature: s })).http, 400);
  biscuit = ok.biscuit.split(';')[0];
  assert.equal((await api('etat')).http, 200);
});

test('atelier : Camille reçoit les messages, sans clé API ni mode sans demande', async () => {
  assert.equal((await api('message', { texte: 'bonjour' })).http, 200);
  await dernier('reçu : bonjour');
  const l = JSON.parse(fs.readFileSync(path.join(maison, 'lancement.json')));
  assert.ok(l.args.includes('manual') && l.args.includes('camille') && l.args.includes('--strict-mcp-config'));
  assert.ok(!l.args.some((a) => /dangerous|bypass/i.test(a)) && !l.env.includes('ANTHROPIC_API_KEY'));
});

test('atelier : seuls les connecteurs du serveur sont chargés, toujours en mode strict', async () => {
  const lancer = async (t) => { camille.arreter(); await api('message', { texte: t }); await dernier(`reçu : ${t}`); return JSON.parse(fs.readFileSync(path.join(maison, 'lancement.json'))).args; };
  assert.ok(!(await lancer('sans')).some((a) => a.startsWith('--mcp-config')));
  fs.writeFileSync(connecteurs, '{"mcpServers":{}}');
  const args = await lancer('avec');
  assert.ok(args.includes(`--mcp-config=${connecteurs}`) && args.includes('--strict-mcp-config'));
  fs.unlinkSync(connecteurs); camille.arreter();
});

test('atelier : approuver exige une signature liée au contenu affiché', async () => {
  assert.ok(z12('nouveau', 'a1', '--titre', 'Essai', '--type', 'automatisation', '--mode', 'fictif').ok);
  ecrire('mandats/a1/01-cadrage.md', md('Besoin', 'Périmètre', 'Exclusions'));
  assert.ok(z12('passer', 'a1', '--poste', 'camille').ok);
  await api('message', { texte: 'approuver a1' });
  const d = await demande(), vue = (await api('etat')).camille.demandes[0];
  assert.equal(vue.decision, 'approuver'); assert.deepEqual(vue.pieces, ['01-cadrage.md']);
  assert.equal((await api('demande/repondre', { id: d.id, reponses: {} })).http, 400);
  const connexion = await api('connexion/defi', {});
  assert.equal((await api('demande/signer', { id: d.id, signature: signature(connexion.defi) })).http, 400);
  const avant = await api('demande/defi', { id: d.id });
  fs.appendFileSync(path.join(racine, 'mandats/a1/01-cadrage.md'), '\nAjout discret après affichage.\n');
  assert.match((await api('demande/signer', { id: d.id, signature: signature(avant.defi) })).erreur, /a changé/);
  assert.equal(camille.demandes.size, 1);
  const apres = await api('demande/defi', { id: d.id });
  assert.equal((await api('demande/signer', { id: d.id, signature: signature(apres.defi) })).http, 200);
  await dernier('"behavior":"allow"');
});

test('atelier : refuser et répondre ne demandent pas de signature', async () => {
  await api('message', { texte: 'approuver a1' });
  await api('demande/refuser', { id: (await demande()).id, motif: 'trop large' });
  await dernier('trop large'); assert.ok(camille.messages.at(-1).texte.includes('deny'));
  await api('message', { texte: 'question' });
  const q = await demande();
  assert.equal((await api('demande/defi', { id: 'inconnu' })).http, 400);
  await api('demande/repondre', { id: q.id, reponses: { 'Quel canal ?': 'Courriel' } });
  await dernier('"Quel canal ?":"Courriel"');
});

test('atelier : lecture limitée aux fichiers du mandat', async () => {
  ecrire('coffre/a1/reserves.json', { secret: 'cas' });
  assert.equal((await api('mandat?id=a1')).etapes.length, 7);
  assert.ok((await api('fichier?id=a1&nom=01-cadrage.md')).texte.includes('Besoin'));
  for (const n of ['../../coffre/a1/reserves.json', '/etc/passwd', '..']) assert.equal((await api(`fichier?id=a1&nom=${encodeURIComponent(n)}`)).http, 400);
  assert.equal((await api('fichier?id=../coffre/a1&nom=reserves.json')).http, 400);
});

test('atelier : une vidéo du studio se lit par morceaux, connecté seulement', async () => {
  ecrire('studio/reel/final.mp4', '0123456789');
  const lire = (h = {}, c = biscuit) => fetch(`${base}/api/studio?nom=reel&fichier=final.mp4`, { headers: { cookie: c, ...h } });
  assert.equal((await lire({}, '')).status, 401);
  const tout = await lire(); assert.equal(tout.status, 200); assert.equal(tout.headers.get('content-type'), 'video/mp4'); assert.equal(await tout.text(), '0123456789');
  for (const [r, v] of [['bytes=2-4', '234'], ['bytes=7-', '789'], ['bytes=-2', '89'], ['bytes=5-99', '56789']]) { const x = await lire({ range: r }); assert.equal(x.status, 206); assert.equal(await x.text(), v, r); }
  assert.equal((await lire({ range: 'bytes=50-' })).status, 416);
  assert.equal((await api('studio?nom=..&fichier=appareils.json')).http, 400);
  assert.equal((await api('etat')).studio[0].nom, 'reel');
});

test('atelier : arrêter agit tout de suite, même avec un motif piégé', async () => {
  const r = await api('arreter', { id: 'a1', motif: '--poste otto' });
  assert.equal(r.http, 200); assert.equal((await api('mandat?id=a1')).statut, 'bloqué');
});

test('atelier : un skill s\'ajoute après signature seulement', async () => {
  const contenu = b('---\nname: mon-skill\ndescription: Aide à écrire.\n---\nTexte').replace(/-/g, '+').replace(/_/g, '/');
  const f = path.join(maison, '.claude/skills/mon-skill/SKILL.md');
  const p = await api('ajouts/preparer', { type: 'skill-ajouter', nomFichier: 'SKILL.md', contenu });
  assert.equal(p.titre, 'Ajouter le skill mon-skill'); assert.ok(!fs.existsSync(f));
  assert.equal((await api('ajouts/signer', { id: p.id, signature: signature((await api('connexion/defi', {})).defi) })).http, 400); assert.ok(!fs.existsSync(f));
  const q = await api('ajouts/preparer', { type: 'skill-ajouter', nomFichier: 'SKILL.md', contenu });
  assert.equal((await api('ajouts/signer', { id: q.id, signature: signature(q.defi) })).http, 200); assert.ok(fs.existsSync(f));
  assert.ok((await api('ajouts')).skills.some((s) => s.nom === 'mon-skill' && s.description === 'Aide à écrire.'));
  for (const nom of ['synced', '../x', 'A B']) assert.equal((await api('ajouts/preparer', { type: 'skill-ajouter', nomFichier: 'SKILL.md', contenu: Buffer.from(`---\nname: ${nom}\ndescription: x\n---\n`).toString('base64') })).http, 400);
});

test('atelier : un plugin s\'installe après signature, sans option glissée dans son nom', async () => {
  for (const id of ['--yes', 'x', 'a@b --yes', '-a@b']) assert.equal((await api('ajouts/preparer', { type: 'plugin-ajouter', id })).http, 400);
  const p = await api('ajouts/preparer', { type: 'plugin-ajouter', id: 'outil@officiel' });
  assert.match(p.avertissement, /programmes/);
  assert.equal((await api('ajouts/signer', { id: p.id, signature: signature(p.defi) })).http, 200);
  assert.match(fs.readFileSync(path.join(maison, 'plugins.log'), 'utf8'), /^plugin install outil@officiel --scope user --json$/m);
  assert.equal((await api('ajouts/chercher?mots=outil')).resultats.length, 1);
});

test('atelier : une panne de Claude Code se voit, et la conversation reprend', async () => {
  await api('message', { texte: 'mourir' });
  await attendre(() => camille.messages.at(-1).de === 'systeme' && /arrêté pendant le travail/.test(camille.messages.at(-1).texte));
  await api('message', { texte: 'retour' }); await dernier('reçu : retour');
  assert.ok(JSON.parse(fs.readFileSync(path.join(maison, 'lancement.json'))).args.join(' ').includes('--resume session-test'));
});

test('atelier : retirer un appareil ferme ses connexions', async () => {
  fs.writeFileSync(appareils, '[]');
  assert.equal((await api('etat')).http, 401);
});
