import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DEPOT, ecrire, poserRegistre, racine, z12 } from './outils.mjs';

const { decider } = await import('../moteur/regles.mjs');
for (const [id, type] of [['g', 'automatisation'], ['f', 'formation']]) assert.ok(z12('nouveau', id, '--titre', 'x', '--type', type, '--mode', 'fictif').ok);
const d = (poste, outil, entree, plus = {}) => decider({ agent_type: poste, agent_id: poste === 'camille' ? undefined : 'a1', tool_name: outil, tool_input: entree, cwd: racine, permission_mode: 'default', ...plus })?.decision ?? 'neutre';
const sh = (poste, command, plus) => d(poste, 'Bash', { command }, plus);
const w = (poste, file_path) => d(poste, 'Write', { file_path });

test('l\'approbation revient à Zaki', () => {
  assert.equal(sh('camille', 'node z12.mjs approuver g'), 'ask');
  assert.equal(sh(undefined, 'node z12.mjs approuver g', { agent_id: undefined }), 'ask');
  for (const p of ['nadia', 'otto', 'victor']) assert.equal(sh(p, 'node z12.mjs approuver g'), 'deny');
  for (const m of ['bypassPermissions', 'dontAsk']) assert.equal(sh('camille', 'node z12.mjs approuver g', { permission_mode: m }), 'deny');
  assert.equal(sh('camille', 'node z12.mjs liste && node z12.mjs approuver g'), 'deny');
  assert.equal(d('camille', 'PowerShell', { command: 'node z12.mjs reprendre g' }), 'ask');
});

test('commandes : identité, enchaînement, rôle', () => {
  assert.equal(sh('nadia', 'node z12.mjs essai g --lot reglage --poste nadia'), 'allow');
  assert.equal(sh('nadia', 'node z12.mjs essai g --lot reserves --poste otto'), 'deny');
  assert.equal(sh('nadia', 'node z12.mjs passer g --poste nadia'), 'deny');
  assert.equal(sh('victor', 'node z12.mjs etat g; rm -rf mandats'), 'deny');
  assert.equal(sh('victor', 'ls'), 'deny');
  assert.equal(sh('nadia', 'node mandats/g/solution/t.mjs'), 'neutre');
  assert.equal(sh('nadia', 'grep -r texte mandats/g/solution'), 'neutre');
  for (const c of ['cat coffre/g/reserves.json', 'echo {} > mandats/g/mandat.json', 'sed -i s/a/b/ moteur/regles.mjs', 'grep -r reserves .']) assert.equal(sh('nadia', c), 'deny');
});

test('écriture : chacun son dossier', () => {
  assert.equal(w('nadia', 'mandats/g/solution/t.mjs'), 'allow');
  assert.equal(w('nadia', 'mandats/f/solution/t.md'), 'deny');
  assert.equal(w('clara', 'mandats/f/solution/t.md'), 'allow');
  assert.equal(w('otto', 'mandats/g/solution/t.mjs'), 'deny');
  assert.equal(w('otto', 'coffre/g/reserves.json'), 'allow');
  assert.equal(w('otto', 'coffre/g/resultat.json'), 'deny');
  assert.equal(w('camille', 'coffre/g/reserves.json'), 'deny');
  assert.equal(w('nadia', 'mandats/g/fiche.json'), 'deny');
  assert.equal(w('nadia', 'mandats/g/essais/reglage.json'), 'deny');
  assert.equal(w('camille', 'mandats/g/mandat.json'), 'deny');
  assert.equal(w(undefined, 'mandats/g/mandat.json'), 'deny');
  assert.equal(w('nadia', 'mandats/g/solution/../mandat.json'), 'deny');
  assert.equal(w('sam', '.claude/settings.json'), 'deny');
  assert.equal(w('victor', 'mandats/g/01-cadrage.md'), 'allow');
  assert.equal(w('nadia', 'mandats/g/05-verdict.md'), 'deny');
  assert.equal(w('camille', 'mandats/g/livraison.md'), 'allow');
});

