// Point d'entrée appelé par Claude Code avant chaque outil. En cas d'erreur, l'appel est bloqué.
import fs from 'node:fs';

let r;
try {
  const { decider } = await import('./regles.mjs');
  r = decider(JSON.parse(fs.readFileSync(0, 'utf8')));
} catch (err) { r = { decision: 'deny', raison: `Garde-fou en erreur, appel bloqué par prudence : ${err.message}` }; }
if (r) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: r.decision, permissionDecisionReason: r.raison } }));
