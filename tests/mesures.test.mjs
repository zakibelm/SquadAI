import test from 'node:test';
import assert from 'node:assert/strict';
import './outils.mjs';
const { mesurer, comparer } = await import('../moteur/finance.mjs');
const T = 'id,recue_le,premiere_reponse_utile_le,mal_traitee,minutes_humaines\n';
const P = { debut: '2026-11-02', fin: '2026-11-13', taux: 60 };

test('délai, oublis et jours ouvrables', () => {
  // Reçue le vendredi 6 : deux jours ouvrables plus tard, c'est le mardi 10.
  const r = mesurer(`${T}1,2026-11-06T09:00,2026-11-10T08:00,non,10\n2,2026-11-06T09:00,2026-11-10T10:00,oui,20\n3,2026-11-03T09:00,,non,0\n`, P);
  assert.equal(r.conditions.jours, 12); assert.equal(r.conditions.jours_ouvrables, 10);
  assert.equal(r.mesures.oublis.valeur, 66.7); assert.equal(r.mesures.erreurs.valeur, 33.3);
  assert.equal(r.mesures.temps_humain.valeur, 10); assert.equal(r.mesures.cout.valeur, 10);
});
test('un relevé douteux est refusé', () => {
  assert.throws(() => mesurer(`${T}1,2026-11-01T09:00,2026-11-02T09:00,non,1\n`, P), /hors de la période/);
  assert.throws(() => mesurer(`${T}1,2026-12-25T09:00,,non,1\n`, P), /hors de la période/);
  assert.throws(() => mesurer(`${T}1,2026-11-03T09:00,2026-11-02T09:00,non,1\n`, P), /Réponse avant la demande/);
  assert.throws(() => mesurer('id,recue_le\n1,x\n', P), /Colonne absente/);
});
test('une mesure à zéro au départ doit y rester', () => {
  const m = (v) => ({ mesures: Object.fromEntries(['delai', 'oublis', 'erreurs', 'temps_humain', 'cout'].map((k) => [k, { valeur: v, unite: 'u' }])) });
  const cibles = { delai: 50, oublis: 80, erreurs: 0, temps_humain: 30, cout: 'baisse' };
  assert.ok(comparer(m(0), m(0), cibles).every((x) => x.atteinte));
  assert.ok(comparer(m(0), m(1), cibles).every((x) => !x.atteinte));
});

