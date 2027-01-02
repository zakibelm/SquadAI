// Registre des mandats et contrôle des passages. Seul ce module écrit mandat.json.
import fs from 'node:fs';
import path from 'node:path';
import { COFFRE, MANDATS, SOURCE, ecrireJson, empreinteDossier, empreinteFichier, lireJson, listerFichiers, nombre, refuser, sha, texte, verrouiller } from './commun.mjs';
import { CATEGORIES, ETIQUETTES, MESURES, comparer, coutsReels, depenses, marge, margePrevue, mesurer } from './finance.mjs';
import { basculerEchecs, executer, problemesCouverture, problemesEssai } from './essais.mjs';

export const PARCOURS = lireJson(path.join(SOURCE, 'config', 'parcours.json'));
const MAX_RETOURS = 3;
// En mode réel, 10 réussites sur 10 laisseraient encore passer trop de défauts.
const minReserves = (m) => (m.mode === 'reel' ? 30 : 10);
const aujourdhui = () => new Date().toLocaleDateString('en-CA');

export const dossier = (id) => path.join(MANDATS, id);
const registre = (id) => path.join(dossier(id), 'mandat.json');

export function charger(id) {
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(id ?? '')) refuser('Identifiant de mandat invalide : minuscules, chiffres et tirets.');
  if (!fs.existsSync(registre(id))) refuser(`Mandat inconnu : ${id}`);
  const sceau = journal(id).findLast((x) => x.registre)?.registre;
  if (sceau !== empreinteFichier(registre(id))) refuser(`Registre de ${id} modifié hors du moteur, ou créé par une ancienne version. Compare mandat.json au journal, puis Zaki tape : node z12.mjs sceller ${id}`);
  return lireJson(registre(id));
}

const fichierJournal = (id) => path.join(dossier(id), 'journal.jsonl');
export const journal = (id) => !fs.existsSync(fichierJournal(id)) ? [] : fs.readFileSync(fichierJournal(id), 'utf8').split('\n').filter(Boolean)
  .map((l) => { try { return JSON.parse(l); } catch { return refuser(`Journal de ${id} illisible.`); } });

// Chaque ligne du journal porte l'empreinte du registre : une modification à la main se voit.
function noter(id, evenement) {
  fs.appendFileSync(fichierJournal(id), JSON.stringify({ date: new Date().toISOString(), ...evenement, registre: empreinteFichier(registre(id)) }) + '\n');
}

function sauver(m, evenement) { ecrireJson(registre(m.id), m); noter(m.id, evenement); }

export function sceller(id) {
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(id ?? '') || !fs.existsSync(registre(id))) refuser(`Mandat inconnu : ${id}`);
  lireJson(registre(id)); noter(id, { action: 'registre scellé par Zaki' });
  return `Registre de ${id} scellé dans son état actuel.`;
}

const identifiants = () => !fs.existsSync(MANDATS) ? [] : fs.readdirSync(MANDATS).filter((d) => fs.existsSync(registre(d)));
// Un registre douteux n'ouvre aucun droit et n'empêche pas de lire les autres.
const essayer = (id) => { try { return { m: charger(id) }; } catch (e) { return { id, erreur: e.message }; } };
export const lister = () => identifiants().map(essayer).flatMap((x) => x.m ?? []);
export const douteux = () => identifiants().map(essayer).filter((x) => x.erreur);
export const parcours = (m) => PARCOURS[m.type];
export const etape = (m) => parcours(m).etapes[m.etape];
const indexEtape = (m, idEtape) => { const i = parcours(m).etapes.findIndex((e) => e.id === idEtape); return i < 0 ? refuser(`Étape inconnue : ${idEtape}`) : i; };

