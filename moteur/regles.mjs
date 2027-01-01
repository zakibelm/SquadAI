// Règles d'accès de chaque poste : permis, refusé ou à demander à Zaki.
// Il protège contre les erreurs et les débordements de rôle. Ce n'est pas un bac à sable contre du code hostile.
import fs from 'node:fs';
import path from 'node:path';
import { COFFRE, MANDATS, POSTES, RACINE } from './commun.mjs';
import { PARCOURS, charger, outilPermis, resumeApprobation } from './mandat.mjs';

const permis = (raison) => ({ decision: 'allow', raison });
const non = (raison) => ({ decision: 'deny', raison });
const demander = (raison) => ({ decision: 'ask', raison });
const neutre = null;

const CONSTRUCTEURS = ['nadia', 'sam', 'hugo'];
const norme = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
const dans = (p, dossier) => { const a = norme(p), b = norme(dossier); return a === b || a.startsWith(b + path.sep); };

// Suit les liens symboliques, même si le fichier n'existe pas encore.
function resoudre(p, cwd) {
  let courant = path.resolve(cwd ?? RACINE, p); const reste = [];
  while (!fs.existsSync(courant) && path.dirname(courant) !== courant) { reste.unshift(path.basename(courant)); courant = path.dirname(courant); }
  return path.join(fs.realpathSync(courant), ...reste);
}

