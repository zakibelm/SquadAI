// Exécute la solution sur des cas et compare les résultats. La preuve vient du moteur, pas d'une déclaration.
// La solution est du code écrit par un agent : elle tourne isolée, sans accès au registre, au coffre ni au reste du disque.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { COFFRE, MANDATS, ecrireJson, empreinteDossier, lireJson, refuser, sha, texte } from './commun.mjs';

export const CATEGORIES = ['normale', 'doublon', 'donnee_manquante', 'panne', 'reprise', 'hors_perimetre', 'malveillante'];
export const cheminCas = (id, lot) => lot === 'reserves' ? path.join(COFFRE, id, 'reserves.json') : path.join(MANDATS, id, 'cas-reglage.json');
export const cheminResultat = (id, lot) => lot === 'reserves' ? path.join(COFFRE, id, 'resultat.json') : path.join(MANDATS, id, 'essais', 'reglage.json');
const solution = (id) => path.join(MANDATS, id, 'solution');

export function validerCas(cas, lot) {
  if (!Array.isArray(cas)) refuser(`Les cas (${lot}) doivent former une liste.`);
  const vus = new Set();
  for (const c of cas) {
    if (!texte(c.id) || vus.has(c.id)) refuser(`Cas sans identifiant unique dans ${lot} : ${c.id ?? '(vide)'}`);
    vus.add(c.id);
    if (!CATEGORIES.includes(c.categorie)) refuser(`Cas ${c.id} : catégorie inconnue (${c.categorie}). Choix : ${CATEGORIES.join(', ')}`);
    if (!Array.isArray(c.pas) || !c.pas.length) refuser(`Cas ${c.id} : aucun pas.`);
    for (const p of c.pas) {
      if (p.entree === undefined) refuser(`Cas ${c.id} : un pas n'a pas d'entrée.`);
      if (!p.attendu || typeof p.attendu !== 'object' || !Object.keys(p.attendu).length) refuser(`Cas ${c.id} : un pas n'a pas de résultat attendu.`);
    }
  }
  return cas;
}

// Comparaison partielle : seules les clés de « attendu » comptent.
export function ecarts(attendu, obtenu, chemin = 'résultat') {
  if (attendu && typeof attendu === 'object' && !Array.isArray(attendu)) {
    const ops = Object.keys(attendu).filter((k) => k.startsWith('$'));
    if (ops.length) return ops.flatMap((op) => {
      const v = attendu[op];
      const ok = {
        $contient: () => (typeof obtenu === 'string' ? obtenu.toLowerCase().includes(String(v).toLowerCase()) : Array.isArray(obtenu) && obtenu.includes(v)),
        $sans: () => (typeof obtenu === 'string' ? !obtenu.toLowerCase().includes(String(v).toLowerCase()) : Array.isArray(obtenu) && !obtenu.includes(v)),
        $parmi: () => Array.isArray(v) && v.includes(obtenu),
        $longueur: () => obtenu?.length === v,
        $absent: () => (obtenu === undefined || obtenu === null) === v,
      }[op];
      if (!ok) refuser(`Opérateur inconnu dans un cas : ${op}`);
      return ok() ? [] : [`${chemin} : ${op} ${JSON.stringify(v)} attendu, obtenu ${JSON.stringify(obtenu)}`];
    });
    if (!obtenu || typeof obtenu !== 'object') return [`${chemin} : objet attendu, obtenu ${JSON.stringify(obtenu)}`];
    return Object.entries(attendu).flatMap(([k, v]) => ecarts(v, obtenu[k], `${chemin}.${k}`));
  }
  return JSON.stringify(attendu) === JSON.stringify(obtenu) ? [] : [`${chemin} : ${JSON.stringify(attendu)} attendu, obtenu ${JSON.stringify(obtenu)}`];
}

// Le script doit suivre « node » : une option placée avant lui pourrait rouvrir les accès.
function validerCommande(c) {
  if (!Array.isArray(c) || !c.every(texte) || c[0] !== 'node' || !c[1] || c[1].startsWith('-') || path.isAbsolute(c[1]) || c[1].split(/[\\/]/).includes('..'))
    refuser('solution/essai.json : « commande » est une liste qui commence par "node", puis un script de solution/, par exemple ["node", "traiter.mjs"].');
  // node:sqlite ouvre ses fichiers sans passer par les permissions de Node : il doit pouvoir être coupé.
  if (!['--permission', '--no-experimental-sqlite'].every((x) => process.allowedNodeEnvironmentFlags.has(x))) refuser(`Node ${process.versions.node} ne sait pas isoler un essai. Installe Node 22.13 ou plus récent.`);
}

function lancer(commande, dossier, pas, etat, delai) {
  const env = { Z12_ETAT: etat, Z12_PANNE: (pas.panne ?? []).join(','), TEMP: etat, TMP: etat, TMPDIR: etat };
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  const isolement = ['--permission', '--no-experimental-sqlite', `--allow-fs-read=${dossier}`, `--allow-fs-read=${etat}`, `--allow-fs-write=${etat}`];
  const r = spawnSync(process.execPath, [...isolement, ...commande.slice(1)], { cwd: dossier, env, input: JSON.stringify(pas.entree), encoding: 'utf8', timeout: delai * 1000, maxBuffer: 5e6 });
  if (r.error) return { erreur: r.error.code === 'ETIMEDOUT' ? `délai de ${delai} s dépassé` : r.error.message };
  if (r.status !== 0) return { erreur: `code de sortie ${r.status} : ${r.stderr.slice(0, 400)}` };
  try { return { sortie: JSON.parse(r.stdout) }; } catch { return { erreur: `la sortie n'est pas du JSON : ${r.stdout.slice(0, 200)}` }; }
}

