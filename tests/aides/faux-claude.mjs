// Remplace Claude Code dans les tests de l'atelier : même dialogue, sans modèle. À lancer avec node.
import fs from 'node:fs';
import readline from 'node:readline';
const args = process.argv.slice(2), dire = (o) => console.log(JSON.stringify(o));
if (args[0] === 'plugin') {
  fs.appendFileSync(process.env.HOME + '/plugins.log', args.join(' ') + '\n');
  console.log(args[1] === 'list' ? JSON.stringify(args.includes('--available') ? { installed: [], available: [{ pluginId: 'outil@officiel', description: 'Un outil' }] } : []) : args[1] === 'marketplace' ? '[]' : '{}');
  process.exit(0);
}
fs.writeFileSync(process.env.HOME + '/lancement.json', JSON.stringify({ args, env: Object.keys(process.env) }));
const attente = new Map(); let n = 0;
const demander = (tool_name, input, decision_reason) => { const id = `d${++n}`; attente.set(id, tool_name); dire({ type: 'control_request', request_id: id, request: { subtype: 'can_use_tool', tool_name, input, decision_reason, tool_use_id: `t${n}` } }); };
const finir = (t) => { dire({ type: 'assistant', message: { content: [{ type: 'text', text: t }] } }); dire({ type: 'result', subtype: 'success', is_error: false, result: t }); };
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  const e = JSON.parse(l);
  if (e.type === 'user') {
    const t = e.message.content; dire({ type: 'system', subtype: 'init', session_id: 'session-test' });
    if (t.startsWith('approuver ')) demander('Bash', { command: `node z12.mjs ${t}` }, 'Décision de Zaki.');
    else if (t === 'question') demander('AskUserQuestion', { questions: [{ question: 'Quel canal ?', options: [{ label: 'Courriel' }] }] });
    else if (t === 'mourir') process.exit(3);
    else finir(`reçu : ${t}`);
  } else if (e.type === 'control_response') finir(`réponse : ${JSON.stringify(e.response.response)}`);
}).on('close', () => process.exit(0));
