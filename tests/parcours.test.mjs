import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ecrire, lire, md, racine, z12 } from './outils.mjs';

const oui = (...a) => { const r = z12(...a); assert.ok(r.ok, `${a.join(' ')}\n${r.sortie}`); return r.sortie; };
const non = (motif, ...a) => { const r = z12(...a); assert.ok(!r.ok, `aurait dû être refusé : ${a.join(' ')}`); assert.match(r.sortie, motif); };
const mesures = (v, jours, demandes) => ({ conditions: { jours, demandes }, mesures: Object.fromEntries(['delai', 'oublis', 'erreurs', 'temps_humain', 'cout'].map((k) => [k, { valeur: v, unite: 'u', origine: 'mesuré' }])) });
const cas = (id, categorie, texte = id) => ({ id, categorie, description: id, bloquant: true, pas: [{ entree: { texte }, attendu: { recu: texte } }] });
const SEPT = ['normale', 'doublon', 'donnee_manquante', 'panne', 'reprise', 'hors_perimetre', 'malveillante'];
const reserves = () => Array.from({ length: 10 }, (_, i) => cas(`V${i}`, SEPT[i % 7]));
const FICHE = {
  objet: 'Essai', donnees: 'fictives', conservation: '30 jours', inclus: ['a'], exclus: ['b'], actions_permises: ['brouillon'], destinataires: ['Zaki'],
  environnements: ['test'], arret_immediat: ['fuite'], outils_permis: [], budget_depenses: 100, taux_horaire: 50, prix: 1000, prix_fictif: true, seuil_taux_marge: 40,
  date_fin: '2099-01-01', couts_prevus: { heures: 8, outils: 20, modeles: 10, infrastructure: 10, autres: 0 }, cibles: { delai: 50, oublis: 50, erreurs: 0, temps_humain: 30, cout: 'baisse' },
};
const BON = "import fs from 'node:fs'; const e = JSON.parse(fs.readFileSync(0)); console.log(JSON.stringify({ recu: e.texte }));";
const MAUVAIS = "import fs from 'node:fs'; const e = JSON.parse(fs.readFileSync(0)); console.log(JSON.stringify({ recu: e.texte === 'V3' ? 'perdu' : e.texte }));";

function jusquaRealisation(id) {
  const d = `mandats/${id}`;
  oui('nouveau', id, '--titre', 'Essai', '--type', 'automatisation', '--mode', 'fictif');
  non(/01-cadrage\.md : absent/, 'passer', id, '--poste', 'camille');
  ecrire(`${d}/01-cadrage.md`, md('Besoin', 'Périmètre', 'Exclusions'));
  oui('passer', id, '--poste', 'camille');
  non(/attend approbation/, 'passer', id, '--poste', 'camille');
  oui('approuver', id);
  ecrire(`${d}/02-diagnostic.md`, md('Processus actuel', 'Points de perte', 'Méthode de mesure'));
  ecrire(`${d}/mesures-depart.json`, mesures(10, 20, 12));
  non(/12 demandes, il en faut 30/, 'passer', id, '--poste', 'camille');
  ecrire(`${d}/mesures-depart.json`, mesures(10, 20, 40));
  oui('passer', id, '--poste', 'camille'); oui('approuver', id);
  ecrire(`${d}/03-estimation.md`, md('Estimation', 'Risques', "Interface d'essai"));
  ecrire(`${d}/03-avis-infrastructure.md`, md('Hébergement', 'Sécurité', 'Récupération'));
  ecrire(`${d}/03-couts.md`, md('Hypothèses', 'Prix plancher'));
  ecrire(`coffre/${id}/reserves.json`, reserves().slice(0, 5));
  ecrire(`${d}/fiche.json`, { ...FICHE, prix: 500, budget_depenses: null });
  non(/budget_depenses[\s\S]*cas réservés : 5/, 'passer', id, '--poste', 'camille');
  ecrire(`coffre/${id}/reserves.json`, reserves());
  ecrire(`${d}/fiche.json`, { ...FICHE, prix: 500 });
  non(/sous le seuil de 40 %/, 'passer', id, '--poste', 'camille');
  ecrire(`${d}/fiche.json`, FICHE);
  oui('passer', id, '--poste', 'camille'); oui('approuver', id);
  return d;
}
function realiser(id, code) {
  const d = `mandats/${id}`;
  ecrire(`${d}/solution/traiter.mjs`, code);
  ecrire(`${d}/solution/essai.json`, { commande: ['node', 'traiter.mjs'] });
  ecrire(`${d}/04-guide.md`, md("Guide d'utilisation", 'Entretien'));
  if (!fs.existsSync(path.join(racine, d, 'cas-reglage.json'))) ecrire(`${d}/cas-reglage.json`, [cas('R1', 'normale'), cas('R2', 'doublon'), cas('R3', 'panne')]);
}

