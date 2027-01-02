import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DEPOT, racine } from './outils.mjs';
const { POSTES } = await import('../moteur/commun.mjs');
const { PARCOURS } = await import('../moteur/mandat.mjs');
const { SKILLS, installer } = await import('../moteur/skills.mjs');

const agents = Object.fromEntries(fs.readdirSync(path.join(DEPOT, '.claude/agents')).map((f) => [f.replace('.md', ''), fs.readFileSync(path.join(DEPOT, '.claude/agents', f), 'utf8')]));

test('chaque poste a sa fiche, et seule Camille délègue', () => {
  assert.deepEqual(Object.keys(agents).sort(), [...POSTES].sort());
  for (const [nom, t] of Object.entries(agents)) {
    assert.match(t, new RegExp(`^---\\nname: ${nom}\\n`));
    const outils = t.match(/^tools: (.*)$/m)[1];
    assert.equal(outils.includes('Agent'), nom === 'camille');
    const externes = outils.split(', ').filter((o) => o.startsWith('mcp__'));
    assert.ok(nom === 'nadia' ? externes.every((o) => o.startsWith('mcp__n8n__')) : !externes.length, `${nom} : outil externe imprévu`);
    assert.ok(!externes.some((o) => /\*|publish|delete|archive|execute/.test(o)), `${nom} : publication, suppression ou lancement ouvert`);
  }
  const delegues = agents.camille.match(/Agent\((.*?)\)/)[1].split(', ');
  assert.deepEqual(delegues.sort(), POSTES.filter((p) => p !== 'camille').sort());
});

test('les 39 skills ont un responsable qui les connaît', () => {
  assert.equal(SKILLS.length, 39);
  for (const s of SKILLS) assert.ok(agents[s.responsable].includes(`\`${s.nom}\``), s.nom);
});

test('les parcours désignent des postes existants et un contrôle par Otto', () => {
  for (const p of Object.values(PARCOURS)) {
    assert.ok(p.etapes.every((e) => POSTES.includes(e.poste) && e.livrables.every((l) => POSTES.includes(l.poste))));
    assert.equal(p.etapes.find((e) => e.id === 'controle').poste, 'otto');
    assert.notEqual(p.realisateur, 'otto');
  }
});

function zip(nom, contenu) {
  const n = Buffer.from(nom), c = zlib.deflateRawSync(Buffer.from(contenu)), taille = Buffer.byteLength(contenu);
  const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(c.length, 18); l.writeUInt32LE(taille, 22); l.writeUInt16LE(n.length, 26);
  const g = Buffer.alloc(46); g.writeUInt32LE(0x02014b50, 0); g.writeUInt16LE(8, 10); g.writeUInt32LE(c.length, 20); g.writeUInt32LE(taille, 24); g.writeUInt16LE(n.length, 28);
  const f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(1, 8); f.writeUInt16LE(1, 10); f.writeUInt32LE(46 + n.length, 12); f.writeUInt32LE(30 + n.length + c.length, 16);
  return Buffer.concat([l, n, c, g, n, f]);
}

test('un skill modifié ou au chemin dangereux est écarté', () => {
  const dos = path.join(racine, 'skills-recus'); fs.mkdirSync(dos);
  fs.writeFileSync(path.join(dos, 'a.skill'), zip('x/SKILL.md', '---\nname: nana-devops\n---\nautre contenu'));
  fs.writeFileSync(path.join(dos, 'b.skill'), zip('../../SKILL.md', '---\nname: nana-devops\n---'));
  const r = installer(dos);
  assert.equal(r.installes.length, 0);
  assert.match(r.ecartes.join('\n'), /empreinte différente[\s\S]*chemin dangereux/);
});
