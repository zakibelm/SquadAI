import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const DEPOT = path.resolve(import.meta.dirname, '..');
export const racine = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'z12-test-')));
for (const d of ['mandats', 'coffre']) fs.mkdirSync(path.join(racine, d));
process.env.Z12_RACINE = racine;
process.on('exit', () => fs.rmSync(racine, { recursive: true, force: true }));

export function z12(...args) {
  const r = spawnSync(process.execPath, [path.join(DEPOT, 'z12.mjs'), ...args], { encoding: 'utf8', env: process.env });
  return { ok: r.status === 0, sortie: r.stdout + r.stderr };
}
export const ecrire = (rel, v) => {
  const f = path.join(racine, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v));
};
export const lire = (rel) => JSON.parse(fs.readFileSync(path.join(racine, rel), 'utf8'));
export const md = (...titres) => titres.map((t) => `## ${t}\n\nContenu suffisamment long pour compter.\n`).join('\n');
