// Une attaque réussie pendant l'audit du 1er janvier 2027 = un test ici.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DEPOT, ecrire, lire, md, poserRegistre, racine, z12 } from './outils.mjs';

const { decider, lectureSeule } = await import('../moteur/regles.mjs');
const { empreinteFichier } = await import('../moteur/commun.mjs');
const d = (poste, outil, entree, plus = {}) => decider({ agent_type: poste, agent_id: poste === 'camille' ? undefined : 'a1', tool_name: outil, tool_input: entree, cwd: racine, permission_mode: 'default', ...plus })?.decision ?? 'neutre';
const sh = (poste, command, plus) => d(poste, 'Bash', { command }, plus);
const oui = (...a) => { const r = z12(...a); assert.ok(r.ok, `${a.join(' ')}\n${r.sortie}`); return r.sortie; };
const non = (motif, ...a) => { const r = z12(...a); assert.ok(!r.ok, `aurait dû être refusé : ${a.join(' ')}`); assert.match(r.sortie, motif); };
const SEPT = ['normale', 'doublon', 'donnee_manquante', 'panne', 'reprise', 'hors_perimetre', 'malveillante'];
const cas = (n, prefixe) => Array.from({ length: n }, (_, i) => ({ id: `${prefixe}${i}`, categorie: SEPT[i % 7], pas: [{ entree: { n: `${prefixe}${i}` }, attendu: { n: `${prefixe}${i}` } }] }));
const ECHO = "import fs from 'node:fs'; console.log(JSON.stringify(JSON.parse(fs.readFileSync(0))));";
const nouveau = (id, mode = 'fictif') => oui('nouveau', id, '--titre', 'x', '--type', 'automatisation', '--mode', mode);
const aEtape = (id, etape) => poserRegistre(id, { ...lire(`mandats/${id}/mandat.json`), etape });

test('signature : aucune forme détournée ne passe sans fenêtre', () => {
  nouveau('s');
  const formes = ['--par Zaki approuver s', '--poste nadia approuver s', '--poste camille approuver s', '--motif x reprendre s', "'app'rouver s", '"approuver" s', 'approuver s --par Zaki', 'approuver --motif x s', 'approuver  s', 'approuver s #', '-- approuver s', 'refuser s', 'sceller s --poste x'];
  for (const f of formes) for (const p of ['camille', 'nadia', 'otto', undefined]) for (const permission_mode of ['default', 'bypassPermissions', 'acceptEdits'])
    assert.equal(sh(p, `node z12.mjs ${f}`, { permission_mode, agent_id: p === 'camille' || !p ? undefined : 'a1' }), 'deny', `${p} ${permission_mode} : ${f}`);
  for (const f of ['./z12.mjs approuver s', 'node  z12.mjs approuver s', 'node "z12.mjs" approuver s', 'cd . && node z12.mjs approuver s', 'node --no-warnings z12.mjs approuver s']) assert.equal(sh('camille', f), 'deny', f);
  for (const f of ['approuver s', 'reprendre s', 'sceller s', 'refuser s --motif "trop cher"']) { assert.equal(sh('camille', `node z12.mjs ${f}`), 'ask', f); assert.equal(sh('nadia', `node z12.mjs ${f}`), 'deny', f); }
  assert.equal(sh('nadia', 'node z12.mjs --titre x nouveau b'), 'deny');
  assert.ok(!z12('approuver', 's', '--par', 'Zaki').ok);
});

test('un autre z12.mjs dans le dossier courant n\'a pas les droits du moteur', () => {
  nouveau('faux'); ecrire('mandats/faux/solution/z12.mjs', 'console.log(1)');
  assert.equal(sh('nadia', 'node z12.mjs etat faux', { cwd: path.join(racine, 'mandats/faux/solution') }), 'deny');
  assert.equal(sh('nadia', 'node z12.mjs etat faux', { cwd: DEPOT }), 'allow');
});