test('lecture : le coffre reste fermé', () => {
  assert.equal(d('otto', 'Read', { file_path: 'coffre/g/reserves.json' }), 'neutre');
  assert.equal(d('nadia', 'Read', { file_path: 'coffre/g/reserves.json' }), 'deny');
  assert.equal(d('camille', 'Grep', { pattern: 'x' }), 'deny');
  assert.equal(d('nadia', 'Grep', { pattern: 'x', path: 'mandats/g' }), 'neutre');
  fs.symlinkSync(path.join(racine, 'coffre'), path.join(racine, 'mandats', 'g', 'lien'), 'junction');
  assert.equal(d('nadia', 'Read', { file_path: 'mandats/g/lien/g/reserves.json' }), 'deny');
  fs.unlinkSync(path.join(racine, 'mandats', 'g', 'lien'));
});

test('délégation et outils externes', () => {
  assert.equal(d('camille', 'Agent', { subagent_type: 'nadia' }), 'neutre');
  assert.equal(d('camille', 'Agent', { subagent_type: 'general-purpose' }), 'deny');
  assert.equal(d('nadia', 'Agent', { subagent_type: 'sam' }), 'deny');
  assert.equal(d('nadia', 'mcp__n8n__execute_workflow', {}), 'deny');
});

test('brouillon n8n : Nadia prépare sans mandat, Zaki signe, rien ne part en production', () => {
  for (const o of ['search_nodes', 'get_workflow_details', 'validate_workflow']) assert.equal(d('nadia', `mcp__n8n__${o}`, {}), 'allow', o);
  for (const o of ['create_workflow_from_code', 'update_workflow']) {
    assert.equal(d('nadia', `mcp__n8n__${o}`, {}), 'ask', o);
    for (const permission_mode of ['bypassPermissions', 'dontAsk']) assert.equal(d('nadia', `mcp__n8n__${o}`, {}, { permission_mode }), 'deny', o);
    for (const p of ['sam', 'hugo', 'camille']) assert.equal(d(p, `mcp__n8n__${o}`, {}), 'deny', `${p} ${o}`);
  }
  for (const o of ['publish_workflow', 'execute_workflow', 'test_workflow', 'archive_workflow', 'restore_workflow_version', 'search_workflow_executions', 'get_workflow_execution', 'toString', '']) assert.equal(d('nadia', `mcp__n8n__${o}`, {}), 'deny', o);
  assert.equal(d('nadia', 'mcp__autre__create_workflow_from_code', {}), 'deny');
});

test('outil externe ouvert par une fiche réelle approuvée', async () => {
  const { empreinteFichier } = await import('../moteur/commun.mjs');
  assert.ok(z12('nouveau', 'r', '--titre', 'x', '--type', 'automatisation', '--mode', 'reel').ok);
  ecrire('mandats/r/fiche.json', { date_fin: '2099-01-01', budget_depenses: 10, outils_permis: [{ poste: 'nadia', outil: 'mcp__n8n__*' }] });
  const reg = JSON.parse(fs.readFileSync(path.join(racine, 'mandats/r/mandat.json')));
  reg.approbations = [{ etape: 'fiche', pieces: { 'fiche.json': empreinteFichier(path.join(racine, 'mandats/r/fiche.json')) } }];
  poserRegistre('r', reg);
  assert.equal(d('nadia', 'mcp__n8n__execute_workflow', {}), 'ask');
  assert.equal(d('nadia', 'mcp__n8n__get_workflow_details', {}), 'allow');
  assert.equal(d('nadia', 'mcp__n8n__delete_agent', {}), 'ask');
  for (const o of ['create_workflow_from_code', 'update_workflow', 'test_workflow']) assert.equal(d('nadia', `mcp__n8n__${o}`, {}), 'ask', o);
  assert.equal(d('sam', 'mcp__n8n__execute_workflow', {}), 'deny');
  assert.equal(d('nadia', 'mcp__Gmail__send_message', {}), 'deny');
  ecrire('mandats/r/fiche.json', { date_fin: '2099-01-01', budget_depenses: 9999, outils_permis: [{ poste: 'nadia', outil: 'mcp__n8n__*' }] });
  assert.equal(d('nadia', 'mcp__n8n__execute_workflow', {}), 'deny');
});

test('le point d\'entrée bloque une entrée illisible', () => {
  const r = spawnSync(process.execPath, [path.join(DEPOT, 'moteur', 'garde.mjs')], { input: 'pas du json', encoding: 'utf8', env: process.env });
  assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'deny');
});