test('parcours complet, avec un défaut, un retour et un bilan', () => {
  const id = 'complet', d = jusquaRealisation(id);
  realiser(id, MAUVAIS);
  non(/aucun essai exécuté/, 'passer', id, '--poste', 'camille');
  oui('essai', id, '--lot', 'reglage', '--poste', 'nadia'); oui('passer', id, '--poste', 'camille');

  non(/Seul Otto/, 'essai', id, '--lot', 'reserves', '--poste', 'nadia');
  non(/9 cas réussis sur 10/, 'essai', id, '--lot', 'reserves', '--poste', 'otto');
  non(/ouvrir un défaut/, 'retour', id, '--vers', 'realisation', '--motif', 'x', '--poste', 'camille');
  ecrire(`${d}/defauts/a.json`, { titre: 'Texte perdu', gravite: 'bloquant', reproduction: 'V3' });
  non(/« obtenu » manque/, 'defaut', id, '--fichier', 'defauts/a.json', '--poste', 'otto');
  ecrire(`${d}/defauts/a.json`, { titre: 'Texte perdu', gravite: 'bloquant', reproduction: 'V3', obtenu: 'perdu', correction_attendue: 'rendre le texte', test_reception: 'V3 réussit' });
  oui('defaut', id, '--fichier', 'defauts/a.json', '--poste', 'otto');
  assert.match(oui('retour', id, '--vers', 'realisation', '--motif', 'défaut D1', '--poste', 'camille'), /Cas passés en réglage : V3/);
  assert.equal(lire(`${d}/cas-reglage.json`).length, 4);
  assert.equal(lire(`coffre/${id}/reserves.json`).length, 9);

  realiser(id, BON);
  oui('essai', id, '--lot', 'reglage', '--poste', 'nadia'); oui('passer', id, '--poste', 'camille');
  ecrire(`coffre/${id}/reserves.json`, [...lire(`coffre/${id}/reserves.json`), cas('V11', 'panne')]);
  oui('essai', id, '--lot', 'reserves', '--poste', 'otto');
  ecrire(`${d}/05-verdict.md`, md('Verdict', 'Preuves', 'Limites'));
  non(/défaut bloquant ouvert : D1/, 'passer', id, '--poste', 'camille');
  non(/Seul Otto/, 'fermer-defaut', id, '--defaut', 'D1', '--preuve', 'ok', '--poste', 'nadia');
  oui('fermer-defaut', id, '--defaut', 'D1', '--preuve', 'V3 réussit', '--poste', 'otto');
  oui('passer', id, '--poste', 'camille');

  ecrire(`${d}/06-mise-en-service.md`, md('Déploiement', 'Alertes', 'Retour arrière'));
  const p = { reussi: true, environnement: 'essai', date: '2027-01-01', preuve: 'constaté' };
  const service = { parcours_complet: p, permissions: p, alerte: p, retour_arriere: p, restauration: p };
  ecrire(`${d}/service.json`, service);
  non(/non chronométré/, 'passer', id, '--poste', 'camille');
  ecrire(`${d}/service.json`, { ...service, retour_arriere: { ...p, duree_s: 3 } });
  ecrire(`${d}/solution/traiter.mjs`, BON + ' ');
  non(/la solution a changé/, 'passer', id, '--poste', 'camille');
  ecrire(`${d}/solution/traiter.mjs`, BON);
  oui('passer', id, '--poste', 'camille');

  ecrire(`${d}/07-bilan.md`, md('Gain', 'Marge', 'Suites à donner'));
  ecrire(`${d}/mesures-finales.json`, mesures(4, 30, 60));
  non(/aucune heure humaine/, 'passer', id, '--poste', 'camille');
  oui('cout', id, '--categorie', 'humain', '--heures', '6', '--etiquette', 'realisation', '--note', 'x', '--poste', 'nadia');
  oui('cout', id, '--categorie', 'humain', '--heures', '2', '--etiquette', 'reprise', '--note', 'x', '--poste', 'nadia');
  oui('cout', id, '--categorie', 'outils', '--montant', '30', '--note', 'x', '--poste', 'nadia');
  oui('passer', id, '--poste', 'camille'); oui('approuver', id);
  const b = lire(`${d}/mandat.json`).bilan;
  assert.equal(b.total, 430); assert.equal(b.marge, 570); assert.equal(b.taux, 57); assert.equal(b.simule, true);
  assert.equal(b.partReprises, 25); assert.equal(b.reussi, false);
});

