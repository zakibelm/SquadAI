// Coûts, marge et gains. Chaque coût est compté une seule fois.
import { nombre, refuser } from './commun.mjs';

export const CATEGORIES = ['humain', 'outils', 'modeles', 'infrastructure', 'autres'];
export const ETIQUETTES = ['realisation', 'controle', 'reprise', 'support'];
const arrondi = (n) => Math.round(n * 100) / 100;

export function marge(revenu, couts) {
  const m = arrondi(revenu - couts);
  return { revenu, couts: arrondi(couts), marge: m, taux: revenu > 0 ? arrondi((m / revenu) * 100) : null };
}

export function margePrevue(fiche) {
  const c = fiche.couts_prevus;
  const total = c.heures * fiche.taux_horaire + c.outils + c.modeles + c.infrastructure + c.autres;
  return marge(fiche.prix, total);
}

export const depenses = (couts) => arrondi(couts.filter((c) => c.categorie !== 'humain').reduce((s, c) => s + c.montant, 0));

export function coutsReels(couts, taux) {
  const heures = Object.fromEntries(ETIQUETTES.map((e) => [e, 0]));
  for (const c of couts) if (c.categorie === 'humain') heures[c.etiquette] += c.heures;
  const totalHeures = Object.values(heures).reduce((a, b) => a + b, 0);
  return {
    heures, totalHeures,
    partReprises: totalHeures ? arrondi((heures.reprise / totalHeures) * 100) : null,
    depenses: depenses(couts),
    total: arrondi(totalHeures * taux + depenses(couts)),
  };
}

export const MESURES = {
  delai: 'Délai de traitement', oublis: 'Oublis', erreurs: 'Erreurs', temps_humain: 'Temps humain', cout: 'Coût par demande',
};

// cibles : réduction minimale en %, ou 0 pour « pas plus qu'au départ », ou "baisse" pour « plus bas ».
export function comparer(depart, finale, cibles) {
  return Object.entries(MESURES).map(([cle, nom]) => {
    const a = depart.mesures[cle], b = finale.mesures[cle], cible = cibles[cle];
    if (a.unite !== b.unite) refuser(`${nom} : unités différentes au départ (${a.unite}) et à la fin (${b.unite}).`);
    if (cible !== 'baisse' && !nombre(cible)) refuser(`Cible absente pour : ${nom}.`);
    const reduction = a.valeur === 0 ? null : arrondi(((a.valeur - b.valeur) / a.valeur) * 100);
    const atteinte = a.valeur === 0 ? b.valeur === 0 : cible === 'baisse' ? b.valeur < a.valeur : reduction >= cible;
    return { mesure: nom, depart: a.valeur, finale: b.valeur, unite: a.unite, reduction, cible, atteinte };
  });
}

// Calcule les cinq mesures à partir d'un relevé CSV. Colonnes : id, recue_le, premiere_reponse_utile_le, mal_traitee, minutes_humaines.
// debut et fin bornent la période : le volume se compare par jour ouvrable, même si la période finale compte des fins de semaine.
export function mesurer(csv, { taux, debut, fin: fini, cout_outils = 0, feries = [] }) {
  const ouvrable = (d) => ![0, 6].includes(d.getDay()) && !feries.includes(d.toLocaleDateString('en-CA'));
  const a = new Date(`${debut}T00:00`), b = new Date(`${fini}T00:00`);
  if (Number.isNaN(+a) || Number.isNaN(+b) || b < a) refuser('Période invalide : --debut et --fin au format AAAA-MM-JJ.');
  let jours = 0, joursOuvrables = 0;
  for (const d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) { jours += 1; if (ouvrable(d)) joursOuvrables += 1; }
  const [tete, ...lignes] = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((l) => l.split(',').map((c) => c.trim()));
  const col = Object.fromEntries(tete.map((n, i) => [n, i]));
  for (const c of ['recue_le', 'premiere_reponse_utile_le', 'mal_traitee', 'minutes_humaines']) if (!(c in col)) refuser(`Colonne absente du relevé : ${c}`);
  if (!lignes.length) refuser('Le relevé est vide.');
  const delais = []; let oublis = 0, erreurs = 0, minutes = 0;
  lignes.forEach((l, i) => {
    const recue = new Date(l[col.recue_le]), rep = l[col.premiere_reponse_utile_le], min = Number(l[col.minutes_humaines]);
    if (l.length !== tete.length || Number.isNaN(+recue) || !(min >= 0) || !['oui', 'non'].includes(l[col.mal_traitee])) refuser(`Relevé illisible à la ligne ${i + 2}.`);
    const jourRecu = l[col.recue_le].slice(0, 10);
    if (jourRecu < debut || jourRecu > fini) refuser(`Demande hors de la période à la ligne ${i + 2} : ${jourRecu}.`);
    minutes += min; if (l[col.mal_traitee] === 'oui') erreurs += 1;
    const limite = new Date(recue);
    for (let n = 0; n < 2;) { limite.setDate(limite.getDate() + 1); if (ouvrable(limite)) n += 1; }
    if (!rep) { oublis += 1; return; }
    const fin = new Date(rep);
    if (!(fin >= recue)) refuser(`Réponse avant la demande à la ligne ${i + 2}.`);
    delais.push((fin - recue) / 60000); if (fin > limite) oublis += 1;
  });
  const n = lignes.length, un = (x) => Math.round(x * 10) / 10;
  if (!delais.length) refuser('Aucune demande répondue : le délai médian ne se calcule pas.');
  delais.sort((a, b) => a - b); const k = delais.length >> 1;
  return {
    conditions: { debut, fin: fini, jours, jours_ouvrables: joursOuvrables, demandes: n, repondues: delais.length },
    mesures: {
      delai: { valeur: un(delais.length % 2 ? delais[k] : (delais[k - 1] + delais[k]) / 2), unite: 'minutes, médiane' },
      oublis: { valeur: un((oublis / n) * 100), unite: '% sans réponse après 2 jours ouvrables' },
      erreurs: { valeur: un((erreurs / n) * 100), unite: '% des demandes' },
      temps_humain: { valeur: un(minutes / n), unite: 'minutes par demande' },
      cout: { valeur: arrondi((minutes / 60 * taux + cout_outils) / n), unite: '$ par demande' },
    },
  };
}

