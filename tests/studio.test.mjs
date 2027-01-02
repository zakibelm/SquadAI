import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DEPOT, ecrire, racine } from './outils.mjs';
const windows = process.platform === 'win32', porte = path.join(racine, 'media.sock');
process.env.STUDIO_PORTE = porte;
const S = await import('../moteur/studio.mjs');
const { decider } = await import('../moteur/regles.mjs');
const d = (poste, outil, entree) => decider({ agent_type: poste, agent_id: 'a1', tool_name: outil, tool_input: entree, cwd: racine, permission_mode: 'manual' })?.decision ?? 'neutre';

test('studio : seules les actions prévues, avec des noms simples', () => {
  assert.deepEqual(S.demande('reel-1', 'rendre', ['final.mp4']).args, ['final.mp4']);
  assert.ok(S.demande('reel-1', 'voix', ['t.txt', 'v.wav']) && S.demande('reel-1', 'voix', ['t.txt', 'v.wav', 'ar']));
  for (const [n, a, x] of [['../mandats', 'rendre', ['a.mp4']], ['r', 'rendre', ['../a.mp4']], ['r', 'rendre', ['-y.mp4']], ['r', 'rendre', []], ['r', 'rendre', ['a.mp4', 'b.mp4']], ['r', 'incruster', ['a.mp4', "s:x='.srt", 'b.mp4']], ['r', 'ffmpeg', ['a.mp4']], ['r', 'toString', []], ['r', 'voix', ['t.txt', 'v.wav', 'xx']], ['r', 'rendre', [{}]], ['r', 'effet', ['../x']], ['r', 'effet', ['-o']], ['r', 'son', ['a b', 's.wav']], ['r', 'musique', ['calm-tech', 'f.mp3', '0']], ['r', 'modele', ['autre', 'd.json', 'f.mp4']]]) assert.throws(() => S.demande(n, a, x), undefined, `${n} ${a} ${x}`);
});

test('studio : Léo écrit du texte, et lui seul', () => {
  const w = (p, f) => d(p, 'Write', { file_path: path.join(racine, f) });
  for (const f of ['studio/r/index.html', 'studio/r/texte.txt', 'studio/r/compositions/a.html']) assert.equal(w('leo', f), 'allow', f);
  for (const f of ['studio/x.html', 'studio/r/v.mp4', 'studio/r/run.sh', 'studio/r/.npmrc', 'studio/r/.a/b.json', 'studio/MAJ/a.txt']) assert.equal(w('leo', f), 'deny', f);
  for (const p of ['maya', 'nadia', 'camille']) assert.equal(w(p, 'studio/r/index.html'), 'deny', p);
  const sh = (p, c) => d(p, 'Bash', { command: c });
  assert.equal(sh('leo', 'node z12.mjs studio r rendre final.mp4'), 'allow');
  assert.equal(sh('maya', 'node z12.mjs studio r rendre final.mp4'), 'deny');
  assert.equal(sh('leo', 'ffmpeg -i a b'), 'deny');
  assert.equal(sh('nadia', 'cp x studio/r/index.html'), 'deny');
});

test('studio : le lecteur ne sort pas du dossier', { skip: windows }, () => {
  ecrire('studio/r/a.mp4', 'film'); ecrire('studio/r/index.html', 'x');
  assert.equal(S.media('r', 'a.mp4').type, 'video/mp4');
  assert.deepEqual(S.lister()[0].fichiers.map((x) => x.nom), ['a.mp4']);
  ecrire('secret.png', 'x'); fs.symlinkSync(path.join(racine, 'secret.png'), path.join(racine, 'studio/r/lien.png'));
  for (const [n, x] of [['r', 'lien.png'], ['r', '../../secret.png'], ['r', 'index.html'], ['..', 'secret.png'], ['r', undefined]]) assert.throws(() => S.media(n, x), undefined, String(x));
});

test('studio : la demande traverse la porte et rend la sortie ou l\'erreur', { skip: windows }, async () => {
  const faux = path.join(racine, 'media.sh');
  fs.writeFileSync(faux, '#!/bin/sh\necho "$@" >> "$Z12_RACINE/appels.log"\n[ "$1" = transcrire ] && { echo "modèle absent"; exit 2; }\necho "@hf-progress bruit"; echo "fait $1"\n', { mode: 0o755 });
  ecrire('gsap.min.js', 'gsap');
  const serveur = net.createServer((s) => { const p = spawn(process.execPath, [path.join(DEPOT, 'outils/media/service.mjs')], { env: { ...process.env, MEDIA_COMMANDE: faux, MEDIA_GSAP: path.join(racine, 'gsap.min.js') }, stdio: ['pipe', 'pipe', 'inherit'] }); s.pipe(p.stdin); p.stdout.pipe(s); });
  await new Promise((ok) => serveur.listen(porte, ok));
  try {
    assert.equal(await S.produire('r', 'rendre', ['final.mp4']), 'fait hyperframes\nfait ffprobe');
    assert.ok(fs.existsSync(path.join(racine, 'studio/r/gsap.min.js')));
    await assert.rejects(S.produire('r', 'transcrire', ['a.mp4', 's.srt']), /modèle absent/);
    assert.match(fs.readFileSync(path.join(racine, 'appels.log'), 'utf8'), /hyperframes render \. -o final\.mp4 --quiet/);
  } finally { serveur.close(); }
  await assert.rejects(S.produire('r', 'rendre', ['b.mp4']), /ne répond pas/);
});

test('studio : effets cherchés, posés sans écraser, et jamais hors du projet', { skip: windows }, async () => {
  const base = path.join(racine, 'base'), effet = { nom: 'compteur', genre: 'composant', titre: 'Count', description: 'stat counter', mots: ['stats'], page: 'compositions/compteur.html', id: 'compteur', duree: 3, format: null, variables: [{ id: 'fin', type: 'number', defaut: 100 }] };
  ecrire('base/effets/catalogue.json', JSON.stringify([effet, { ...effet, nom: 'casse', rendu: false }])); ecrire('base/effets/compteur/compositions/compteur.html', 'neuf'); ecrire('studio/r/compositions/autre.html', 'x');
  const servir = (action, ...args) => new Promise((ok) => { const p = spawn(process.execPath, [path.join(DEPOT, 'outils/media/service.mjs')], { env: { ...process.env, MEDIA_BASE: base, MEDIA_COMMANDE: '/bin/false' } }); let s = ''; p.stdout.on('data', (x) => { s += x; }); p.on('close', () => ok(JSON.parse(s))); p.stdin.end(`${JSON.stringify({ nom: 'r', action, args })}\n`); });
  assert.match((await servir('effets', 'stats')).sortie, /^1 effets\ncompteur/);
  assert.match((await servir('effet', 'compteur')).sortie, /data-composition-src="compositions\/compteur\.html"/);
  ecrire('studio/r/compositions/compteur.html', 'modifié par Léo');
  assert.match((await servir('effet', 'compteur')).sortie, /laissés tels quels : 1/);
  assert.equal(fs.readFileSync(path.join(racine, 'studio/r/compositions/compteur.html'), 'utf8'), 'modifié par Léo');
  assert.equal((await servir('effet', 'casse')).ok, false);
  const ailleurs = path.join(racine, 'ailleurs'); fs.mkdirSync(ailleurs); fs.rmSync(path.join(racine, 'studio/r/compositions'), { recursive: true }); fs.symlinkSync(ailleurs, path.join(racine, 'studio/r/compositions'));
  assert.equal((await servir('effet', 'compteur')).ok, false); assert.deepEqual(fs.readdirSync(ailleurs), []);
});
