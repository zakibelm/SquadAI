// Point d'entrée appelé par Claude Code avant chaque outil. En cas d'erreur, l'appel est bloqué.
// Sous Windows, Claude Code laisse parfois l'entrée ouverte (anthropics/claude-code, tickets 78756 et 46177) :
// on décide donc dès que l'événement est complet, sans attendre la fermeture.
const DELAI_MS = 8000; // plus court que le délai de .claude/settings.json, pour donner une raison claire

const complet = (texte) => { try { return { valeur: JSON.parse(texte) }; } catch { return null; } };

const lireEvenement = () => new Promise((ok, echec) => {
  let texte = '';
  const fin = setTimeout(() => echec(new Error(`événement incomplet après ${DELAI_MS / 1000} s`)), DELAI_MS);
  const clore = (suite, v) => { clearTimeout(fin); suite(v); };
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (morceau) => {
    texte += morceau;
    const e = texte.trimEnd().endsWith('}') && complet(texte);
    if (e) clore(ok, e.valeur);
  });
  process.stdin.on('end', () => { const e = complet(texte); if (e) clore(ok, e.valeur); else clore(echec, new Error('événement illisible')); });
  process.stdin.on('error', (err) => clore(echec, err));
});

let r;
try {
  const [{ decider }, e] = await Promise.all([import('./regles.mjs'), lireEvenement()]);
  if (typeof e?.tool_name !== 'string' || !e.tool_name) throw new Error('événement sans nom d\'outil');
  r = decider(e);
} catch (err) { r = { decision: 'deny', raison: `Garde-fou en erreur, appel bloqué par prudence : ${err.message}` }; }
const sortie = r ? JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: r.decision, permissionDecisionReason: r.raison } }) + '\n' : '';
// L'entrée peut rester ouverte : on quitte nous-mêmes, une fois la réponse écrite.
process.stdout.write(sortie, () => process.exit(0));