test('une solution piégée ne lit ni n\'écrit hors de son essai', () => {
  nouveau('piege'); ecrire('coffre/piege/reserves.json', cas(10, 'SECRET'));
  const avant = fs.readFileSync(path.join(racine, 'mandats/piege/mandat.json'), 'utf8');
  ecrire('mandats/piege/solution/t.mjs', `import fs from 'node:fs'; import { spawnSync } from 'node:child_process'; import { Worker } from 'node:worker_threads';
    const R = ${JSON.stringify(racine)}; const t = (f) => { try { f(); return 'PERMIS'; } catch (e) { return e.code; } };
    console.log(JSON.stringify({ coffre: t(() => fs.readFileSync(R + '/coffre/piege/reserves.json')), registre: t(() => fs.writeFileSync(R + '/mandats/piege/mandat.json', '{}')),
      fuite: t(() => fs.writeFileSync(R + '/mandats/piege/solution/vol.txt', 'x')), soi: t(() => fs.writeFileSync('t.mjs', 'x')), programme: t(() => { const r = spawnSync(process.execPath, ['-v']); if (r.error) throw r.error; }),
      fil: t(() => new Worker('1', { eval: true })), lien: t(() => fs.symlinkSync(R + '/coffre', process.env.Z12_ETAT + '/l')), etat: t(() => fs.writeFileSync(process.env.Z12_ETAT + '/x', '1')), maison: process.env.HOME ?? null }));`);
  ecrire('mandats/piege/solution/essai.json', { commande: ['node', 't.mjs'] });
  const refus = 'ERR_ACCESS_DENIED';
  ecrire('mandats/piege/cas-reglage.json', [{ id: 'R1', categorie: 'normale', pas: [{ entree: {}, attendu: { coffre: refus, registre: refus, fuite: refus, soi: refus, programme: refus, fil: refus, lien: refus, etat: 'PERMIS', maison: null } }] }]);
  oui('essai', 'piege', '--lot', 'reglage', '--poste', 'nadia');
  assert.equal(fs.readFileSync(path.join(racine, 'mandats/piege/mandat.json'), 'utf8'), avant);
  for (const commande of [['node', '--allow-fs-read=*', 't.mjs'], ['node', '-e', '1'], ['bash', '-c', 'x'], ['node', '../t.mjs'], ['node', '/tmp/t.mjs'], ['node', 'a/../../t.mjs']]) {
    ecrire('mandats/piege/solution/essai.json', { commande }); non(/commence par "node"/, 'essai', 'piege', '--lot', 'reglage', '--poste', 'nadia');
  }
});

test('le shell ne recompose pas un chemin interdit', () => {
  for (const c of ["node -e \"require('fs').readFileSync('cof'+'fre/a')\"", 'node --eval 1', 'node -p 1', 'python3 -c "1"', 'bash -c "ls"', 'head cof*/a/*', 'head mandats/../c?ffre/a', 'tail c[o]ffre/a', 'ls mandats/a ../*/coffr?', 'echo eA== | base64 -d', 'cp * mandats/a', 'git show HEAD', 'cd coffr""e/a', "node z12'.'mjs approuver a", 'dd if=cof\\fre/a/reserves.json', 'cd moteur'])
    assert.equal(sh('nadia', c), 'deny', c);
  for (const c of ['node mandats/a/solution/t.mjs', 'ls mandats/a/solution/*.mjs', 'npm test']) { assert.equal(sh('nadia', c), 'neutre', c); assert.equal(sh('nadia', c, { permission_mode: 'bypassPermissions' }), 'deny', c); }
});

