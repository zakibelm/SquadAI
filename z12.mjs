#!/usr/bin/env node
// Ligne de commande du moteur de contrôle. Aucune dépendance à installer.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { MANDATS, POSTES, RACINE, Refus, empreinteDossier, lireJson, listerFichiers, refuser } from './moteur/commun.mjs';
import * as M from './moteur/mandat.mjs';
import { mesurer } from './moteur/finance.mjs';
import { executer } from './moteur/essais.mjs';
import { installer, verifier } from './moteur/skills.mjs';

const AIDE = `Équipe Z12. Usage : node z12.mjs <commande>

Suivre
  liste                                     mandats en cours
  etat <id>                                 étape, problèmes restants, défauts, coûts
  mission <id>                              consigne à donner aux postes de l'étape
  fichiers <id>                             fichiers du mandat, sans le coffre
  bilan <id>                                marge et gains, calculés
  mesurer <id> --fichier donnees/x.csv --debut AAAA-MM-JJ --fin AAAA-MM-JJ --taux 60 [--montant coût des outils] [--feries AAAA-MM-JJ,...]
Avancer
  nouveau <id> --titre "..." --type automatisation|application|formation|brief-ia --mode fictif|reel
  passer <id> --poste camille               contrôle les preuves, puis avance
  essai <id> --lot reglage|reserves --poste P
  empreinte <id>                            version actuelle de solution/
  defaut <id> --fichier defauts/x.json --poste otto
  fermer-defaut <id> --defaut D1 --preuve "..." --poste otto
  retour <id> --vers etape --motif "..." --poste P
  cout <id> --categorie humain --heures 2 --etiquette realisation|controle|reprise|support --note "..." --poste P
  cout <id> --categorie outils|modeles|infrastructure|autres --montant 10 --note "..." --poste P
  arreter <id> --motif "..." --poste P      arrêt immédiat, permis à tous
Décisions de Zaki
  approuver <id> | refuser <id> --motif "..." | reprendre <id>
Skills
  skills installer <dossier ou zip> | skills verifier`;

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(['titre', 'type', 'mode', 'poste', 'lot', 'fichier', 'defaut', 'preuve', 'vers', 'motif', 'categorie', 'heures', 'montant', 'etiquette', 'note', 'par', 'debut', 'fin', 'taux', 'feries'].map((k) => [k, { type: 'string' }])),
});
const [commande, id, suite] = positionals;
const poste = () => (POSTES.includes(o.poste) ? o.poste : refuser(`--poste requis : ${POSTES.join(', ')}`));
const nombreOpt = (v) => (v === undefined ? undefined : Number(String(v).replace(',', '.')));

function etat(id) {
  const m = M.charger(id), e = M.etape(m), lignes = [`${m.titre} [${m.id}] · ${M.parcours(m).titre} · mode ${m.mode} · ${m.statut}${m.motif ? ` : ${m.motif}` : ''}`];
  lignes.push('Parcours : ' + M.parcours(m).etapes.map((x, i) => `${i < m.etape || m.statut === 'fermé' ? '✓' : i === m.etape ? '▶' : '○'} ${x.titre} (${x.poste})`).join('  '));
  if (m.statut === 'en cours') {
    const pb = M.problemes(m);
    lignes.push(pb.length ? `Manque pour passer :\n- ${pb.join('\n- ')}` : `Prêt : node z12.mjs passer ${id} --poste camille`);
  }
  if (m.statut === 'attend approbation') lignes.push(`Décision de Zaki : ${M.resumeApprobation(id)}`);
  for (const d of m.defauts.filter((x) => x.ouvert)) lignes.push(`Défaut ${d.id} (${d.gravite}) : ${d.titre}. Attendu : ${d.correction_attendue}`);
  lignes.push(`Retours : ${m.retours} · Saisies de coût : ${m.couts.length}`);
  return lignes.join('\n');
}

function mission(id) {
  const m = M.charger(id), e = M.etape(m), base = `mandats/${id}`;
  const parPoste = {};
  const ajoute = (p, t) => (parPoste[p] ??= []).push(t);
  for (const l of e.livrables) ajoute(l.poste, `écrire ${base}/${l.fichier}, avec les titres : ${l.sections.join(', ')}`);
  const C = new Set(e.controles);
  if (C.has('mesures_depart')) ajoute('clara', `écrire ${base}/mesures-depart.json (20 jours ouvrables et 30 demandes au moins)`);
  if (C.has('mesures_finales')) ajoute('clara', `écrire ${base}/mesures-finales.json (30 jours)`);
  if (C.has('fiche_complete')) ajoute('ines', `compléter ${base}/fiche.json`);
  if (C.has('reserves_pretes')) ajoute('otto', `écrire coffre/${id}/reserves.json après l'interface d'essai du réalisateur et avant la réalisation : 10 cas au moins, les six catégories`);
  if (C.has('criteres_prets')) ajoute('otto', `écrire coffre/${id}/criteres.json avant la réalisation : 5 critères au moins`);
  if (C.has('solution_presente')) ajoute(e.poste, `produire la solution dans ${base}/solution/`);
  if (C.has('reglage_reussi')) ajoute(e.poste, `écrire ${base}/cas-reglage.json (3 cas au moins), puis : node z12.mjs essai ${id} --lot reglage --poste ${e.poste}`);
  if (e.id === 'controle' && C.has('reserves_reussies')) ajoute('otto', `node z12.mjs essai ${id} --lot reserves --poste otto`);
  if (C.has('jugement_reussi')) ajoute('otto', `écrire ${base}/jugement.json : { solution: empreinte, resultats: [{ id, reussi, preuve }] }`);
  if (C.has('preuves_service')) ajoute('hugo', `écrire ${base}/service.json avec les cinq preuves`);
  if (C.has('couts_saisis')) ajoute('ines', 'vérifier que chaque coût est saisi une seule fois');
  const ouverts = m.defauts.filter((d) => d.ouvert);
  return [
    `Mandat « ${m.titre} » [${id}], mode ${m.mode}. Étape ${m.etape + 1} sur ${M.parcours(m).etapes.length} : ${e.titre}.`,
    `Critère d'acceptation : ${e.accepte}.`,
    `Pièces déjà au dossier : ${m.approbations.flatMap((a) => Object.keys(a.pieces)).map((f) => `${base}/${f}`).join(', ') || 'aucune'}.`,
    ...Object.entries(parPoste).map(([p, t]) => `\n${p} :\n- ${t.join('\n- ')}`),
    ...(ouverts.length ? [`\nDéfauts ouverts :\n${ouverts.map((d) => `- ${d.id} ${d.titre}\n  Reproduire : ${d.reproduction}\n  Obtenu : ${d.obtenu}\n  Corriger : ${d.correction_attendue}\n  Test de réception : ${d.test_reception}`).join('\n')}`] : []),
    e.approbation ? '\nZaki approuve cette étape.' : '\nAucune approbation de Zaki à cette étape.',
  ].join('\n');
}

