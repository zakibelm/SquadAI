// Clés d'accès (WebAuthn) : connexion et signature par empreinte, visage ou NIP.
// Le serveur ne garde que des clés publiques : rien ici ne permet de signer à la place de Zaki.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { Refus, refuser } from '../moteur/commun.mjs';

export const b64 = (b) => Buffer.from(b).toString('base64url');
const lireB64 = (t, nom) => (typeof t === 'string' && /^[\w-]+$/.test(t) ? Buffer.from(t, 'base64url') : refuser(`Signature incomplète : ${nom}.`));
const sha = (b) => crypto.createHash('sha256').update(b).digest();
const TYPES = { '-7': 'ec', '-257': 'rsa', '-8': 'ed25519' };

export function clePublique(cle, alg) {
  let k; try { k = crypto.createPublicKey({ key: Buffer.from(cle, 'base64url'), format: 'der', type: 'spki' }); } catch { refuser('Clé publique illisible.'); }
  if (!TYPES[alg] || k.asymmetricKeyType !== TYPES[alg]) refuser('Type de clé non pris en charge.');
  if (k.asymmetricKeyType === 'ec' && k.asymmetricKeyDetails.namedCurve !== 'prime256v1') refuser('Type de clé non pris en charge.');
  if (k.asymmetricKeyType === 'rsa' && k.asymmetricKeyDetails.modulusLength < 2048) refuser('Clé trop courte.');
  return k;
}

// Le code que Zaki compare avant d'accepter un appareil : il dépend de toute la clé.
export const codeAppareil = (a) => sha(JSON.stringify([a.id, a.cle, a.alg])).toString('hex').slice(0, 20).replace(/(.{4})(?=.)/g, '$1-');

export function lireAppareils(fichier) {
  if (!fs.existsSync(fichier)) return [];
  const l = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  return Array.isArray(l) ? l : [];
}

export function verifierSignature(appareils, r, { defi, origine }) {
  const a = appareils.find((x) => x.id === r?.id) ?? refuser('Cet appareil n\'est pas accepté.');
  const donnees = lireB64(r.authenticatorData, 'authenticatorData'), client = lireB64(r.clientDataJSON, 'clientDataJSON'), signature = lireB64(r.signature, 'signature');
  let c; try { c = JSON.parse(client.toString('utf8')); } catch { refuser('Signature illisible.'); }
  if (c.type !== 'webauthn.get' || c.challenge !== defi || c.origin !== origine || c.crossOrigin === true) refuser('Cette signature vise une autre demande ou un autre site.');
  if (donnees.length < 37 || !donnees.subarray(0, 32).equals(sha(new URL(origine).hostname))) refuser('Cette signature vise un autre site.');
  // Présence (1) et vérification de la personne (4) : un simple clic ne suffit pas.
  if ((donnees[32] & 5) !== 5) refuser('L\'appareil n\'a pas vérifié ton identité : empreinte, visage ou NIP requis.');
  const signe = Buffer.concat([donnees, sha(client)]);
  const ok = crypto.verify(a.alg === -8 ? null : 'sha256', signe, clePublique(a.cle, a.alg), signature);
  if (!ok) refuser('Signature invalide.');
  return a;
}

// Un défi sert une seule fois, pour un seul but et un seul contenu.
export class Defis {
  #m = new Map();
  constructor(dureeMs = 5 * 60e3) { this.dureeMs = dureeMs; }
  creer(but, contenu = '') {
    const t = Date.now();
    for (const [k, v] of this.#m) if (v.fin < t) this.#m.delete(k);
    if (this.#m.size >= 200) this.#m.delete(this.#m.keys().next().value);
    const defi = b64(crypto.randomBytes(32));
    this.#m.set(defi, { but, contenu, fin: t + this.dureeMs });
    return defi;
  }
  prendre(defi, but, contenu = '') {
    const d = this.#m.get(defi); this.#m.delete(defi);
    if (!d || d.but !== but || d.fin < Date.now()) refuser('Demande expirée. Recommence.');
    if (d.contenu !== contenu) refuser('Le contenu a changé depuis l\'affichage. Relis-le, puis signe de nouveau.');
  }
}
export { Refus };
