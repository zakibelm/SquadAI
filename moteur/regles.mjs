// Règles d'accès de chaque poste : permis, refusé ou à demander à Zaki.
// Il protège contre les erreurs et les débordements de rôle. Ce n'est pas un bac à sable contre du code hostile.
import fs from 'node:fs';
import path from 'node:path';
import { COFFRE, MANDATS, POSTES, RACINE, SOURCE } from './commun.mjs';
import { STUDIO, TEXTES, nomValide } from './studio.mjs';
import { PARCOURS, charger, outilPermis, resumeApprobation } from './mandat.mjs';

const permis = (raison) => ({ decision: 'allow', raison });
const non = (raison) => ({ decision: 'deny', raison });
const demander = (raison) => ({ decision: 'ask', raison });
const neutre = null;

// Un joker du shell qui peut désigner un dossier protégé est traité comme ce dossier.
const jokerDangereux = (c) => c.split(/[\s"'=]+/).flatMap((mot) => mot.split(/[\\/]/)).some((s) => /[*?[\]]/.test(s) && !/^\*?\.\w+$/.test(s)
  && ['coffre', 'moteur', 'config', '.claude', 'z12.mjs', 'mandat.json'].some((d) => { try { return new RegExp(`^${s.replace(/[.+^]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, 'i').test(d); } catch { return true; } }));

// Un outil externe n'est libre que s'il lit. Tout le reste passe par Zaki, y compris un verbe inconnu.
const LECTURE = ['get', 'list', 'search', 'read', 'fetch', 'find', 'query', 'describe', 'count', 'lookup'];
const ACTION = /^(?:add|append|apply|archive|batch|buy|call|cancel|clear|comment|copy|create|delete|deploy|disable|draft|edit|enable|exec|execute|export|forward|grant|import|insert|invite|label|mark|merge|move|patch|pay|post|publish|purchase|purge|put|remove|rename|reply|reset|restore|resolve|run|save|schedule|send|set|share|start|stop|submit|sync|transfer|trash|trigger|unarchive|unlabel|untrash|update|upload|upsert|write)$/;
export function lectureSeule(outil) {
  const [, serveur = '', ...reste] = outil.split('__');
  const mots = reste.join('_').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  while (mots.length > 1 && serveur.toLowerCase().includes(mots[0]) && !LECTURE.includes(mots[0])) mots.shift();
  return LECTURE.includes(mots[0]) && !mots.slice(1).some((m) => ACTION.test(m));
}

// Brouillon n8n : Nadia prépare un workflow non publié sans ouvrir de mandat. Elle n'atteint ni les exécutions, ni un essai, ni une publication.
const BROUILLON = {
  libre: ['get_instance_context', 'get_user_preferences', 'search_projects', 'search_workflows', 'get_workflow_details', 'search_nodes', 'get_node_types', 'get_workflow_sdk_reference', 'get_workflow_best_practices', 'list_credentials', 'validate_workflow', 'validate_node_config'],
  signe: ['create_workflow_from_code', 'update_workflow'],
};
function brouillon(poste, outil, mode) {
  const nom = poste === 'nadia' && outil.startsWith('mcp__n8n__') ? outil.slice(10) : null;
  if (BROUILLON.libre.includes(nom)) return permis('brouillon n8n : lecture ou validation');
  if (!BROUILLON.signe.includes(nom)) return null;
  if (SANS_FENETRE.includes(mode)) return non('Ce mode agirait dans n8n sans rien montrer à Zaki. Il doit repasser en mode normal.');
  return demander(nom === 'update_workflow' ? 'Nadia veut modifier un workflow n8n, hors mandat. Vérifie que c\'est bien le brouillon voulu.' : 'Nadia veut créer un workflow n8n non publié, hors mandat.');
}

const CONSTRUCTEURS = ['nadia', 'sam', 'hugo'];
const norme = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
// Windows accepte plusieurs noms pour un même fichier : flux « nom::$DATA », nom court « NOM~1 », point ou espace final.
const ambigu = (p) => dans(p, RACINE) && path.relative(RACINE, p).split(path.sep).some((x) => /:|~\d|[. ]$/.test(x));
const dans = (p, dossier) => { const a = norme(p), b = norme(dossier); return a === b || a.startsWith(b + path.sep); };

// Suit les liens symboliques, même si le fichier n'existe pas encore.
function resoudre(p, cwd) {
  let courant = path.resolve(cwd ?? RACINE, p); const reste = [];
  while (!fs.existsSync(courant) && path.dirname(courant) !== courant) { reste.unshift(path.basename(courant)); courant = path.dirname(courant); }
  return path.join(fs.realpathSync(courant), ...reste);
}

// Une seule commande du moteur, sans enchaînement, substitution ni redirection.
// Le nom de la commande suit z12.mjs, sans guillemets : sinon une décision pourrait se cacher derrière une option.
const CANONIQUE = /^node (?:\.\/)?z12\.mjs(?: ([a-z][a-z-]*)(?: [^;&|<>`$(){}\\\r\n]*)?)?$/;
const DECISION = /^node (?:\.\/)?z12\.mjs (?:(?:approuver|reprendre|sceller) ([a-z0-9][a-z0-9-]*)|refuser ([a-z0-9][a-z0-9-]*) --motif (?:"[^"]*"|'[^']*'))$/;
const DECISIONS = ['approuver', 'refuser', 'reprendre', 'sceller'], SANS_FENETRE = ['bypassPermissions', 'dontAsk'];
// Code écrit dans la commande elle-même : impossible à relire, et il peut recomposer un chemin interdit.
const EN_LIGNE = /\b(?:node|bun|deno|python3?|py|ruby|perl|php)\b[^|;&]*\s(?:-e|-p|-pe|-c|-r|--eval|--print|eval)\b|\b(?:ba|z|da)?sh\s+-\w*c\b|\b(?:pwsh|powershell)\b.*-(?:c|e)\w*|\b(?:eval|iex|Invoke-Expression|base64|certutil)\b/i;
const PROTEGE = /mandat\.json|journal\.jsonl|coffre|\.claude|\bmoteur\b|z12\.mjs|\bconfig[\\/]|\bstudio[\\/]/i;
// Le shell recolle cof""fre en coffre : on juge aussi la commande sans guillemets ni échappements.
const recoller = (c) => c.replace(/["'`^\\\u2018-\u201F]/g, '');

function commande(e, poste, sousAgent) {
  const c = String(e.tool_input?.command ?? '').trim();
  const canonique = c.match(CANONIQUE);
  if (canonique) {
    // Un autre z12.mjs, posé dans le dossier courant, ne profite pas des droits du moteur.
    const vise = path.resolve(e.cwd ?? RACINE, 'z12.mjs');
    if (fs.existsSync(vise) && fs.realpathSync(vise) !== path.join(SOURCE, 'z12.mjs')) return non('Ce z12.mjs n\'est pas le moteur. Lance la commande depuis la racine du dépôt.');
  } else if (/z12\.mjs/i.test(c) && (poste || sousAgent || /\bnode\b.*z12\.mjs["']?\s+\S/i.test(c) || DECISIONS.some((d) => c.includes(d)))) return non('Lance la commande du moteur seule, sous la forme : node z12.mjs <commande> <id> puis les options, sans enchaînement ni caractères $ ( ) ; & | < >.');
  if (canonique && DECISIONS.includes(canonique[1])) {
    if (sousAgent || (poste && poste !== 'camille')) return non('Cette décision appartient à Zaki. Rends la main à Camille.');
    const decision = c.match(DECISION);
    if (!decision) return non('Commande de décision à lancer seule, sous la forme : node z12.mjs approuver <id>, ou refuser <id> --motif "..."');
    if (SANS_FENETRE.includes(e.permission_mode)) return non('Ce mode ne montre pas la demande à Zaki. Il doit repasser en mode normal, ou taper la commande dans son propre terminal.');
    const id = decision[1] ?? decision[2];
    let resume = ''; try { resume = resumeApprobation(id); } catch { /* le moteur expliquera le refus */ }
    return demander(`Décision de Zaki. ${resume}`);
  }
  if (!poste) return neutre;
  if (canonique) {
    // Le shell retire guillemets et espaces en trop : seule la forme exacte est acceptée, une seule fois.
    const postes = recoller(c).match(/--poste/g) ?? [];
    if (postes.length > 1 || (postes.length && !new RegExp(` --poste[= ]${poste}(?= |$)`).test(c))) return non(`Tu es ${poste} : utilise --poste ${poste}, sans guillemets ni espace en trop.`);
    if ((['nouveau', 'passer'].includes(canonique[1]) || /z12\.mjs skills\s+installer/.test(recoller(c))) && poste !== 'camille') return non('Seule Camille lance cette commande.');
    if (canonique[1] === 'studio' && poste !== 'leo') return non('Seul Léo se sert du studio.');
    return permis('commande du moteur');
  }
  if (!CONSTRUCTEURS.includes(poste)) return non('Ce poste utilise seulement : node z12.mjs <commande>, sans enchaînement ni caractères $ ( ) ; & | < >. Mets un long texte dans un fichier.');
  if (EN_LIGNE.test(c)) return non('Pas de code écrit dans la commande : mets-le dans un fichier de solution/, que l\'on peut relire.');
  if ([c, recoller(c)].some((x) => PROTEGE.test(x) || jokerDangereux(x))) return non('Cette commande touche au registre, au coffre ou au moteur. Utilise node z12.mjs, lancée seule.');
  // Une recherche lancée depuis la racine lirait aussi le coffre.
  if (/\b(grep|rg|find|findstr|cat|type|tar|zip|cp|mv|rsync|xcopy|robocopy|head|tail|less|more|sed|awk|sort|strings|xxd|od|ls|tree|dir|git|Copy-Item|Move-Item|Select-String|Get-Content|Get-ChildItem)\b/i.test(c) && !/mandats[\\/][a-z0-9]|docs[\\/]/i.test(c)) return non('Précise le dossier du mandat, par exemple mandats/<id>/solution : la racine contient le coffre.');
  if (SANS_FENETRE.includes(e.permission_mode)) return non('Ce mode exécuterait du code sans rien montrer à Zaki. Il doit repasser en mode normal.');
  return neutre; // le mode de permission choisi par Zaki s'applique
}

function ecriture(p, poste) {
  const rel = dans(p, MANDATS) ? path.relative(MANDATS, p).split(path.sep) : null;
  const interne = rel && (rel.length < 2 || ['mandat.json', 'journal.jsonl', 'essais'].includes(rel[1].toLowerCase()));
  if (interne) return non('Seul le moteur écrit le registre, le journal et les résultats. Utilise node z12.mjs.');
  // Un sous-agent inconnu n'a aucun droit d'écriture dans les mandats.
  if (!poste) return dans(p, COFFRE) ? non('Seul Otto écrit dans le coffre.') : neutre;
  if (dans(p, COFFRE)) {
    if (poste !== 'otto') return non('Seul Otto écrit dans le coffre.');
    return /^(reserves|criteres)\.json$/.test(path.basename(p)) ? permis('coffre') : non('Dans le coffre, Otto écrit reserves.json ou criteres.json.');
  }
  // Léo écrit ses textes et ses pages. Le son et l'image viennent du service, jamais d'une écriture directe.
  if (dans(p, STUDIO)) {
    const s = path.relative(STUDIO, p).split(path.sep);
    return poste === 'leo' && s.length > 1 && nomValide(s[0]) && TEXTES.test(p) && !s.some((x) => x.startsWith('.')) ? permis('studio') : non('Dans studio/<nom>/, seul Léo écrit, et seulement du texte : html, css, js, json, txt, md, svg, srt, vtt, ass.');
  }
  if (!rel) return non(`Écris dans mandats/<id>/ : le reste du dépôt n'appartient pas à ${poste}.`);
  let m; try { m = charger(rel[0]); } catch { return non(`Mandat inconnu : ${rel[0]}`); }
  const realisateur = PARCOURS[m.type].realisateur, nom = rel[1].toLowerCase();
  if (nom === 'solution' || nom === 'cas-reglage.json') return poste === realisateur ? permis('réalisation') : non(`Seul ${realisateur} écrit la solution de ce mandat.`);
  if (nom === 'defauts' || nom === 'jugement.json') return poste === 'otto' ? permis('contrôle') : non('Seul Otto écrit les défauts et le jugement.');
  if (['service.json', 'controle-initial.json', 'preuves'].includes(nom)) return poste === 'hugo' ? permis('service') : non('Seul Hugo écrit les preuves de mise en service.');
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
  const chemin = ['Read', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Grep', 'Glob'].includes(outil) ? i.file_path ?? i.notebook_path ?? i.path : null;
  if (chemin && ambigu(resoudre(chemin, e.cwd))) return non('Nom de fichier ambigu sous Windows : utilise le nom complet et exact.');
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
    if (!outilPermis(poste, outil)) return brouillon(poste, outil, e.permission_mode) ?? non(`${outil} n'est ouvert à ${poste} par aucune fiche de mandat réel, approuvée et en cours (outils_permis).`);
    if (lectureSeule(outil)) return permis('lecture ouverte par la fiche');
    if (SANS_FENETRE.includes(e.permission_mode)) return non('Ce mode agirait à l\'extérieur sans rien montrer à Zaki. Il doit repasser en mode normal.');
    return demander(`${poste} veut utiliser ${outil}, permis par la fiche. Vérifie le contenu et le destinataire.`);
  }
  return neutre;
}