function essai(id) {
  const m = M.charger(id), p = poste();
  if (M.parcours(m).essais !== 'auto') refuser('Ce type de mandat se contrôle par critères, sans essai automatique.');
  if (!['reglage', 'reserves'].includes(o.lot)) refuser('--lot requis : reglage ou reserves');
  if (o.lot === 'reserves' && p !== 'otto') refuser('Seul Otto joue les cas réservés.');
  const r = executer(id, o.lot);
  const rates = r.resultats.filter((x) => !x.reussi);
  const s = `${r.lot} : ${r.reussis} cas réussis sur ${r.total}.` + rates.map((x) => `\n- ${x.id} (${x.categorie}), pas ${x.pas} : ${x.ecarts.join(' ; ')}`).join('');
  if (rates.length) process.exitCode = 1;
  return s;
}

function fichierMandat() {
  M.charger(id);
  const f = path.resolve(MANDATS, id, o.fichier ?? refuser('--fichier requis'));
  if (!f.startsWith(path.join(MANDATS, id) + path.sep) || !fs.existsSync(f)) refuser('Le fichier doit exister dans le dossier du mandat.');
  return f;
}

const COMMANDES = {
  mesurer: () => {
    const taux = nombreOpt(o.taux);
    if (!o.debut || !o.fin || !(taux >= 0)) refuser('--debut, --fin et --taux requis.');
    return JSON.stringify(mesurer(fs.readFileSync(fichierMandat(), 'utf8'), { debut: o.debut, fin: o.fin, taux, cout_outils: nombreOpt(o.montant) ?? 0, feries: o.feries?.split(',') ?? [] }), null, 2);
  },
  liste: () => M.lister().map((m) => `${m.id} · ${m.statut} · ${M.etape(m).titre} · ${M.etape(m).poste} · ${m.mode}`).join('\n') || 'Aucun mandat.',
  etat: () => etat(id),
  mission: () => mission(id),
  fichiers: () => { M.charger(id); return listerFichiers(path.join(MANDATS, id)).map((f) => `mandats/${id}/${f}`).join('\n'); },
  nouveau: () => { const m = M.creer({ id, titre: o.titre, type: o.type, mode: o.mode }); return `Mandat créé.\n\n${mission(m.id)}`; },
  passer: () => M.passer(id, poste()),
  essai: () => essai(id),
  empreinte: () => { M.charger(id); return empreinteDossier(path.join(MANDATS, id, 'solution')); },
  defaut: () => {
    return M.signaler(id, poste(), lireJson(fichierMandat()));
  },
  'fermer-defaut': () => M.fermerDefaut(id, poste(), o.defaut, o.preuve),
  retour: () => M.retourner(id, poste(), o.vers, o.motif),
  cout: () => M.ajouterCout(id, poste(), { categorie: o.categorie, heures: nombreOpt(o.heures), montant: nombreOpt(o.montant), etiquette: o.etiquette, note: o.note }),
  arreter: () => M.arreter(id, poste(), o.motif),
  approuver: () => M.approuver(id, o.par),
  refuser: () => M.refuserEtape(id, o.motif),
  reprendre: () => M.reprendre(id),
  bilan: () => JSON.stringify(M.bilan(M.charger(id)), null, 2),
  skills: () => {
    if (id === 'installer') { const r = installer(suite); return `${r.installes.length} skills installés dans ${path.relative(RACINE, path.join(RACINE, '.claude', 'skills'))}.${r.ecartes.length ? `\nÉcartés :\n- ${r.ecartes.join('\n- ')}` : ''}`; }
    if (id === 'verifier') { const v = verifier(); return ['conforme', 'modifié', 'absent'].map((s) => { const l = v.filter((x) => x.etat === s); return `${s} : ${l.length}${s !== 'conforme' && l.length ? ` (${l.map((x) => x.nom).join(', ')})` : ''}`; }).join('\n'); }
    return refuser('Usage : skills installer <dossier ou zip> | skills verifier');
  },
};

try {
  console.log(Object.hasOwn(COMMANDES, commande ?? '') ? COMMANDES[commande]() : AIDE);
  if (commande && !Object.hasOwn(COMMANDES, commande) && commande !== 'aide') process.exitCode = 1;
} catch (e) {
  if (!(e instanceof Refus)) throw e;
  console.error(e.message); process.exitCode = 1;
}