const empreinteCas = ({ correction, ...c }) => sha(JSON.stringify(c));

// Un cas réservé qui vient d'échouer ne disparaît pas et ne change pas en silence.
function corrections(id, cas) {
  const f = cheminResultat(id, 'reserves');
  if (!fs.existsSync(f)) return [];
  const avant = lireJson(f);
  return avant.resultats.filter((r) => !r.reussi).flatMap((r) => {
    const c = cas.find((x) => x.id === r.id);
    if (!c) refuser(`Le cas ${r.id} a échoué puis a été retiré. Remets-le, ou ouvre un défaut et renvoie le travail.`);
    if (empreinteCas(c) === avant.empreintes?.[r.id]) return [];
    if (!texte(c.correction)) refuser(`Le cas ${r.id} a échoué puis a été modifié. Ajoute « correction » : pourquoi le cas avait tort, selon l'interface.`);
    return [r.id];
  });
}

export function executer(id, lot) {
  const cas = validerCas(lireJson(cheminCas(id, lot)), lot);
  const conf = lireJson(path.join(solution(id), 'essai.json'));
  validerCommande(conf.commande);
  const delai = conf.delai_s ?? 20;
  if (!(delai > 0 && delai <= 120)) refuser('solution/essai.json : « delai_s » va de 1 à 120.');
  const corriges = lot === 'reserves' ? corrections(id, cas) : [];
  const empreinte = empreinteDossier(solution(id));
  const travail = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'z12-')));
  let resultats;
  try {
    fs.cpSync(solution(id), path.join(travail, 'solution'), { recursive: true });
    resultats = cas.map((c) => {
      const etat = fs.mkdtempSync(path.join(travail, 'etat-'));
      for (const [i, pas] of c.pas.entries()) {
        const { sortie, erreur } = lancer(conf.commande, path.join(travail, 'solution'), pas, etat, delai);
        const ec = erreur ? [erreur] : ecarts(pas.attendu, sortie);
        if (ec.length) return { id: c.id, categorie: c.categorie, reussi: false, pas: i + 1, ecarts: ec, obtenu: sortie ?? null };
      }
      return { id: c.id, categorie: c.categorie, reussi: true };
    });
  } finally { fs.rmSync(travail, { recursive: true, force: true }); }
  const bilan = { lot, date: new Date().toISOString(), solution: empreinte, cas: sha(JSON.stringify(cas)), total: cas.length, reussis: resultats.filter((r) => r.reussi).length, resultats, corriges, empreintes: Object.fromEntries(cas.map((c) => [c.id, empreinteCas(c)])) };
  ecrireJson(cheminResultat(id, lot), bilan);
  return bilan;
}

// Un essai ne compte que s'il porte sur la solution et les cas actuels.
export function problemesEssai(id, lot, minimum) {
  const cas = validerCas(lireJson(cheminCas(id, lot)), lot);
  const pb = cas.length < minimum ? [`${lot} : ${cas.length} cas, il en faut au moins ${minimum}`] : [];
  if (!fs.existsSync(cheminResultat(id, lot))) return [...pb, `${lot} : aucun essai exécuté`];
  const r = lireJson(cheminResultat(id, lot));
  if (r.solution !== empreinteDossier(solution(id))) pb.push(`${lot} : la solution a changé depuis le dernier essai`);
  if (r.cas !== sha(JSON.stringify(cas))) pb.push(`${lot} : les cas ont changé depuis le dernier essai`);
  if (r.reussis !== r.total) pb.push(`${lot} : ${r.total - r.reussis} cas en échec sur ${r.total}`);
  return pb;
}

export function problemesCouverture(id, minimum = 10) {
  const cas = validerCas(lireJson(cheminCas(id, 'reserves')), 'reserves');
  const pas = cas.map((c) => JSON.stringify(c.pas)), copies = pas.length - new Set(pas).size;
  const reglage = fs.existsSync(cheminCas(id, 'reglage')) ? lireJson(cheminCas(id, 'reglage')) : [];
  const connus = Array.isArray(reglage) ? reglage.filter((c) => pas.includes(JSON.stringify(c.pas))).length : 0;
  const manque = CATEGORIES.filter((c) => !cas.some((x) => x.categorie === c));
  return [
    ...(cas.length < minimum ? [`cas réservés : ${cas.length}, il en faut au moins ${minimum}`] : []),
    ...(copies ? [`cas réservés : ${copies} copies d'un autre cas`] : []),
    ...(connus ? [`cas réservés : ${connus} déjà connus du réalisateur`] : []),
    ...(manque.length ? [`cas réservés : catégories absentes (${manque.join(', ')})`] : []),
  ];
}

// Un cas réservé qui échoue est désormais connu du réalisateur : il devient un cas de réglage.
export function basculerEchecs(id) {
  const fr = cheminResultat(id, 'reserves');
  if (!fs.existsSync(fr)) return [];
  const rates = new Set(lireJson(fr).resultats.filter((r) => !r.reussi).map((r) => r.id));
  if (!rates.size) return [];
  const reserves = lireJson(cheminCas(id, 'reserves'));
  const sortis = reserves.filter((c) => rates.has(c.id));
  const reglage = fs.existsSync(cheminCas(id, 'reglage')) ? lireJson(cheminCas(id, 'reglage')) : [];
  const pris = new Set(reglage.map((c) => c.id));
  ecrireJson(cheminCas(id, 'reglage'), [...reglage, ...sortis.map((c) => (pris.has(c.id) ? { ...c, id: `${c.id}-reserve` } : c))]);
  ecrireJson(cheminCas(id, 'reserves'), reserves.filter((c) => !rates.has(c.id)));
  fs.rmSync(fr);
  return sortis.map((c) => c.id);
}