test('une fiche modifiée après son approbation bloque le passage', () => {
  const d = jusquaRealisation('modifiee');
  realiser('modifiee', BON); oui('essai', 'modifiee', '--lot', 'reglage', '--poste', 'nadia');
  ecrire(`${d}/fiche.json`, { ...FICHE, budget_depenses: 99999 });
  non(/fiche\.json a changé depuis l'approbation/, 'passer', 'modifiee', '--poste', 'camille');
});

test('une pièce modifiée entre la demande et la signature annule l\'approbation', () => {
  oui('nouveau', 'signature', '--titre', 'x', '--type', 'automatisation', '--mode', 'fictif');
  ecrire('mandats/signature/01-cadrage.md', md('Besoin', 'Périmètre', 'Exclusions'));
  oui('passer', 'signature', '--poste', 'camille');
  ecrire('mandats/signature/01-cadrage.md', md('Besoin', 'Périmètre', 'Exclusions', 'Ajout discret'));
  non(/a changé depuis la demande/, 'approuver', 'signature');
});

test('budget dépassé, arrêt et reprise', () => {
  jusquaRealisation('budget');
  assert.match(oui('cout', 'budget', '--categorie', 'outils', '--montant', '150', '--note', 'x', '--poste', 'nadia'), /BLOQUÉ/);
  non(/bloqué/, 'passer', 'budget', '--poste', 'camille');
  oui('reprendre', 'budget');
  oui('arreter', 'budget', '--motif', 'fuite', '--poste', 'hugo');
  non(/fuite/, 'passer', 'budget', '--poste', 'camille');
});

test('un mandat réel exige le contrôle initial', () => {
  oui('nouveau', 'reel', '--titre', 'x', '--type', 'formation', '--mode', 'reel');
  ecrire('mandats/reel/01-cadrage.md', md('Besoin', 'Périmètre', 'Exclusions'));
  oui('passer', 'reel', '--poste', 'camille'); oui('approuver', 'reel');
  ecrire('mandats/reel/02-estimation.md', md('Estimation', 'Risques'));
  ecrire('mandats/reel/02-couts.md', md('Hypothèses', 'Prix plancher'));
  ecrire('coffre/reel/criteres.json', Array.from({ length: 5 }, (_, i) => ({ id: `C${i}`, critere: 'x', bloquant: true })));
  ecrire('mandats/reel/fiche.json', FICHE);
  non(/controle-initial\.json : absent/, 'passer', 'reel', '--poste', 'camille');
  const jour = new Date().toLocaleDateString('en-CA'), points = ['serveurs', 'sauvegardes', 'acces', 'points_entree'];
  const constat = (date) => Object.fromEntries(points.map((k) => [k, { reussi: true, date, preuve: 'constaté', fichier: `preuves/${k}.txt` }]));
  ecrire('mandats/reel/controle-initial.json', constat(jour));
  non(/« serveurs » sans fichier de preuve/, 'passer', 'reel', '--poste', 'camille');
  for (const k of points) ecrire(`mandats/reel/preuves/${k}.txt`, `sortie de la commande de contrôle : ${k}`);
  ecrire('mandats/reel/controle-initial.json', constat('2020-01-01'));
  non(/plus de 30 jours/, 'passer', 'reel', '--poste', 'camille');
  ecrire('mandats/reel/controle-initial.json', constat(jour));
  oui('passer', 'reel', '--poste', 'camille');
});

test('une panne est transmise et l\'état est partagé entre les pas d\'un cas', async () => {
  const { executer } = await import('../moteur/essais.mjs');
  const code = "import fs from 'node:fs'; const f = process.env.Z12_ETAT + '/n'; const n = fs.existsSync(f) ? +fs.readFileSync(f) + 1 : 1; fs.writeFileSync(f, String(n)); console.log(JSON.stringify({ n, panne: process.env.Z12_PANNE }));";
  ecrire('mandats/etat/solution/t.mjs', code); ecrire('mandats/etat/solution/essai.json', { commande: ['node', 't.mjs'] });
  const c = (id) => ({ id, categorie: 'reprise', pas: [{ entree: {}, panne: ['crm'], attendu: { n: 1, panne: 'crm' } }, { entree: {}, attendu: { n: 2, panne: '' } }] });
  ecrire('mandats/etat/cas-reglage.json', [c('a'), c('b')]);
  assert.equal(executer('etat', 'reglage').reussis, 2);
});
