#!/usr/bin/env node
// À lancer par l'administrateur du serveur : accepte, liste ou retire un appareil qui peut signer.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { clePublique, codeAppareil, lireAppareils } from './signature.mjs';

const dossier = process.env.ATELIER_DOSSIER ?? path.join(os.homedir(), '.atelier'), fichier = process.env.ATELIER_APPAREILS ?? path.join(dossier, 'appareils.json');
const [commande, code] = process.argv.slice(2), simple = (c) => String(c ?? '').toLowerCase().replace(/[^0-9a-f]/g, '');
const ecrire = (l) => { const t = `${fichier}.tmp`; fs.writeFileSync(t, JSON.stringify(l, null, 2), { mode: 0o644 }); fs.renameSync(t, fichier); };
const fin = (m) => { console.error(m); process.exit(1); };
const acceptes = lireAppareils(fichier);

if (commande === 'liste') console.log(acceptes.map((a) => `${codeAppareil(a)}  ${a.nom}`).join('\n') || 'Aucun appareil accepté.');
else if (commande === 'accepter') {
  const a = simple(code).length === 20 && lireAppareils(path.join(dossier, 'demandes-appareils.json')).find((x) => simple(codeAppareil(x)) === simple(code));
  if (!a) fin('Aucune demande avec ce code. Recopie le code complet affiché dans l\'atelier.');
  clePublique(a.cle, a.alg);
  ecrire([...acceptes.filter((x) => x.id !== a.id), { id: a.id, cle: a.cle, alg: a.alg, nom: String(a.nom).replace(/[^\p{L}\p{N} .,()-]/gu, '').slice(0, 60) }]);
  console.log('Appareil accepté. Retourne dans l\'atelier et connecte-toi.');
} else if (commande === 'retirer') {
  const reste = acceptes.filter((x) => simple(codeAppareil(x)) !== simple(code));
  if (reste.length === acceptes.length) fin('Aucun appareil accepté avec ce code.');
  ecrire(reste); console.log('Appareil retiré. Ses connexions sont fermées.');
} else fin('Usage : appareil.mjs liste | accepter <code> | retirer <code>');
