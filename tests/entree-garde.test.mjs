import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DEPOT } from './outils.mjs';

// Lance le garde-fou sans jamais fermer son entrée, comme Claude Code le fait parfois sous Windows.
const garde = (...morceaux) => new Promise((ok, echec) => {
  const debut = Date.now(), p = spawn(process.execPath, [path.join(DEPOT, 'moteur', 'garde.mjs')]);
  let sortie = '';
  const fin = setTimeout(() => { p.kill(); echec(new Error('le garde-fou attend encore')); }, 14000);
  p.stdout.on('data', (x) => { sortie += x; });
  p.on('close', (code) => { clearTimeout(fin); ok({ code, ms: Date.now() - debut, decision: sortie ? JSON.parse(sortie).hookSpecificOutput.permissionDecision : 'neutre' }); });
  (async () => { for (const m of morceaux) { p.stdin.write(m); await new Promise((s) => setTimeout(s, 60)); } })();
});
const evenement = (tool_name, tool_input, agent_type = 'victor') => JSON.stringify({ tool_name, tool_input, agent_type, agent_id: 'a1' });

test('entrée laissée ouverte', { concurrency: true }, async (t) => {
  await Promise.all([
    t.test('décide sans attendre la fermeture', async () => {
      for (const [e, attendu] of [[evenement('Bash', { command: 'ls' }), 'deny'], [evenement('Bash', { command: 'node z12.mjs liste' }), 'allow'], [evenement('Read', { file_path: 'README.md' }), 'neutre']]) {
        const r = await garde(e);
        assert.deepEqual([r.decision, r.code], [attendu, 0]);
        assert.ok(r.ms < 7500, `${r.ms} ms`);
      }
    }),
    t.test('attend la suite d\'un événement reçu en morceaux', async () => {
      // Coupé au milieu d'un « é », après une accolade fermante, dans un contenu plus grand qu'un tampon.
      const e = Buffer.from(evenement('Write', { content: `{"a":{}}é${'x'.repeat(300000)}`, file_path: path.join(DEPOT, 'coffre', 'x.json') }));
      const accolade = e.indexOf('}') + 1, accent = e.indexOf(Buffer.from('é')) + 1;
      assert.equal((await garde(e.subarray(0, accolade), e.subarray(accolade, accent), e.subarray(accent))).decision, 'deny');
    }),
    t.test('bloque un événement qui ne se termine jamais', async () => assert.equal((await garde('{"tool_name":"Read","tool_input":{}')).decision, 'deny')),
    t.test('bloque un événement sans nom d\'outil', async () => assert.equal((await garde('{}')).decision, 'deny')),
  ]);
});