export function creer({ id, titre, type, mode }) {
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(id ?? '')) refuser('Identifiant invalide : minuscules, chiffres et tirets, par exemple suivi-demandes.');
  if (!texte(titre)) refuser('Un titre est requis (--titre).');
  if (!Object.hasOwn(PARCOURS, type)) refuser(`Type inconnu. Choix : ${Object.keys(PARCOURS).join(', ')}`);
  if (!['fictif', 'reel'].includes(mode)) refuser('Mode requis : --mode fictif ou --mode reel.');
  if (fs.existsSync(registre(id))) refuser(`Le mandat ${id} existe déjà.`);
  for (const d of ['solution', 'essais', 'defauts']) fs.mkdirSync(path.join(dossier(id), d), { recursive: true });
  fs.mkdirSync(path.join(COFFRE, id), { recursive: true });
  ecrireJson(path.join(dossier(id), 'fiche.json'), ficheVide(mode));
  const m = { id, titre, type, mode, cree: new Date().toISOString(), etape: 0, statut: 'en cours', motif: null, approbations: [], defauts: [], couts: [], retours: 0 };
  sauver(m, { action: 'création', mode });
  return m;
}

// Joue un lot et garde la trace de chaque essai. Le journal est lisible par tous : pour les cas réservés, des nombres seulement.
export function essayerSolution(id, lot, poste) {
  const r = executer(id, lot), rates = r.resultats.filter((x) => !x.reussi);
  verrouiller(id, () => noter(id, { action: 'essai', poste, lot, reussis: r.reussis, total: r.total, echecs: rates.map((x) => x.categorie), corriges: r.corriges.length, solution: r.solution, cas: r.cas }));
  return r;
}
const casCorriges = (id) => journal(id).filter((x) => x.action === 'essai').reduce((n, x) => n + (x.corriges ?? 0), 0);

// Écrit les mesures calculées à partir d'un relevé, avec de quoi refaire le calcul.
export function ecrireMesures(id, lot, fichier, parametres) {
  charger(id);
  const f = path.join(dossier(id), fichier), r = mesurer(fs.readFileSync(f, 'utf8'), parametres);
  for (const x of Object.values(r.mesures)) x.origine = 'mesuré';
  r.source = { fichier, empreinte: empreinteFichier(f), parametres };
  ecrireJson(path.join(dossier(id), `mesures-${lot}.json`), r);
  return r;
}

const ficheVide = (mode) => ({
  objet: null, inclus: [], exclus: [], donnees: null, conservation: null, environnements: mode === 'reel' ? ['test', 'production'] : ['test'],
  actions_permises: [], outils_permis: [], destinataires: [], date_fin: null, budget_depenses: null, taux_horaire: null, prix: null,
  prix_fictif: true, seuil_taux_marge: null, couts_prevus: { heures: null, outils: null, modeles: null, infrastructure: null, autres: null },
  cibles: { delai: 50, oublis: 80, erreurs: 0, temps_humain: 30, cout: 'baisse' },
  arret_immediat: [],
});
export const fiche = (m) => lireJson(path.join(dossier(m.id), 'fiche.json'));

