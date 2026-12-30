import test from 'node:test'
import assert from 'node:assert/strict'
import { AGENTS, ajusterBase, calculer, decomposerLevain, FARINES, pctDepuisGrammes, reglageCuisson } from '../src/lib/calcul.js'
import { CUISSONS, FORMES } from '../src/lib/reperes.js'
import { CONFIANCE, SOURCES, VALEURS } from '../src/lib/sources.js'
import { construirePlanning, froidSansNuit } from '../src/lib/planning.js'
import { nourrirPourObtenir } from '../src/lib/madre.js'
import { fmtDuree, lireNombre } from '../src/lib/format.js'
import { defauts, exemple, fusionner, migrerV1, reparer } from '../src/etat.js'

const proche = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`)
const un = (x) => Math.round(x * 10) / 10
const std = defauts()
// Cas chiffré : 500 g de farine, 320 g d'eau, 160 g de levain à 100 %, 10 g de sel.
const base = {
  ...std, poidsFarine: 580, hydratation: (400 / 580) * 100, sel: (10 / 580) * 100,
  doses: { ...std.doses, liquide: (160 / 580) * 100 },
}
const somme = (r) => r.peser.farine + r.peser.eau + r.peser.agent + r.peser.sel
const cuisson = { t1: 220, m1: 15, t2: 175, m2: 30, prechauffage: 45, ressuage: 60 }
const plan = (extra = {}, recette = base) => construirePlanning({
  recette, res: calculer(recette), mode: 'veille', pret: new Date(2027, 0, 10, 12, 0),
  froidH: 12, rafraichi: 'court', cuisson, ...extra,
})

test('cas chiffré : 500 g farine, 320 g eau, 160 g levain liquide, 10 g sel', () => {
  const r = calculer(base)
  proche(r.peser.farine, 500); proche(r.peser.eau, 320); proche(r.peser.agent, 160); proche(r.peser.sel, 10)
  proche(r.farineTotale, 580); proche(r.eauTotale, 400); proche(r.total, 990)
  assert.equal(un(r.hydratationReelle), 69); assert.equal(un(r.pct.agent), 27.6); assert.equal(un(r.pct.sel), 1.7)
  assert.deepEqual(exemple().recette, std) // l'application s'ouvre sur les valeurs par défaut
})
test('levain madre à 50 % : 160 g = 107 g + 53 g ; 150 g = 100 g + 50 g', () => {
  const d = decomposerLevain(160, 50)
  assert.equal(Math.round(d.farine), 107); assert.equal(Math.round(d.eau), 53)
  assert.deepEqual(decomposerLevain(150, 50), { farine: 100, eau: 50 })
  const r = calculer({ ...std, agent: 'madre', poidsFarine: 800 })
  proche(r.peser.agent, 160); proche(r.farineLevain, 106.67); proche(r.eauLevain, 53.33)
})
test('mode pâte : les ingrédients font exactement le poids demandé', () => {
  for (const agent of Object.keys(AGENTS)) for (const poidsPate of [150, 800, 9000]) for (const hydratation of [45, 69, 110]) {
    const r = calculer({ ...std, agent, entree: 'pate', poidsPate, hydratation })
    proche(somme(r), poidsPate); proche(r.total, poidsPate)
    proche((r.eauTotale / r.farineTotale) * 100, hydratation)
  }
  assert.ok(calculer({ ...std, entree: 'pate', poidsPate: 800 }).farineTotale < 480)
})
test('recalcul complet à 300, 500 et 1 000 g de farine, et aux bornes', () => {
  for (const agent of Object.keys(AGENTS)) {
    const a = calculer({ ...std, agent })
    for (const poidsFarine of [100, 300, 500, 1000, 5000]) {
      const b = calculer({ ...std, agent, poidsFarine })
      const k = poidsFarine / 500
      proche(b.farineTotale, poidsFarine)
      for (const c of ['farine', 'eau', 'agent', 'sel']) proche(b.peser[c], a.peser[c] * k)
      proche(somme(b), b.total); proche(b.total, a.total * k); proche(b.tEau, a.tEau)
      proche(b.poidsPiece, a.poidsPiece * k)
    }
  }
})
test('aucune quantité négative aux bornes de saisie', () => {
  for (const [agent, a] of Object.entries(AGENTS)) for (const d of [a.min, a.max]) {
    const r = calculer({ ...std, agent, hydratation: 45, doses: { ...std.doses, [agent]: d } })
    assert.ok(Object.values(r.peser).every((g) => g > 0))
  }
})
test('saisie en grammes : retombe sur le poids tapé, dans les deux modes', () => {
  for (const entree of ['farine', 'pate']) for (const agent of Object.keys(AGENTS)) {
    const r = { ...std, entree, agent }
    const res = calculer(r)
    const appliquer = {
      eau: (p) => ({ hydratation: p }), sel: (p) => ({ sel: p }), agent: (p) => ({ doses: { ...r.doses, [agent]: p } }),
    }
    for (const [champ, f] of Object.entries(appliquer)) {
      const g = res.peser[champ] * 1.1
      const apres = calculer({ ...r, ...f(pctDepuisGrammes(r, res, champ, g)) })
      proche(apres.peser[champ], g)
      if (entree === 'pate') proche(apres.total, r.poidsPate)
    }
  }
})
test('hydratation conseillée selon le pain et la farine', () => {
  const c = (x) => calculer({ ...std, ...x }).hydraConseil
  assert.deepEqual(c({}).depart, [68, 70])
  assert.deepEqual([c({ pain: 'campagne' }).min, c({ pain: 'campagne' }).max], [65, 72])
  proche(c({ pain: 'campagne', farine: 't150' }).min, 71.5); proche(c({ pain: 'campagne', farine: 't150' }).max, 82.8)
  assert.equal(c({ farine: 'seigle' }), null)
})
test('avertissements : farine faible trop hydratée, farine forte acceptée', () => {
  const titres = (x) => calculer({ ...std, ...x }).avertissements.map((a) => a.titre)
  assert.deepEqual(titres({}), [])
  assert.ok(titres({ hydratation: 78 }).includes('Beaucoup d’eau pour cette farine'))
  assert.deepEqual(titres({ hydratation: 78, farine: 'manitoba', w: 350 }), [])
  assert.ok(titres({ hydratation: 70, w: 130 }).includes('Farine faible'))
  assert.deepEqual(calculer(base).avertissements.map((a) => a.niveau), ['info'])
})
test('température d’eau : trois facteurs, levain selon son poids, bornes', () => {
  const robot = { ...std, petrissage: 'robot', agent: 'fraiche' }
  const r = calculer(robot)
  proche(r.base, 65); proche(r.tEau, 65 - 41); proche(r.tPateObtenue, 24)
  proche(calculer({ ...robot, tPate: 25 }).base, 68)
  // 80 g de farine et 80 g d'eau de levain face à 320 g d'eau.
  const l = calculer(base)
  const k = (80 * 1.8 + 80 * 4.18) / (320 * 4.18)
  proche(l.poidsLevain, k); proche(l.tEau, 70 - 41 + k * (70 / 3 - 21)); proche(l.tPateObtenue, 24)
  // Levain déjà à la température du mélange : aucun effet ; plus froid : eau plus chaude.
  proche(calculer({ ...base, tLevain: 70 / 3 }).tEau, 29)
  assert.ok(calculer({ ...base, tLevain: 5 }).tEau > l.tEau)
  // Presque pas de levain : on rejoint la formule à trois facteurs.
  assert.ok(Math.abs(calculer({ ...base, doses: { ...base.doses, liquide: 2 } }).tEau - 29) < 0.1)
  assert.equal(calculer({ ...std, tPiece: 5, tFarine: 5, tLevain: 5 }).tEau, 40)
  assert.equal(calculer({ ...std, tPiece: 38, tFarine: 38, tLevain: 38 }).tEau, 2)
})
test('base corrigée de 3 × l’écart', () => {
  assert.equal(ajusterBase(58, 24, 22), 64); assert.equal(ajusterBase(58, 24, 26), 52)
})
test('pointage : fourchettes du tableau, madre jamais plus court', () => {
  const t = (x) => calculer({ ...std, ...x }).temps
  const h = { 20: [360, 420], 22: [300, 360], 24: [240, 300], 26: [210, 270], 28: [180, 225] }
  for (const [tPiece, f] of Object.entries(h)) assert.deepEqual(t({ tPiece: Number(tPiece) }).pointage, f)
  assert.deepEqual(t({ tPiece: 20, doses: { ...std.doses, liquide: 5 } }).pointage, [720, 840])
  assert.deepEqual(t({ tPiece: 24, agent: 'fraiche' }).pointage, [60, 90])
  assert.deepEqual(t({ tPiece: 17, agent: 'fraiche' }).pointage, [180, 240])
  const m = t({ tPiece: 20, agent: 'madre' })
  assert.equal(m.plan.pointage, 420); assert.ok(m.plan.pointage > 255)
  assert.ok(t({ tPiece: 15 }).notes.length)
  assert.deepEqual(t({ tPiece: 20, pousseAuto: false, tPousse: 24 }).pointage, [240, 300])
})
test('cuisson selon le poids de la pièce et la forme', () => {
  const c = (x) => calculer({ ...std, entree: 'pate', ...x }).cuisson
  assert.equal(c({ poidsPate: 990 }).reperes[0].nom, 'Miche 1 kg')
  assert.equal(c({ poidsPate: 990, pieces: 2 }).reperes[0].nom, 'Boule 500 g')
  assert.deepEqual(c({ poidsPate: 620 }).reperes.map((x) => x.poids), [500, 750])
  assert.ok(c({ poidsPate: 1500 }).tropGros); assert.ok(!c({ poidsPate: 1500, pieces: 2 }).tropGros)
  assert.ok(c({ poidsPate: 400, forme: 'baguette' }).horsReperes)
  assert.deepEqual(c({ pain: 'mie' }).coeur, [93, 95])
  for (const forme of Object.keys(FORMES)) for (const poidsPate of [150, 300, 700, 1000]) assert.ok(c({ forme, poidsPate }).reperes.length)
  for (const x of Object.values(CUISSONS).flat()) {
    const g = reglageCuisson(x)
    assert.ok(g.m1 + g.m2 >= x.m[0] && g.m1 + g.m2 <= x.m[1])
  }
})
test('migration : les réglages de la version 1 gardent les mêmes pesées', () => {
  const v1 = { recette: { agent: 'madre', doses: { liquide: 32, madre: 30, fraiche: 1, seche: 0.35 }, farine: 't55', w: 190, poidsFarine: 1000, hydratation: 65, sel: 2, tPiece: 20, tFarine: 20, tPate: 25, petrissage: 'robot' }, madre: { besoin: 77 } }
  const e = reparer(migrerV1(v1))
  const r = calculer(e.recette)
  proche(r.peser.farine, 1000); proche(r.peser.eau, 650); proche(r.peser.agent, 300); proche(r.peser.sel, 24)
  assert.equal(e.madre.besoin, 77)
  assert.equal(migrerV1(null), null)
  const p = calculer(reparer(migrerV1({ recette: {} })).recette).peser
  proche(p.farine, 500); proche(p.eau, 320); proche(p.agent, 160)
})
test('sauvegarde hors limites : ramenée dans les bornes', () => {
  const r = reparer({ recette: { agent: 'zzz', forme: 'toString', entree: 3, poidsPate: 1e9, hydratation: -5, pieces: 0, doses: { liquide: 900 } } }).recette
  assert.equal(r.agent, 'liquide'); assert.equal(r.forme, 'boule'); assert.equal(r.entree, 'farine')
  assert.equal(r.poidsPate, 9000); assert.equal(r.hydratation, 45); assert.equal(r.pieces, 1); assert.equal(r.doses.liquide, 70)
})
test('aide : chaque valeur a un degré de confiance et des sources connues', () => {
  for (const v of Object.values(VALEURS).flat()) {
    assert.ok(CONFIANCE[v.confiance], v.nom); assert.ok(v.sources.every((s) => SOURCES[s]), v.nom)
    if (v.confiance !== 'estimation') assert.ok(v.sources.some((s) => SOURCES[s].lue !== false), v.nom)
  }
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
test('planning exemple : enfournement 10:15, 175 °C à 10:30, sortie 11:00', () => {
  const h = Object.fromEntries(plan().map((x) => [x.id, x.debut.toTimeString().slice(0, 5)]))
  assert.equal(h.cuisson1, '10:15'); assert.equal(h.cuisson2, '10:30'); assert.equal(h.ressuage, '11:00')
  assert.equal(h.appret, '22:15'); assert.equal(h.prechauffage, '09:30')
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
test('planning par défaut : cuisson sourcée à une seule température', () => {
  const c = exemple().planning.cuisson
  assert.deepEqual([c.t1, c.m1, c.m2], [225, 43, 0])
  const e = plan({ cuisson: c }, std)
  assert.ok(!e.some((x) => x.id === 'cuisson2'))
  assert.match(e.find((x) => x.id === 'cuisson1').texte, /96-98 °C à cœur/)
})
test('anciens moules enregistrés : conservés tels quels à la sauvegarde', () => {
  const creations = { moules: [{ id: 'a', nom: 'Cube', forme: 'cube', longueur: 16.3, couvercle: true }], reglages: { x: 1 } }
  const r = reparer({ onglet: 'creations', recette: std, creations })
  assert.deepEqual(r.creations, creations); assert.deepEqual(reparer(JSON.parse(JSON.stringify(r))).creations, creations)
  assert.ok(!('creations' in exemple()) && !('creations' in reparer({ recette: std })))
})