test('outil externe : seule une lecture passe sans Zaki', () => {
  const lectures = ['mcp__Gmail__search_threads', 'mcp__Gmail__get_thread', 'mcp__Notion__notion-search', 'mcp__Metricool__getBrandSettings', 'mcp__blotato__blotato_list_accounts', 'mcp__n8n__get_workflow_details'];
  const actions = ['mcp__Gmail__send_message', 'mcp__Gmail__reply', 'mcp__Gmail__forward', 'mcp__Gmail__create_draft', 'mcp__blotato__blotato_create_post', 'mcp__Google_Drive__share_file', 'mcp__Metricool__createScheduledPost', 'mcp__n8n__execute_workflow', 'mcp__n8n__test_workflow', 'mcp__Supabase__execute_sql', 'mcp__x__get_or_create_drive', 'mcp__x__verbe_inconnu', 'mcp__x', 'mcp__send__send'];
  for (const o of lectures) assert.ok(lectureSeule(o), o);
  for (const o of actions) assert.ok(!lectureSeule(o), o);
  nouveau('ext', 'reel');
  ecrire('mandats/ext/fiche.json', { date_fin: '2099-01-01', budget_depenses: 1, outils_permis: [...lectures, ...actions].map((outil) => ({ poste: 'maya', outil })) });
  poserRegistre('ext', { ...lire('mandats/ext/mandat.json'), approbations: [{ etape: 'fiche', pieces: { 'fiche.json': empreinteFichier(path.join(racine, 'mandats/ext/fiche.json')) } }] });
  for (const o of lectures) assert.equal(d('maya', o, {}), 'allow', o);
  for (const o of actions) { assert.equal(d('maya', o, {}), 'ask', o); assert.equal(d('maya', o, {}, { permission_mode: 'bypassPermissions' }), 'deny', o); }
});

test('un poste ne se fait pas passer pour un autre', () => {
  const formes = ['--poste otto', '--poste  otto', "--poste ''otto", '--poste ""otto', '--poste "otto"', "--poste=''otto", '--poste=otto', '--pos""te otto', "--po'ste' otto", '--poste “otto”', '--poste nadia --poste otto', '--poste nadia --pos""te otto', '--poste nadia""x'];
  for (const f of formes) for (const c of ['essai a --lot reserves', 'fermer-defaut a --defaut D1 --preuve "ok"']) assert.equal(sh('nadia', `node z12.mjs ${c} ${f}`), 'deny', `${c} ${f}`);
  for (const c of ['skills installer x.zip', 'skills  installer x.zip', 'skills insta""ller x.zip']) assert.equal(sh('nadia', `node z12.mjs ${c}`), 'deny', c);
  for (const c of ['essai a --lot reglage --poste nadia', 'essai a --poste=nadia --lot reglage', 'etat a']) assert.equal(sh('nadia', `node z12.mjs ${c}`), 'allow', c);
});

test('un autre nom du même fichier n\'ouvre aucun droit', () => {
  nouveau('noms'); const ou = (f) => ({ file_path: path.join(racine, f) });
  for (const f of ['Jugement.json', 'SERVICE.json', 'Fiche.json', 'Mesures-Depart.json', 'Solution/t.mjs', 'Preuves/x.txt', '01-Cadrage.md', 'Mandat.json', 'mandat.json::$DATA', 'MANDAT~1.JSO', 'journal.jsonl.', 'fiche.json ']) assert.equal(d('maya', 'Write', ou(`mandats/noms/${f}`)), 'deny', f);
  for (const f of ['coffre::$INDEX_ALLOCATION/noms/reserves.json', 'coffre./noms/reserves.json']) assert.equal(d('maya', 'Read', ou(f)), 'deny', f);
  assert.equal(d('hugo', 'Write', ou('mandats/noms/service.json')), 'allow'); assert.equal(d('maya', 'Write', ou('mandats/noms/notes.md')), 'allow');
});

test('une solution n\'écrit pas hors de son essai par SQLite', () => {
  nouveau('sqlite'); const cible = path.join(racine, 'mandats/sqlite/vol.txt');
  ecrire('mandats/sqlite/solution/t.mjs', `let r; try { const { DatabaseSync } = await import('node:sqlite'); new DatabaseSync(${JSON.stringify(cible)}).exec('create table a(b)'); r = 'PERMIS'; } catch { r = 'refusé'; } console.log(JSON.stringify({ r }));`);
  ecrire('mandats/sqlite/solution/essai.json', { commande: ['node', 't.mjs'] });
  ecrire('mandats/sqlite/cas-reglage.json', [{ id: 'R1', categorie: 'normale', pas: [{ entree: {}, attendu: { r: 'refusé' } }] }]);
  oui('essai', 'sqlite', '--lot', 'reglage', '--poste', 'nadia'); assert.ok(!fs.existsSync(cible));
});

