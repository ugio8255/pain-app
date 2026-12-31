import test from 'node:test'
import assert from 'node:assert/strict'
import { AGENTS, ajusterBase, calculer, choisirAgent, conseilLevure, corrigerApresMesure, decomposerLevain, FARINES, pctDepuisGrammes, reglageCuisson } from '../src/lib/calcul.js'
import { CUISSONS, FORMES, PATE, PETRISSAGES, SEL } from '../src/lib/reperes.js'
import { CONFIANCE, SOURCES, VALEURS } from '../src/lib/sources.js'
import { construirePlanning, froidSansNuit } from '../src/lib/planning.js'
import { nourrirPourObtenir } from '../src/lib/madre.js'
import { fmtDuree, lireNombre } from '../src/lib/format.js'
import { charger, defauts, enregistrer, exemple, fusionner, migrerV1, remettreDefauts, reparer } from '../src/etat.js'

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
test('eau : exemple de contrôle, base 60, pièce 22, farine 20, sans levain = 18', () => {
  const r = calculer({ ...std, agent: 'fraiche', bases: { ...std.bases, main: 60 }, tPiece: 22, tFarine: 20 })
  proche(r.tEau, 18); proche(r.base, 60); proche(r.effetLevain, 0)
})
test('eau : les termes affichés redonnent le résultat', () => {
  for (const agent of Object.keys(AGENTS)) for (const tPate of [22, 24, 26]) for (const tLevain of [5, 21, 30]) {
    const r = calculer({ ...std, agent, tPate, tLevain })
    proche(70 + r.ajoutVisee + r.ajoutLevain, r.base)
    proche(r.base - 21 - 20 - r.poidsLevain * tLevain, r.tEauIdeale)
    proche(70 + r.ajoutVisee - 41 + r.effetLevain, r.tEauIdeale)
  }
})
test('correction après mesure : trop froide, trop chaude, juste, bornée', () => {
  for (const agent of ['liquide', 'fraiche']) {
    const r = { ...std, agent }
    const res = calculer(r)
    const k = (t) => corrigerApresMesure(r, res, t)
    assert.equal(k(22).sens, 'froide'); proche(k(22).base, 76); assert.ok(k(22).tEau > res.tEau + 5.9)
    assert.equal(k(26).sens, 'chaude'); proche(k(26).base, 64); assert.ok(k(26).tEau < res.tEau - 5.9)
    assert.equal(k(24).sens, 'juste'); proche(k(24).base, 70)
    assert.equal(k(12).base, 85); assert.ok(k(12).bornee)
  }
})
test('eau inhabituelle : signalée, jamais bloquée', () => {
  const r = (t) => calculer({ ...std, agent: 'fraiche', tPiece: t, tFarine: t })
  assert.deepEqual(r(16).avertissements.map((a) => a.titre), ['Eau inhabituellement chaude']); proche(r(16).tEau, 38)
  assert.deepEqual(r(32).avertissements.map((a) => a.titre), ['Eau inhabituellement froide']); proche(r(32).tEau, 6)
  assert.deepEqual(r(21).avertissements, [])
})
test('mélange : pourcentages, poids et total', () => {
  for (const agent of Object.keys(AGENTS)) for (const part2 of [1, 20, 50]) for (const dose of [AGENTS[agent].min, AGENTS[agent].max]) for (const entree of ['farine', 'pate']) {
    const x = { ...std, agent, part2, entree, doses: { ...std.doses, [agent]: dose } }
    const seul = calculer(x)
    const r = calculer({ ...x, melange: true })
    const [a, b] = r.melange.farines
    assert.equal(a.pct + b.pct, 100)
    proche(a.total + b.total, r.farineTotale); proche(b.total, (r.farineTotale * part2) / 100)
    proche(a.peser + b.peser, r.peser.farine); assert.ok(a.peser > 0 && b.peser > 0)
    // Le mélange ne change ni les doses, ni les pourcentages, ni l'eau, ni les temps, ni la cuisson.
    for (const c of ['peser', 'pct', 'total', 'tEau', 'temps', 'cuisson']) assert.deepEqual(r[c], seul[c])
  }
})
test('mélange : W estimé seulement si les deux W sont connus', () => {
  const w = (x) => calculer({ ...std, melange: true, ...x }).melange.w
  assert.equal(w({}), null); assert.equal(w({ wConnu1: 220 }), null); assert.equal(w({ wConnu2: 180 }), null)
  proche(w({ wConnu1: 220, wConnu2: 180 }), 212); proche(w({ wConnu1: 300, wConnu2: 200, part2: 50 }), 250)
  assert.equal(w({ wConnu1: 220, wConnu2: 180, farine2: 'seigle' }), null)
})
test('mélange : hydratation en fourchette pondérée', () => {
  const c = (x) => calculer({ ...std, melange: true, ...x }).hydraConseil
  proche(c({ farine2: 't150' }).min, 68 * 0.8 + 77 * 0.2); proche(c({ farine2: 't150' }).max, 80 * 0.8 + 92 * 0.2)
  assert.equal(c({ farine2: 'seigle' }), null)
})
test('une seule farine : les réglages du mélange sont sans effet', () => {
  assert.equal(std.melange, false); assert.equal(calculer(std).melange, null)
  const autre = calculer({ ...std, farine2: 'seigle', part2: 50, wConnu1: 300, wConnu2: 90 })
  assert.deepEqual(autre, calculer(std))
})
test('sauvegarde sans mélange, ou mélange abîmé', () => {
  const { melange, farine2, part2, wConnu1, wConnu2, ...ancienne } = std
  assert.deepEqual(reparer({ recette: ancienne }).recette, std)
  const r = reparer({ recette: { ...std, farine: 't80', farine2: 't80', part2: 90, wConnu1: 9999 } }).recette
  assert.equal(r.farine2, 't65'); assert.equal(r.part2, 50); assert.equal(r.wConnu1, 420); assert.equal(r.wConnu2, 0)
})
test('doses, coefficients et valeurs par défaut figés', () => {
  assert.deepEqual(std.doses, { liquide: 20, madre: 20, fraiche: 2, seche: 0.67 })
  assert.deepEqual(std.bases, { main: 70, robot: 65, petrin: 58, intensif: 54 })
  assert.deepEqual([std.hydratation, std.sel, std.w, std.tPiece, std.tFarine, std.tLevain, std.tPate], [69, 2, 220, 21, 20, 21, 24])
  assert.deepEqual(PATE, { defaut: 24, min: 23, max: 25 }); assert.deepEqual(SEL, { defaut: 2, min: 1.8, max: 2.2 })
  assert.deepEqual(Object.values(FARINES).map((f) => f.w), [200, 190, 220, 210, 190, 180, 260, 240, 350, 160, null, null])
  assert.equal(Object.keys(PETRISSAGES).length, 4)
})
test('levure fraîche : fourchette selon le pétrissage', () => {
  const c = (petrissage) => conseilLevure({ ...std, agent: 'fraiche', petrissage })
  const attendu = { main: [1, 1.3, 1.15], robot: [1, 1.3, 1.15], petrin: [1.5, 1.8, 1.65], intensif: [1.8, 2.2, 2] }
  for (const [p, [min, max, milieu]] of Object.entries(attendu)) assert.deepEqual(c(p), { min, max, bas: min, milieu })
  assert.equal(conseilLevure(std), null); assert.equal(conseilLevure({ ...std, agent: 'madre' }), null)
})
test('levure sèche instantanée : fourchette de la fraîche ÷ 3', () => {
  for (const petrissage of Object.keys(PETRISSAGES)) {
    const f = conseilLevure({ ...std, agent: 'fraiche', petrissage })
    const s = conseilLevure({ ...std, agent: 'seche', petrissage })
    proche(s.min, f.min / 3, 1e-9); proche(s.max, f.max / 3, 1e-9); proche(s.bas, f.bas / 3); proche(s.milieu, f.milieu / 3)
  }
})
test('levure : le réglage ne suit jamais le pétrissage', () => {
  for (const agent of ['fraiche', 'seche']) for (const petrissage of Object.keys(PETRISSAGES)) {
    const r = { ...std, agent, petrissage }
    const avant = structuredClone(r)
    assert.equal(calculer(r).pct.agent, std.doses[agent]); assert.deepEqual(r, avant)
    assert.deepEqual(reparer({ recette: r }).recette, r)
  }
})
test('choix d’une levure : milieu de la fourchette du pétrissage en cours', () => {
  const attendu = { main: [1.15, 0.38], robot: [1.15, 0.38], petrin: [1.65, 0.55], intensif: [2, 0.67] }
  for (const [petrissage, [fraiche, seche]] of Object.entries(attendu)) for (const [agent, dose] of Object.entries({ fraiche, seche })) {
    const r = { ...std, petrissage }
    assert.deepEqual({ ...r, ...choisirAgent(r, agent) }, { ...r, agent, doses: { ...r.doses, [agent]: dose } })
  }
  // Un levain garde sa dose.
  const l = { ...std, agent: 'fraiche', doses: { ...std.doses, madre: 18 } }
  assert.deepEqual(choisirAgent(l, 'madre'), { agent: 'madre' })
})
test('retour aux valeurs par défaut, puis rechargement : tout le calculateur est remis', () => {
  const stock = new Map()
  globalThis.localStorage = { getItem: (k) => stock.get(k) ?? null, setItem: (k, v) => stock.set(k, v) }
  try {
    const e = exemple()
    const recette = {
      ...std, ...choisirAgent({ ...std, petrissage: 'intensif' }, 'seche'), petrissage: 'intensif', bases: { ...std.bases, main: 60 },
      entree: 'pate', poidsFarine: 900, poidsPate: 1200, pain: 'mie', farine: 't150', w: 300, melange: true, farine2: 'seigle', part2: 40, wConnu1: 200, wConnu2: 100,
      hydratation: 60, sel: 1.8, tPiece: 25, tFarine: 24, tLevain: 10, tPate: 25, pousseAuto: false, tPousse: 27, forme: 'baguette', pieces: 4,
    }
    const madre = { ...e.madre, reserve: 80 }
    enregistrer({ ...e, recette, madre })
    const avant = charger()
    assert.deepEqual(avant.recette, recette)
    enregistrer(remettreDefauts(avant))
    const apres = charger()
    assert.deepEqual(apres.recette, std)
    assert.deepEqual([apres.recette.agent, apres.recette.petrissage], ['liquide', 'main'])
    assert.deepEqual(apres.madre, madre)
  } finally { delete globalThis.localStorage }
})
