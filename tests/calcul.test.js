import test from 'node:test'
import assert from 'node:assert/strict'
import { calculer } from '../src/lib/calcul.js'
import { construirePlanning, froidSansNuit } from '../src/lib/planning.js'
import { nourrirPourObtenir } from '../src/lib/madre.js'
import { fmtDuree, lireNombre } from '../src/lib/format.js'
import { exemple, fusionner } from '../src/etat.js'

const proche = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`)
const base = exemple().recette
const cuisson = exemple().planning.cuisson
const plan = (extra = {}, recette = base) => construirePlanning({
  recette, res: calculer(recette), mode: 'veille', pret: new Date(2027, 0, 10, 12, 0),
  froidH: 12, rafraichi: 'court', cuisson, ...extra,
})

test('exemple : 500 g farine, 320 g eau, 160 g levain liquide', () => {
  const r = calculer(base)
  proche(r.peser.eau, 320); proche(r.peser.agent, 160)
  proche(r.farineTotale, 580); proche(r.eauTotale, 400)
  proche(r.hydratationReelle, 68.97); proche(r.sel, 11.6); proche(r.total, 991.6)
  assert.equal(r.avertissements.length, 0)
})
test('levain madre : 2/3 farine, 1/3 eau', () => {
  const r = calculer({ ...base, agent: 'madre' })
  proche(r.farineLevain, 100); proche(r.eauLevain, 50)
})
test('levure : rien à décomposer, le total tombe juste', () => {
  const r = calculer({ ...base, agent: 'fraiche' })
  proche(r.farineTotale, 500); proche(r.total, 500 + 320 + 5 + 10)
})
test('température d’eau : le bilan redonne la pâte visée, bornes respectées', () => {
  const r = calculer(base)
  proche(r.tPateObtenue, 25); assert.ok(r.tEau > 25 && r.tEau < 32)
  assert.equal(calculer({ ...base, tPiece: 10, tFarine: 5, tPate: 28 }).tEau, 40)
  assert.equal(calculer({ ...base, tPiece: 38, tFarine: 38, tPate: 20 }).tEau, 2)
})
test('avertissement si trop d’eau, et le conseil ramène au maximum', () => {
  const trop = { ...base, hydratation: 85 }
  const a = calculer(trop).avertissements[0]
  assert.equal(a.niveau, 'danger')
  const eau = Number(a.texte.match(/environ (\d+) g d'eau/)[1])
  const corrige = calculer({ ...trop, hydratation: (eau / 500) * 100 })
  assert.equal(corrige.avertissements.length, 0)
})
test('fermentation plus courte au chaud ou avec plus de ferment', () => {
  const t = (x) => calculer({ ...base, ...x }).temps.pointage
  assert.ok(t({ tPiece: 28 }) < t({})); assert.ok(t({ doses: { ...base.doses, liquide: 15 } }) > t({}))
})
test('planning : étapes contiguës, à rebours, terminées à l’heure voulue', () => {
  for (const mode of ['veille', 'jour']) for (const agent of ['liquide', 'madre', 'fraiche', 'seche']) for (const farine of ['t65', 'seigle']) {
    const e = plan({ mode }, { ...base, agent, farine })
    const suite = e.filter((x) => !x.parallele)
    assert.equal(+suite.at(-1).fin, +new Date(2027, 0, 10, 12, 0))
    for (let i = 1; i < suite.length; i++) assert.equal(+suite[i].debut, +suite[i - 1].fin)
    assert.equal(e.some((x) => x.id === 'levain'), ['liquide', 'madre'].includes(agent))
  }
})
test('planning exemple : enfournement 10:20, 220 °C à 10:40, sortie 11:00', () => {
  const h = Object.fromEntries(plan().map((x) => [x.id, x.debut.toTimeString().slice(0, 5)]))
  assert.equal(h.cuisson1, '10:20'); assert.equal(h.cuisson2, '10:40'); assert.equal(h.ressuage, '11:00')
  assert.equal(h.appret, '22:20'); assert.equal(h.prechauffage, '09:35')
  assert.ok(!plan().some((x) => x.nuit))
})
test('durée au froid proposée : aucune étape de nuit', () => {
  const p = { recette: base, res: calculer(base), mode: 'veille', pret: new Date(2027, 0, 10, 9, 0), froidH: 8, rafraichi: 'court', cuisson }
  assert.ok(construirePlanning(p).some((e) => e.nuit))
  const f = froidSansNuit(p)
  assert.ok(f !== null && !construirePlanning({ ...p, froidH: f }).some((e) => e.nuit))
})
test('nourrissage 1:1:0,5', () => {
  const q = nourrirPourObtenir(160, 50)
  proche(q.levain, 84); proche(q.farine, 84); proche(q.eau, 42); proche(q.total, 210)
})
test('formats et saisie française', () => {
  assert.equal(lireNombre('0,35'), 0.35); assert.equal(lireNombre('1 000'), 1000)
  assert.equal(lireNombre('abc'), null); assert.equal(lireNombre(''), null)
  assert.equal(fmtDuree(255), '4 h 15')
})
test('sauvegarde abîmée : retour aux valeurs par défaut', () => {
  const e = exemple()
  assert.deepEqual(fusionner(e, null), e)
  assert.equal(fusionner(e, { recette: { w: 'x', sel: 1.8 } }).recette.sel, 1.8)
  assert.equal(fusionner(e, { recette: { w: 'x' } }).recette.w, 220)
})
test('changer le poids de farine met tous les poids à l’échelle', () => {
  const a = calculer(base)
  for (const poidsFarine of [100, 750, 1000, 1500, 5000]) {
    const b = calculer({ ...base, poidsFarine })
    const k = poidsFarine / 500
    for (const c of ['farine', 'eau', 'agent', 'sel']) proche(b.peser[c], a.peser[c] * k)
    proche(b.total, a.total * k); proche(b.hydratationReelle, a.hydratationReelle); proche(b.tEau, a.tEau)
  }
})