// ---------- contrôles ----------
function problemesLivrable(m, l) {
  const f = path.join(dossier(m.id), l.fichier);
  if (!fs.existsSync(f)) return [`${l.fichier} : absent (attendu de ${l.poste})`];
  const t = fs.readFileSync(f, 'utf8').replace(/\r/g, '').replace(/’/g, "'");
  const vus = new Set();
  return l.sections.flatMap((s) => {
    const lignes = t.split('\n');
    const debut = lignes.findIndex((x) => /^#{1,6}\s/.test(x) && x.toLowerCase().includes(s.toLowerCase()));
    if (debut < 0) return [`${l.fichier} : section « ${s} » absente`];
    const niveau = lignes[debut].match(/^#+/)[0].length;
    const suite = lignes.slice(debut + 1);
    const fin = suite.findIndex((x) => /^#{1,6}\s/.test(x) && x.match(/^#+/)[0].length <= niveau);
    const corps = suite.slice(0, fin < 0 ? undefined : fin).join(' ').trim();
    if (corps.length < 20) return [`${l.fichier} : section « ${s} » vide ou trop courte`];
    if (/lorem ipsum|à compléter|\btodo\b|\bxxx+\b/i.test(corps)) return [`${l.fichier} : section « ${s} » contient un texte de remplissage`];
    if (vus.has(corps)) return [`${l.fichier} : section « ${s} » copie une autre section`];
    vus.add(corps);
    return [];
  });
}

// Une preuve réelle pointe vers un fichier : journal de commande, capture ou export.
function problemesPreuve(m, nom, k, p, vus) {
  if (!p || p.reussi !== true || !texte(p.preuve) || !texte(p.date)) return [`${nom} : preuve « ${k} » absente, en échec ou sans date`];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date) || Number.isNaN(Date.parse(p.date)) || p.date > aujourdhui()) return [`${nom} : « ${k} », date invalide ou future (AAAA-MM-JJ)`];
  if (m.mode !== 'reel') return [];
  const base = path.join(dossier(m.id), 'preuves'), f = path.resolve(dossier(m.id), String(p.fichier ?? ''));
  if (!texte(p.fichier) || !f.startsWith(base + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile() || fs.statSync(f).size < 20) return [`${nom} : « ${k} » sans fichier de preuve dans preuves/`];
  const h = empreinteFichier(f);
  if (vus.has(h)) return [`${nom} : « ${k} » réutilise le fichier d'une autre preuve`];
  vus.add(h);
  return [];
}

const joursOuvrables = (d) => d.conditions?.jours_ouvrables ?? d.conditions?.jours;

function problemesMesures(m, nom, jours, demandes) {
  const f = path.join(dossier(m.id), nom);
  if (!fs.existsSync(f)) return [`${nom} : absent (attendu de clara)`];
  const d = lireJson(f);
  const pb = Object.entries(MESURES).flatMap(([k, libelle]) => {
    const x = d.mesures?.[k];
    if (!x || !nombre(x.valeur) || x.valeur < 0) return [`${nom} : ${libelle} sans valeur chiffrée`];
    return [
      ...(texte(x.unite) ? [] : [`${nom} : ${libelle} sans unité`]),
      ...(['mesuré', 'fourni', 'estimé'].includes(x.origine) ? [] : [`${nom} : ${libelle}, origine requise (mesuré, fourni ou estimé)`]),
    ];
  });
  const duree = nom === 'mesures-depart.json' ? joursOuvrables(d) : d.conditions?.jours;
  if (!(duree >= jours)) pb.push(`${nom} : période de ${duree ?? '?'} jours, il en faut ${jours}`);
  if (m.mode === 'reel') {
    for (const [k, libelle] of Object.entries(MESURES)) if (d.mesures?.[k]?.origine === 'estimé') pb.push(`${nom} : ${libelle} est estimé, un mandat réel exige une mesure`);
    pb.push(...problemesSource(m, nom, d));
  }
  if (!(d.conditions?.demandes >= demandes)) pb.push(`${nom} : ${d.conditions?.demandes ?? '?'} demandes, il en faut ${demandes}`);
  return pb;
}

// Le moteur refait le calcul : un chiffre qui ne sort pas du relevé est refusé.
function problemesSource(m, nom, d) {
  const s = d.source, f = path.resolve(dossier(m.id), String(s?.fichier ?? ''));
  if (!texte(s?.fichier) || !f.startsWith(dossier(m.id) + path.sep) || !fs.existsSync(f)) return [`${nom} : relevé source absent, utilise la commande mesurer avec --lot`];
  if (empreinteFichier(f) !== s.empreinte) return [`${nom} : le relevé source a changé, refais la mesure`];
  const r = mesurer(fs.readFileSync(f, 'utf8'), s.parametres ?? {});
  const ecarts = Object.keys(MESURES).filter((k) => r.mesures[k].valeur !== d.mesures?.[k]?.valeur || r.mesures[k].unite !== d.mesures?.[k]?.unite);
  if (JSON.stringify(r.conditions) !== JSON.stringify(d.conditions)) ecarts.push('conditions');
  return [
    ...(ecarts.length ? [`${nom} : ne correspond pas au relevé (${ecarts.join(', ')})`] : []),
    ...(nom === 'mesures-finales.json' && s.parametres.taux !== fiche(m).taux_horaire ? [`${nom} : taux horaire différent de celui de la fiche`] : []),
  ];
}

const jugements = (m) => {
  const criteres = lireJson(path.join(COFFRE, m.id, 'criteres.json'));
  if (!Array.isArray(criteres) || criteres.some((c) => !texte(c.id) || !texte(c.critere) || typeof c.bloquant !== 'boolean') || new Set(criteres.map((c) => c.id)).size !== criteres.length)
    refuser('criteres.json : chaque critère a un id unique, un texte « critere » et « bloquant » (true ou false).');
  return criteres;
};

// Constaté par Hugo, pas déclaré dans la fiche : un fichier de preuve par point, de moins de 30 jours.
function problemesControleInitial(m) {
  const nom = 'controle-initial.json', f = path.join(dossier(m.id), nom);
  if (!fs.existsSync(f)) return [`${nom} : absent (attendu de hugo), mandat réel refusé`];
  const d = lireJson(f), vus = new Set(), limite = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA');
  return ['serveurs', 'sauvegardes', 'acces', 'points_entree'].flatMap((k) => {
    const pb = problemesPreuve(m, nom, k, d[k], vus);
    return pb.length || d[k].date >= limite ? pb : [`${nom} : « ${k} » constaté il y a plus de 30 jours`];
  });
}

const CONTROLES = {
  mesures_depart: (m) => problemesMesures(m, 'mesures-depart.json', 20, 30),
  mesures_finales: (m) => problemesMesures(m, 'mesures-finales.json', 30, 1),
  fiche_complete: (m) => {
    const f = fiche(m), pb = [];
    for (const k of ['objet', 'donnees', 'conservation']) if (!texte(f[k])) pb.push(`fiche : « ${k} » à fixer`);
    for (const k of ['inclus', 'exclus', 'actions_permises', 'destinataires', 'environnements', 'arret_immediat']) if (!Array.isArray(f[k]) || !f[k].length) pb.push(`fiche : « ${k} » à fixer`);
    for (const k of ['budget_depenses', 'taux_horaire', 'prix', 'seuil_taux_marge']) if (!nombre(f[k]) || f[k] < 0) pb.push(`fiche : « ${k} » à fixer`);
    for (const k of ['heures', 'outils', 'modeles', 'infrastructure', 'autres']) if (!nombre(f.couts_prevus?.[k]) || f.couts_prevus[k] < 0) pb.push(`fiche : coût prévu « ${k} » à fixer`);
    for (const k of Object.keys(MESURES)) if (f.cibles?.[k] !== 'baisse' && !nombre(f.cibles?.[k])) pb.push(`fiche : cible « ${k} » à fixer`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date_fin ?? '') || Number.isNaN(Date.parse(f.date_fin)) || f.date_fin < aujourdhui()) pb.push('fiche : « date_fin » à fixer, au format AAAA-MM-JJ et dans le futur');
    if (typeof f.prix_fictif !== 'boolean') pb.push('fiche : « prix_fictif » doit être true ou false');
    if (!Array.isArray(f.outils_permis) || f.outils_permis.some((o) => !texte(o.poste) || !texte(o.outil))) pb.push('fiche : « outils_permis » est une liste de { poste, outil }');
    if (m.mode === 'reel') {
      for (const k of ['taux_horaire', 'prix', 'seuil_taux_marge']) if (!(f[k] > 0)) pb.push(`fiche : « ${k} » doit être positif en mode réel`);
      if (!(f.couts_prevus?.heures > 0)) pb.push('fiche : heures prévues requises en mode réel');
      pb.push(...problemesControleInitial(m));
    }
    return pb;
  },
  marge_prevue: (m) => {
    const f = fiche(m);
    if (CONTROLES.fiche_complete(m).length) return [];
    const r = margePrevue(f), c = f.couts_prevus;
    const pb = [];
    if (r.taux === null) pb.push('marge : le prix doit être positif pour calculer un taux');
    else if (r.taux < f.seuil_taux_marge) pb.push(`marge : taux prévu de ${r.taux} %, sous le seuil de ${f.seuil_taux_marge} %`);
    const dep = c.outils + c.modeles + c.infrastructure + c.autres;
    if (dep > f.budget_depenses) pb.push(`budget : ${dep} $ de dépenses prévues pour un plafond de ${f.budget_depenses} $`);
    return pb;
  },
  reserves_pretes: (m) => problemesCouverture(m.id, minReserves(m)),
  criteres_prets: (m) => { const c = jugements(m); return [...(c.length < 5 ? [`critères réservés : ${c.length}, il en faut au moins 5`] : []), ...(c.some((x) => x.bloquant) ? [] : ['critères réservés : aucun critère bloquant'])]; },
  solution_presente: (m) => (listerFichiers(path.join(dossier(m.id), 'solution')).length ? [] : ['solution/ : vide']),
  reglage_reussi: (m) => problemesEssai(m.id, 'reglage', 3),
  reserves_reussies: (m) => [...problemesCouverture(m.id, minReserves(m)), ...problemesEssai(m.id, 'reserves', minReserves(m))],
  jugement_reussi: (m) => {
    const criteres = jugements(m), f = path.join(dossier(m.id), 'jugement.json');
    if (!fs.existsSync(f)) return ['jugement.json : absent (attendu de otto)'];
    const j = lireJson(f), pb = [];
    if (j.solution !== empreinteDossier(path.join(dossier(m.id), 'solution'))) pb.push('jugement.json : « solution » ne correspond pas à la version actuelle (voir la commande empreinte)');
    for (const c of criteres) {
      const r = j.resultats?.find((x) => x.id === c.id);
      if (!r || typeof r.reussi !== 'boolean' || !texte(r.preuve)) pb.push(`jugement.json : ${c.id} sans réponse oui ou non avec preuve`);
      else if (c.bloquant && !r.reussi) pb.push(`critère bloquant en échec : ${c.id}`);
    }
    return pb;
  },
  aucun_defaut_bloquant: (m) => m.defauts.filter((d) => d.ouvert && d.gravite === 'bloquant').map((d) => `défaut bloquant ouvert : ${d.id}, ${d.titre}`),
  preuves_service: (m) => {
    const d = lireJson(path.join(dossier(m.id), 'service.json'));
    const attendu = m.mode === 'reel' ? 'production' : 'essai', vus = new Set();
    return ['parcours_complet', 'permissions', 'alerte', 'retour_arriere', 'restauration'].flatMap((k) => {
      const p = d[k];
      const pb = problemesPreuve(m, 'service.json', k, p, vus);
      if (pb.length) return pb;
      if (p.environnement !== attendu) return [`service.json : « ${k} » doit être prouvé en environnement « ${attendu} »`];
      return k === 'retour_arriere' && !nombre(p.duree_s) ? ['service.json : retour arrière non chronométré (duree_s)'] : [];
    });
  },
  couts_saisis: (m) => [
    ...(m.couts.some((c) => c.categorie === 'humain') ? [] : ['coûts : aucune heure humaine saisie']),
  ],
};

// Une pièce approuvée qui change annule l'approbation.
function problemesApprobations(m) {
  return m.approbations.flatMap((a) => Object.entries(a.pieces).filter(([f, h]) => empreinteFichier(path.join(dossier(m.id), f)) !== h)
    .map(([f]) => `${f} a changé depuis l'approbation de l'étape ${a.etape} : il faut un retour à cette étape et une nouvelle approbation`));
}

const ficheApprouvee = (m) => m.approbations.some((a) => a.etape === 'fiche');

export function problemes(m) {
  const e = etape(m);
  const pb = [...e.livrables.flatMap((l) => problemesLivrable(m, l)), ...problemesApprobations(m)];
  for (const c of e.controles) {
    // Une pièce absente ou illisible est un motif de refus parmi d'autres, pas un arrêt du contrôle.
    try { pb.push(...CONTROLES[c](m)); } catch (err) { pb.push(err.message); }
  }
  if (ficheApprouvee(m) && fiche(m).date_fin < aujourdhui()) pb.push('la date de fin de la fiche est dépassée : nouvelle fiche à approuver');
  return [...new Set(pb)];
}

// Ce que Zaki signe comprend les relevés et les preuves, pas seulement leur résumé.
const contenu = (m, nom) => { try { return lireJson(path.join(dossier(m.id), nom)); } catch { return {}; } };
const releve = (m, lot) => [contenu(m, `mesures-${lot}.json`).source?.fichier].filter(texte);
const preuves = (m, nom) => Object.values(contenu(m, nom)).map((p) => p?.fichier).filter(texte);

function piecesEtape(m, e) {
  const noms = e.livrables.map((l) => l.fichier);
  if (e.id === 'fiche') { noms.push('fiche.json'); if (m.mode === 'reel') noms.push('controle-initial.json', ...preuves(m, 'controle-initial.json')); }
  for (const lot of ['depart', 'finales']) if (e.controles.includes(`mesures_${lot}`)) noms.push(`mesures-${lot}.json`, ...releve(m, lot));
  if (e.controles.includes('mesures_finales') && fs.existsSync(path.join(dossier(m.id), 'service.json'))) noms.push('service.json', ...preuves(m, 'service.json'));
  return Object.fromEntries(noms.map((f) => [f, empreinteFichier(path.join(dossier(m.id), f))]));
}

const exigerActif = (m) => { if (m.statut !== 'en cours') refuser(`Le mandat est « ${m.statut} »${m.motif ? ` : ${m.motif}` : ''}.`); };

// ---------- actions ----------
export function passer(id, poste) {
  const m = charger(id); exigerActif(m);
  const pb = problemes(m);
  if (pb.length) { sauver(m, { action: 'passage refusé', etape: etape(m).id, poste, problemes: pb }); refuser(`Passage refusé, étape ${etape(m).id} :\n- ${pb.join('\n- ')}`); }
  const e = etape(m);
  if (e.approbation) {
    m.statut = 'attend approbation'; m.pieces = piecesEtape(m, e);
    sauver(m, { action: 'approbation demandée', etape: e.id, poste });
    return `Étape ${e.id} complète. Elle attend l'approbation de Zaki : node z12.mjs approuver ${id}`;
  }
  return avancer(m, { action: 'passage accepté', poste });
}

function avancer(m, evenement) {
  const e = etape(m);
  const derniere = m.etape === parcours(m).etapes.length - 1;
  m.pieces = undefined;
  if (derniere) { m.statut = 'fermé'; m.bilan = bilan(m); } else { m.etape += 1; m.statut = 'en cours'; }
  sauver(m, { ...evenement, etape: e.id });
  return derniere ? `Mandat ${m.id} fermé.` : `Étape ${e.id} acceptée. Suivante : ${etape(m).id}, responsable ${etape(m).poste}.`;
}

export function approuver(id) {
  const par = 'Zaki', m = charger(id);
  if (m.statut !== 'attend approbation') refuser(`Rien à approuver : le mandat est « ${m.statut} ».`);
  const e = etape(m), pieces = piecesEtape(m, e);
  const pb = problemes(m);
  if (JSON.stringify(pieces) !== JSON.stringify(m.pieces) || pb.length) {
    m.statut = 'en cours'; m.pieces = undefined;
    sauver(m, { action: 'approbation annulée', etape: e.id, motif: 'les pièces ont changé ou ne passent plus les contrôles' });
    refuser(`Une pièce a changé depuis la demande d'approbation. Il faut refaire le passage.${pb.length ? `\n- ${pb.join('\n- ')}` : ''}`);
  }
  m.approbations.push({ etape: e.id, par, date: new Date().toISOString(), pieces });
  return avancer(m, { action: 'approuvé', par });
}

export function refuserEtape(id, motif) {
  const m = charger(id);
  if (m.statut !== 'attend approbation') refuser(`Rien à refuser : le mandat est « ${m.statut} ».`);
  if (!texte(motif)) refuser('Un motif est requis (--motif).');
  m.statut = 'en cours'; m.pieces = undefined;
  sauver(m, { action: 'refusé par Zaki', etape: etape(m).id, motif });
  return `Étape ${etape(m).id} à reprendre : ${motif}`;
}

export function signaler(id, poste, d) {
  const m = charger(id);
  if (poste !== 'otto') refuser('Seul Otto ouvre un défaut.');
  for (const k of ['titre', 'reproduction', 'obtenu', 'correction_attendue', 'test_reception']) if (!texte(d[k])) refuser(`Défaut refusé : « ${k} » manque.`);
  if (!['bloquant', 'mineur'].includes(d.gravite)) refuser('Défaut refusé : « gravite » doit être bloquant ou mineur.');
  const def = { id: `D${m.defauts.length + 1}`, ouvert: true, date: new Date().toISOString(), titre: d.titre, gravite: d.gravite, reproduction: d.reproduction, obtenu: d.obtenu, correction_attendue: d.correction_attendue, test_reception: d.test_reception };
  m.defauts.push(def); sauver(m, { action: 'défaut ouvert', poste, defaut: def.id });
  return `Défaut ${def.id} ouvert.`;
}

export function fermerDefaut(id, poste, idDefaut, preuve) {
  const m = charger(id);
  if (poste !== 'otto') refuser('Seul Otto ferme un défaut, après son test de réception.');
  const d = m.defauts.find((x) => x.id === idDefaut && x.ouvert) ?? refuser(`Défaut ouvert introuvable : ${idDefaut}`);
  if (!texte(preuve)) refuser('Une preuve est requise (--preuve).');
  d.ouvert = false; d.preuve = preuve; sauver(m, { action: 'défaut fermé', poste, defaut: d.id, preuve });
  return `Défaut ${d.id} fermé.`;
}

export function retourner(id, poste, vers, motif) {
  const m = charger(id); exigerActif(m);
  const i = indexEtape(m, vers), depuis = etape(m);
  if (!['camille', depuis.poste].includes(poste)) refuser(`Seuls Camille et ${depuis.poste} peuvent renvoyer cette étape.`);
  if (i >= m.etape) refuser('Un retour vise une étape précédente.');
  if (!texte(motif)) refuser('Un motif est requis (--motif).');
  if (depuis.id === 'controle' && vers === 'realisation' && !m.defauts.some((d) => d.ouvert)) refuser('Retour refusé : Otto doit d\'abord ouvrir un défaut reproductible.');
  const bascules = depuis.id === 'controle' ? basculerEchecs(id) : [];
  m.etape = i; m.retours += 1;
  m.approbations = m.approbations.filter((a) => indexEtape(m, a.etape) < i);
  if (m.retours % MAX_RETOURS === 0) { m.statut = 'bloqué'; m.motif = `${m.retours} retours : Zaki décide de la suite`; }
  sauver(m, { action: 'retour', poste, de: depuis.id, vers, motif, bascules });
  return `Retour à ${vers}, responsable ${etape(m).poste}.${bascules.length ? ` Cas passés en réglage : ${bascules.join(', ')}. Otto doit les remplacer.` : ''}${m.statut === 'bloqué' ? ` Mandat bloqué : ${m.motif}.` : ''}`;
}

export function ajouterCout(id, poste, c) {
  const m = charger(id);
  if (m.statut === 'fermé') refuser('Le mandat est fermé.');
  if (!CATEGORIES.includes(c.categorie)) refuser(`Catégorie requise : ${CATEGORIES.join(', ')}`);
  if (!texte(c.note)) refuser('Une note est requise (--note).');
  const cout = { date: new Date().toISOString(), poste, categorie: c.categorie, note: c.note };
  if (c.categorie === 'humain') {
    if (!(c.heures > 0)) refuser('Heures requises (--heures).');
    if (!ETIQUETTES.includes(c.etiquette)) refuser(`Une seule étiquette par heure : ${ETIQUETTES.join(', ')}`);
    Object.assign(cout, { heures: c.heures, etiquette: c.etiquette });
  } else {
    if (!(c.montant > 0)) refuser('Montant requis (--montant).');
    cout.montant = c.montant;
  }
  m.couts.push(cout);
  const total = depenses(m.couts);
  const plafond = ficheApprouvee(m) ? fiche(m).budget_depenses : null;
  if (plafond !== null && total > plafond) { m.statut = 'bloqué'; m.pieces = undefined; m.motif = `dépenses de ${total} $ pour un plafond de ${plafond} $`; }
  sauver(m, { action: 'coût', ...cout });
  return m.statut === 'bloqué' ? `Coût noté. MANDAT BLOQUÉ : ${m.motif}. Zaki décide.` : `Coût noté. Dépenses : ${total} $${plafond === null ? '' : ` sur ${plafond} $`}.`;
}

export function arreter(id, poste, motif) {
  const m = charger(id);
  if (m.statut === 'fermé') refuser('Le mandat est déjà fermé.');
  if (!texte(motif)) refuser('Un motif est requis (--motif).');
  m.statut = 'bloqué'; m.motif = motif; m.pieces = undefined;
  sauver(m, { action: 'arrêt', poste, motif });
  return `Mandat arrêté : ${motif}. Seul Zaki peut le reprendre.`;
}

export function reprendre(id) {
  const m = charger(id);
  if (m.statut !== 'bloqué') refuser(`Le mandat est « ${m.statut} », rien à reprendre.`);
  const ancien = m.motif; m.statut = 'en cours'; m.motif = null;
  sauver(m, { action: 'reprise autorisée par Zaki', motif: ancien });
  return `Mandat repris à l'étape ${etape(m).id}.`;
}

export function bilan(m) {
  const f = fiche(m), pb = [];
  if (!nombre(f.taux_horaire) || !nombre(f.prix)) refuser('La fiche ne contient pas encore de taux horaire et de prix.');
  const reel = coutsReels(m.couts, f.taux_horaire);
  const r = { simule: m.mode === 'fictif' || f.prix_fictif, provisoire: m.statut !== 'fermé', ...reel, ...marge(f.prix, reel.total), prevu: margePrevue(f) };
  const a = path.join(dossier(m.id), 'mesures-depart.json'), b = path.join(dossier(m.id), 'mesures-finales.json');
  if (fs.existsSync(a) && fs.existsSync(b)) {
    const d = lireJson(a), fin = lireJson(b);
    r.gains = comparer(d, fin, f.cibles);
    const variation = Math.round((((fin.conditions.demandes / joursOuvrables(fin)) / (d.conditions.demandes / joursOuvrables(d))) - 1) * 100);
    if (Math.abs(variation) > 25) pb.push(`volume par jour ouvrable modifié de ${variation} % : comparer par type de demande`);
    pb.push(...r.gains.filter((g) => !g.atteinte).map((g) => `cible manquée : ${g.mesure}`));
  }
  if (!reel.totalHeures) pb.push('aucune heure saisie : la marge réelle ne veut encore rien dire');
  if (r.taux !== null && r.taux < f.seuil_taux_marge) pb.push(`taux de marge de ${r.taux} %, sous le seuil de ${f.seuil_taux_marge} %`);
  if (reel.partReprises > 20) pb.push(`reprises : ${reel.partReprises} % des heures, plus que 20 %`);
  return { ...r, reserves: pb, reussi: pb.length === 0 };
}

// Ce que Zaki voit au moment d'approuver.
export function resumeApprobation(id) {
  const m = charger(id), e = etape(m);
  let t = `Mandat « ${m.titre} » (${m.mode}), étape ${e.titre}. Condition : ${e.accepte}.`;
  if (e.id === 'fiche') {
    const f = fiche(m), p = margePrevue(f);
    t += ` Budget ${f.budget_depenses} $, prix ${f.prix} $${f.prix_fictif ? ' (fictif)' : ''}, marge prévue ${p.marge} $ (${p.taux} %), fin ${f.date_fin}. Actions : ${f.actions_permises.join(' ; ')}. Destinataires : ${f.destinataires.join(', ')}. Outils externes : ${f.outils_permis.map((o) => `${o.poste} ${o.outil}`).join(', ') || 'aucun'}.`;
  }
  const n = casCorriges(id);
  if (n) t += ` ATTENTION : ${n} cas réservé(s) modifié(s) par Otto après un échec.`;
  return `${t} Pièces : ${Object.keys(piecesEtape(m, e)).map((x) => `mandats/${id}/${x}`).join(', ')}`;
}

// Un outil externe n'est ouvert que par une fiche approuvée, intacte, en cours et dans son budget.
export function outilPermis(poste, outil) {
  return lister().some((m) => {
    if (m.mode !== 'reel' || m.statut !== 'en cours' || !ficheApprouvee(m) || problemesApprobations(m).length) return false;
    const f = fiche(m);
    return f.date_fin >= aujourdhui() && depenses(m.couts) <= f.budget_depenses
      && f.outils_permis.some((o) => o.poste === poste && (o.outil === outil || (o.outil.endsWith('*') && o.outil.length > 6 && outil.startsWith(o.outil.slice(0, -1)))));
  });
}