// Une seule commande du moteur, sans enchaînement, substitution ni redirection.
const CANONIQUE = /^node (?:\.\/)?z12\.mjs(?: [^;&|<>`$(){}\\\r\n]*)?$/;
const DECISION = /z12\.mjs["']?\s+["']?(approuver|refuser|reprendre)\b/;
const PROTEGE = /mandat\.json|journal\.jsonl|coffre|\.claude|moteur[\\/]|z12\.mjs|config[\\/]/i;

function commande(e, poste, sousAgent) {
  const c = String(e.tool_input?.command ?? '').trim();
  if (DECISION.test(c)) {
    if (sousAgent || (poste && poste !== 'camille')) return non('Cette décision appartient à Zaki. Rends la main à Camille.');
    if (!CANONIQUE.test(c)) return non('Commande de décision à lancer seule, sous la forme : node z12.mjs approuver <id>');
    if (['bypassPermissions', 'dontAsk'].includes(e.permission_mode)) return non('Ce mode ne montre pas la demande à Zaki. Il doit repasser en mode normal, ou taper la commande dans son propre terminal.');
    const id = c.split(/\s+/)[3];
    let resume = ''; try { resume = resumeApprobation(id); } catch { /* le moteur expliquera le refus */ }
    return demander(`Décision de Zaki. ${resume}`);
  }
  if (!poste) return neutre;
  if (CANONIQUE.test(c)) {
    const p = c.match(/--poste[= ]["']?([a-z]+)/)?.[1];
    if ((c.match(/--poste/g) ?? []).length > 1 || (p && p !== poste)) return non(`Tu es ${poste} : utilise --poste ${poste}.`);
    if (/z12\.mjs (nouveau|passer|skills installer)\b/.test(c) && poste !== 'camille') return non('Seule Camille lance cette commande.');
    return permis('commande du moteur');
  }
  if (!CONSTRUCTEURS.includes(poste)) return non('Ce poste utilise seulement : node z12.mjs <commande>, sans enchaînement ni caractères $ ( ) ; & | < >. Mets un long texte dans un fichier.');
  if (PROTEGE.test(c)) return non('Cette commande touche au registre, au coffre ou au moteur. Utilise node z12.mjs, lancée seule.');
  // Une recherche lancée depuis la racine lirait aussi le coffre.
  if (/\b(grep|rg|find|findstr|cat|type|tar|cp|xcopy|Select-String|Get-Content|Get-ChildItem)\b/i.test(c) && !/mandats[\\/][a-z0-9]|docs[\\/]/i.test(c)) return non('Précise le dossier du mandat, par exemple mandats/<id>/solution : la racine contient le coffre.');
  return neutre; // le mode de permission choisi par Zaki s'applique
}

function ecriture(p, poste) {
  const rel = dans(p, MANDATS) ? path.relative(MANDATS, p).split(path.sep) : null;
  const interne = rel && (rel.length < 2 || ['mandat.json', 'journal.jsonl', 'essais'].includes(rel[1].toLowerCase()));
  if (interne) return non('Seul le moteur écrit le registre, le journal et les résultats. Utilise node z12.mjs.');
  if (!poste) return dans(p, COFFRE) ? non('Seul Otto écrit dans le coffre.') : neutre;
  if (dans(p, COFFRE)) {
    if (poste !== 'otto') return non('Seul Otto écrit dans le coffre.');
    return /^(reserves|criteres)\.json$/.test(path.basename(p)) ? permis('coffre') : non('Dans le coffre, Otto écrit reserves.json ou criteres.json.');
  }
  if (!rel) return non(`Écris dans mandats/<id>/ : le reste du dépôt n'appartient pas à ${poste}.`);
  let m; try { m = charger(rel[0]); } catch { return non(`Mandat inconnu : ${rel[0]}`); }
  const realisateur = PARCOURS[m.type].realisateur, nom = rel[1];
  if (nom === 'solution' || nom === 'cas-reglage.json') return poste === realisateur ? permis('réalisation') : non(`Seul ${realisateur} écrit la solution de ce mandat.`);
  if (nom === 'defauts' || nom === 'jugement.json') return poste === 'otto' ? permis('contrôle') : non('Seul Otto écrit les défauts et le jugement.');
  if (nom === 'service.json') return poste === 'hugo' ? permis('service') : non('Seul Hugo écrit les preuves de mise en service.');
  if (nom === 'fiche.json') return poste === 'ines' ? permis('fiche') : non('Seule Inès écrit la fiche. Zaki l\'approuve.');
  if (/^mesures-(depart|finales)\.json$/.test(nom)) return poste === 'clara' ? permis('mesures') : non('Seule Clara écrit les mesures.');
  const livrable = PARCOURS[m.type].etapes.flatMap((x) => x.livrables).find((l) => l.fichier === nom);
  if (livrable) return livrable.poste === poste ? permis('livrable') : non(`${nom} appartient à ${livrable.poste}.`);
  return permis('note de travail');
}

export function decider(e) {
  const poste = POSTES.includes(e.agent_type) ? e.agent_type : null;
  const sousAgent = Boolean(e.agent_id), outil = e.tool_name ?? '', i = e.tool_input ?? {};
  if (['Bash', 'PowerShell', 'Monitor'].includes(outil)) return commande(e, poste, sousAgent);
  if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(outil)) return ecriture(resoudre(i.file_path ?? i.notebook_path ?? '.', e.cwd), poste);
  if (outil === 'Read' && dans(resoudre(i.file_path ?? '.', e.cwd), COFFRE)) return poste === 'otto' ? neutre : non('Le coffre contient les cas réservés d\'Otto.');
  if (['Grep', 'Glob'].includes(outil) && poste !== 'otto') {
    const p = resoudre(i.path ?? '.', e.cwd);
    if (dans(p, COFFRE) || /coffre|\.\./i.test(`${i.pattern && outil === 'Glob' ? i.pattern : ''}${i.glob ?? ''}`)) return non('Le coffre contient les cas réservés d\'Otto.');
    if (poste && outil === 'Grep' && dans(COFFRE, p)) return non('Précise un sous-dossier, par exemple mandats/<id> ou docs : la racine contient le coffre.');
  }
  if (outil === 'Agent' || outil === 'Task') {
    if (!poste) return neutre;
    if (poste !== 'camille' || sousAgent) return non('Seule Camille confie du travail.');
    return POSTES.includes(i.subagent_type) && i.subagent_type !== 'camille' ? neutre : non(`Choisis un poste de l'équipe : ${POSTES.filter((x) => x !== 'camille').join(', ')}.`);
  }
  if (outil.startsWith('mcp__') && poste) {
    if (!outilPermis(poste, outil)) return non(`${outil} n'est ouvert à ${poste} par aucune fiche de mandat réel, approuvée et en cours (outils_permis).`);
    return /send|delete|remove|trash|archive|purge|publish|pay|purchase|buy/i.test(outil) ? demander(`${poste} veut utiliser ${outil}, permis par la fiche. Vérifie le contenu et le destinataire.`) : permis('outil ouvert par la fiche');
  }
  return neutre;
}