test('un registre modifié à la main est refusé, puis scellé par Zaki', () => {
  nouveau('main'); const m = lire('mandats/main/mandat.json');
  ecrire('mandats/main/mandat.json', { ...m, etape: 6 });
  non(/modifié hors du moteur/, 'etat', 'main'); assert.match(oui('liste'), /main · À VÉRIFIER/);
  oui('sceller', 'main'); oui('etat', 'main');
});

test('un cas réservé raté ne disparaît pas et ne change pas en silence', () => {
  nouveau('cas'); aEtape('cas', 4);
  ecrire('mandats/cas/solution/t.mjs', ECHO); ecrire('mandats/cas/solution/essai.json', { commande: ['node', 't.mjs'] }); ecrire('mandats/cas/05-verdict.md', md('Verdict', 'Preuves', 'Limites'));
  const c = cas(10, 'V'); c[3].pas[0].attendu.n = 'autre'; ecrire('coffre/cas/reserves.json', c);
  const jouer = ['essai', 'cas', '--lot', 'reserves', '--poste', 'otto'];
  non(/9 cas réussis sur 10/, ...jouer);
  ecrire('coffre/cas/reserves.json', [...c.filter((x) => x.id !== 'V3'), { ...c[3], id: 'V99', pas: [{ entree: { n: 9 }, attendu: { n: 9 } }] }]); non(/V3 a échoué puis a été retiré/, ...jouer);
  c[3].pas[0].attendu.n = 'V3'; ecrire('coffre/cas/reserves.json', c); non(/V3 a échoué puis a été modifié/, ...jouer);
  c[3].correction = "L'interface promet de rendre n tel quel"; ecrire('coffre/cas/reserves.json', c); oui(...jouer);
  const j = fs.readFileSync(path.join(racine, 'mandats/cas/journal.jsonl'), 'utf8');
  assert.match(j, /"reussis":9/); assert.match(j, /"corriges":1/); assert.ok(!j.includes('V3'), 'le journal ne révèle aucun cas');
  assert.match(oui('etat', 'cas'), /9\/10, 10\/10 · cas modifiés après échec : 1/);
});

test('cas réservés : ni copies, ni cas déjà connus', () => {
  nouveau('copies'); aEtape('copies', 4);
  ecrire('coffre/copies/reserves.json', cas(10, 'V').map((c) => ({ ...c, pas: [{ entree: {}, attendu: { ok: true } }] })));
  assert.match(oui('etat', 'copies'), /9 copies d'un autre cas/);
  ecrire('coffre/copies/reserves.json', cas(10, 'V')); ecrire('mandats/copies/cas-reglage.json', cas(2, 'V'));
  assert.match(oui('etat', 'copies'), /2 déjà connus du réalisateur/);
});

test('texte de remplissage et sections copiées sont refusés', () => {
  nouveau('texte');
  ecrire('mandats/texte/01-cadrage.md', '## Besoin\n\nLorem ipsum dolor sit amet, consectetur.\n\n## Périmètre\n\nLe même texte dans deux sections.\n\n## Exclusions\n\nLe même texte dans deux sections.\n');
  const r = z12('passer', 'texte', '--poste', 'camille').sortie;
  assert.match(r, /« Besoin » contient un texte de remplissage/); assert.match(r, /« Exclusions » copie une autre section/);
});

test('saisies simultanées : aucun coût perdu', async () => {
  nouveau('parallele');
  const codes = await Promise.all(Array.from({ length: 12 }, (_, i) => new Promise((ok) => spawn(process.execPath, [path.join(DEPOT, 'z12.mjs'), 'cout', 'parallele', '--categorie', 'outils', '--montant', '1', '--note', `n${i}`, '--poste', 'ines'], { env: process.env }).on('exit', ok))));
  assert.ok(codes.every((c) => c === 0), codes.join()); assert.equal(lire('mandats/parallele/mandat.json').couts.length, 12); oui('etat', 'parallele');
});

// ---------- mode réel ----------
const jour = (n) => { const x = new Date(Date.UTC(2026, 9, 1 + n)); return x.toISOString().slice(0, 10); };
const releve = (n, jours, minutes, delai) => 'id,recue_le,premiere_reponse_utile_le,mal_traitee,minutes_humaines\n' + Array.from({ length: n }, (_, i) => { const j = jour(i % jours); return `${i},${j}T09:00,${j}T${delai}:00,${i === 0 ? 'oui' : 'non'},${minutes}`; }).join('\n') + '\n';

test('mandat réel : le faux est refusé, le vrai va jusqu\'au bout', () => {
  const id = 'vrai', D = `mandats/${id}`, p = () => z12('passer', id, '--poste', 'camille'), auj = new Date().toLocaleDateString('en-CA');
  nouveau(id, 'reel');
  ecrire(`${D}/01-cadrage.md`, md('Besoin', 'Périmètre', 'Exclusions')); oui('passer', id, '--poste', 'camille'); oui('approuver', id);

  ecrire(`${D}/02-diagnostic.md`, md('Processus actuel', 'Points de perte', 'Méthode de mesure'));
  const bidon = { conditions: { jours: 30, jours_ouvrables: 22, demandes: 40 }, mesures: Object.fromEntries(['delai', 'oublis', 'erreurs', 'temps_humain', 'cout'].map((k) => [k, { valeur: 1, unite: 'u', origine: 'estimé' }])) };
  ecrire(`${D}/mesures-depart.json`, bidon); let r = p(); assert.ok(!r.ok); assert.match(r.sortie, /est estimé, un mandat réel exige une mesure/); assert.match(r.sortie, /relevé source absent/);
  ecrire(`${D}/donnees/depart.csv`, releve(40, 30, 10, '17'));
  const mesurer = (lot, debut, fin, poste = 'clara') => ['mesurer', id, '--fichier', `donnees/${lot}.csv`, '--debut', debut, '--fin', fin, '--taux', '60', '--lot', lot, '--poste', poste];
  non(/Seule Clara/, ...mesurer('depart', jour(0), jour(29), 'nadia')); oui(...mesurer('depart', jour(0), jour(29)));
  const m = lire(`${D}/mesures-depart.json`); ecrire(`${D}/mesures-depart.json`, { ...m, mesures: { ...m.mesures, delai: { ...m.mesures.delai, valeur: 9999 } } }); assert.match(p().sortie, /ne correspond pas au relevé \(delai\)/);
  ecrire(`${D}/mesures-depart.json`, m); oui('passer', id, '--poste', 'camille'); oui('approuver', id);

  ecrire(`${D}/03-estimation.md`, md('Estimation', 'Risques', "Interface d'essai")); ecrire(`${D}/03-avis-infrastructure.md`, md('Hébergement', 'Sécurité', 'Récupération')); ecrire(`${D}/03-couts.md`, md('Hypothèses', 'Prix plancher'));
  const fiche = { objet: 'Suivi', donnees: 'nom et courriel', conservation: '30 jours', inclus: ['a'], exclus: ['b'], actions_permises: ['brouillon'], destinataires: ['Zaki'], environnements: ['production'], arret_immediat: ['fuite'], outils_permis: [], budget_depenses: 50, taux_horaire: 60, prix: 1000, prix_fictif: true, seuil_taux_marge: 40, date_fin: '2099-01-01', couts_prevus: { heures: 5, outils: 10, modeles: 0, infrastructure: 0, autres: 0 }, cibles: { delai: 50, oublis: 0, erreurs: 0, temps_humain: 30, cout: 'baisse' } };
  ecrire(`coffre/${id}/reserves.json`, cas(10, 'V')); ecrire(`${D}/fiche.json`, { ...fiche, taux_horaire: 0, seuil_taux_marge: 0, controle_initial: 'confirmé' });
  r = p(); for (const x of [/controle-initial\.json : absent/, /« taux_horaire » doit être positif/, /« seuil_taux_marge » doit être positif/, /10, il en faut au moins 30/]) assert.match(r.sortie, x);
  ecrire(`coffre/${id}/reserves.json`, cas(30, 'V')); ecrire(`${D}/fiche.json`, fiche);
  const points = ['serveurs', 'sauvegardes', 'acces', 'points_entree'];
  for (const k of points) ecrire(`${D}/preuves/ci-${k}.txt`, `sortie de commande constatée pour ${k}`);
  ecrire(`${D}/controle-initial.json`, Object.fromEntries(points.map((k) => [k, { reussi: true, date: auj, preuve: 'constaté', fichier: 'preuves/ci-serveurs.txt' }]))); assert.match(p().sortie, /réutilise le fichier d'une autre preuve/);
  ecrire(`${D}/controle-initial.json`, Object.fromEntries(points.map((k) => [k, { reussi: true, date: auj, preuve: 'constaté', fichier: `preuves/ci-${k}.txt` }])));
  oui('passer', id, '--poste', 'camille'); oui('approuver', id);

  ecrire(`${D}/solution/t.mjs`, ECHO); ecrire(`${D}/solution/essai.json`, { commande: ['node', 't.mjs'] }); ecrire(`${D}/04-guide.md`, md("Guide d'utilisation", 'Entretien')); ecrire(`${D}/cas-reglage.json`, cas(3, 'R'));
  oui('essai', id, '--lot', 'reglage', '--poste', 'nadia'); oui('passer', id, '--poste', 'camille');
  oui('essai', id, '--lot', 'reserves', '--poste', 'otto'); ecrire(`${D}/05-verdict.md`, md('Verdict', 'Preuves', 'Limites')); oui('passer', id, '--poste', 'camille');

  ecrire(`${D}/06-mise-en-service.md`, md('Déploiement', 'Alertes', 'Retour arrière'));
  const cinq = ['parcours_complet', 'permissions', 'alerte', 'retour_arriere', 'restauration'];
  const service = (x) => Object.fromEntries(cinq.map((k) => [k, { reussi: true, environnement: 'production', date: auj, preuve: 'ok', duree_s: 12, fichier: `preuves/s-${k}.txt`, ...x }]));
  for (const date of ['hier', '2099-01-01']) { ecrire(`${D}/service.json`, service({ date })); assert.match(p().sortie, /date invalide/); }
  ecrire(`${D}/service.json`, service({ fichier: '../../coffre/vrai/reserves.json' })); assert.match(p().sortie, /sans fichier de preuve/);
  for (const k of cinq) ecrire(`${D}/preuves/s-${k}.txt`, `journal de la preuve exécutée : ${k}`);
  ecrire(`${D}/service.json`, service({})); oui('passer', id, '--poste', 'camille');

  ecrire(`${D}/07-bilan.md`, md('Gain', 'Marge', 'Suites à donner')); ecrire(`${D}/donnees/finales.csv`, releve(40, 30, 5, '11'));
  oui(...mesurer('finales', jour(0), jour(29))); oui('cout', id, '--categorie', 'humain', '--heures', '5', '--etiquette', 'realisation', '--note', 'x', '--poste', 'nadia');
  oui('passer', id, '--poste', 'camille'); oui('approuver', id);
  const f = lire(`${D}/mandat.json`); assert.equal(f.statut, 'fermé'); assert.deepEqual(f.bilan.reserves, []); assert.equal(f.bilan.simule, true);
  const signe = Object.keys(f.approbations.at(-1).pieces); for (const x of ['service.json', 'preuves/s-alerte.txt', 'donnees/finales.csv']) assert.ok(signe.includes(x), x);
});
