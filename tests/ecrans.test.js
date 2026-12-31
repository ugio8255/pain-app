// Rendu des écrans en HTML, pour vérifier ce que l'utilisateur lit vraiment.
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { calculer } from '../src/lib/calcul.js'
import { defauts, exemple } from '../src/etat.js'

let vite, Aide, Calculateur, Choix, Levure, Madre, Planning
before(async () => {
  vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
  const ecran = async (nom) => (await vite.ssrLoadModule(`/src/ecrans/${nom}.jsx`)).default
  Aide = await ecran('Aide'); Calculateur = await ecran('Calculateur'); Planning = await ecran('Planning'); Madre = await ecran('Madre')
  Choix = (await vite.ssrLoadModule('/src/champs.jsx')).Choix
  Levure = (await vite.ssrLoadModule('/src/ecrans/Calculateur.jsx')).Levure
})
after(() => vite.close())

const texte = (Ecran, props = {}) => renderToStaticMarkup(createElement(Ecran, props))
  .replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/[\s\u00a0\u202f]+/g, ' ')
const ecranDe = (Ecran, x = {}) => {
  const recette = { ...defauts(), ...x }
  return texte(Ecran, { recette, res: calculer(recette), planning: { ...exemple().planning, froidH: 16 }, modifier() {} })
}
const contient = (t, ...morceaux) => morceaux.forEach((m) => assert.ok(t.includes(m), `absent : ${m}`))

test('aide : tableau des farines T45 à T150', () => {
  contient(texte(Aide), 'T45 0,45 %', 'T55 0,55 %', 'T65 0,65 %', 'T80 0,80 %', 'T110 1,10 %', 'T150 1,50 %',
    'pâtisserie, viennoiserie', 'pâte à pizza', 'degré d\'extraction', 'ni la force boulangère, ni l\'absorption exacte')
})
test('aide : repères W, conventions variables et source', () => {
  contient(texte(Aide), 'moins de 150 farine faible', '150 à 220 pain courant', '220 à 300 pâte résistante, panification longue',
    'D\'autres conventions existent', 'Le W seul ne suffit ni', 'Cyrille Van der Stuyft')
})
test('aide : protéines, P/L et Hagberg, facultatifs', () => {
  contient(texte(Aide), 'Facultatif : protéines, P/L, Hagberg', 'on peut s\'en passer', 'former le gluten',
    'moins de 0,5 pâte très extensible', 'environ 0,7 à 1 équilibre favorable aux pains', 'plus de 1 pâte très tenace', '150 à 250 secondes')
})
test('aide : température de base, repère professionnel et correction', () => {
  contient(texte(Aide), 'entre 50 et 75 °C, autour de 60 °C', 'Base 60 − pièce 22 − farine 20 = eau à 18 °C', 'ne remplace pas la base de 70',
    'de 23 à 25 °C', 'trop froide, monter la base', 'trop chaude, la baisser')
})
test('calculateur : tous les termes de l’eau affichés, avec et sans levain', () => {
  const avec = ecranDe(Calculateur)
  contient(avec, 'Base réglée 70', '+ 5,66', 'base, levain compris 75,7', 'Pièce − 21', 'Farine − 20', 'Levain : 0,242 × 21', '− 5,09', 'Eau calculée 29,6 °C', 'Sans lui, l\'eau serait à 29 °C')
  const sans = ecranDe(Calculateur, { agent: 'fraiche', bases: { ...defauts().bases, main: 60 }, tPiece: 22 })
  contient(sans, 'Base réglée 60', 'Pièce − 22', 'Farine − 20', 'Eau calculée 18 °C')
  assert.ok(!sans.includes('Levain :') && !sans.includes('levain compris 6'))
  contient(ecranDe(Calculateur, { tPate: 25 }), '3 × (25 − 24) + 3')
})
test('calculateur : une seule farine par défaut, mélange sur demande', () => {
  const seul = ecranDe(Calculateur)
  contient(seul, 'Mélanger deux farines', 'Type de farine', 'Force')
  assert.ok(!seul.includes('Seconde farine') && !seul.includes('Force du mélange'))
  const m = ecranDe(Calculateur, { melange: true })
  contient(m, 'Seconde farine', 'Force du mélange : non calculable de façon fiable', 'Hydratation de départ du mélange : entre 68 et 80 %')
  contient(ecranDe(Calculateur, { melange: true, wConnu1: 220, wConnu2: 180 }), 'vers W 210', 'Estimation pondérée, pas une mesure')
  contient(ecranDe(Calculateur, { melange: true, farine2: 'seigle', wConnu1: 220 }), 'non calculable de façon fiable', 'Pas de fourchette sourcée')
})
test('planning : les deux farines du mélange à peser', () => {
  contient(ecranDe(Planning), '450 g de farine + 295 g')
  contient(ecranDe(Planning, { melange: true }), '350 g de Blé T65 + 100 g de Blé T80 (bise) + 295 g', 'Force du mélange inconnue')
})
// Boutons trouvés dans l'arbre d'éléments, pour cliquer sans navigateur.
const boutons = (e) => (Array.isArray(e) ? e.flatMap(boutons) : !e?.props ? [] : e.type === 'button' ? [e] : boutons(e.props.children))
test('levure : « Partir du bas » et « Partir du milieu » n’agissent qu’au clic', () => {
  for (const [agent, petrissage, bas, milieu] of [['fraiche', 'main', 1, 1.15], ['fraiche', 'petrin', 1.5, 1.65], ['fraiche', 'intensif', 1.8, 2], ['seche', 'main', 0.33, 0.38]]) {
    const r = { ...defauts(), agent, petrissage }
    const appels = []
    const [b, m] = boutons(Levure({ r, maj: (v) => appels.push(v) }))
    assert.deepEqual(appels, [])
    b.props.onClick(); m.props.onClick()
    assert.deepEqual(appels, [{ doses: { ...r.doses, [agent]: bas } }, { doses: { ...r.doses, [agent]: milieu } }])
  }
})
test('calculateur : dosage de levure et pousse longue', () => {
  contient(ecranDe(Calculateur, { agent: 'fraiche' }), '1-1,3 % de la farine totale', 'Réglage actuel : 2 %', 'Partir du bas : 1 %', 'Partir du milieu : 1,15 %',
    'Levure fraîche en pousse longue : 15 g/kg de farine pour 12 à 18 h au froid ; 5 à 8 g/kg pour environ 24 h')
  const s = ecranDe(Calculateur, { agent: 'seche' })
  contient(s, '0,33-0,43 %', 'Réglage actuel : 0,67 %', 'Les indications du sachet priment')
  assert.ok(!s.includes('pousse longue')); assert.ok(!ecranDe(Calculateur).includes('Dosage de la levure'))
})
test('aide : levure boulangère', () => {
  contient(texte(Aide), 'Levure boulangère', '10 à 15 min', 'fraîche ÷ 3', '24 à 28 °C', 'environ 35 °C', '45 °C', 'plafonne l\'eau calculée à 40 °C', 'entre 0 et 4 °C', 'congélation')
})
test('aide : levain naturel, madre distinct du levain dur générique', () => {
  contient(texte(Aide), 'Levain naturel et rafraîchis', 'Levain tout point', 'Liquide 1 2 2', 'Dur générique 1 2 1', 'Madre italien 1 1 0,5',
    'en 1:1:0,5 à 26-28 °C', 'un par semaine au réfrigérateur', '24 h à 2 jours', 'jamais dans le levain d\'entretien')
})
test('madre : rafraîchi hebdomadaire au froid, réactivation conservée', () => {
  const t = texte(Madre, { madre: { ...exemple().madre, vue: 'entretien' }, modifier() {}, recette: defauts(), res: calculer(defauts()) })
  contient(t, 'Rafraîchir chaque semaine en 1:1:0,5', 'deux ou trois rafraîchis rapprochés à 26–28 °C')
  assert.doesNotMatch(t, /[23] semaines/)
})
// Champs « Choix » de l'écran, pour déclencher ce que fait un appui.
const champ = (e, legende) => (Array.isArray(e) ? e.map((x) => champ(x, legende)).find(Boolean)
  : !e?.props ? undefined : e.type === Choix && e.props.legende === legende ? e : champ(e.props.children, legende))
const choisir = (Ecran, legende, id, r) => {
  let suite = r
  champ(Ecran({ r, recette: r, res: calculer(r), planning: exemple().planning, maj: (v) => { suite = { ...r, ...v } }, modifier: (_, v) => { suite = { ...r, ...v } } }), legende).props.onChange(id)
  return suite
}
test('calculateur : choisir la levure règle la dose, changer le pétrissage la laisse', () => {
  const r = choisir(Calculateur, 'Agent levant', 'fraiche', defauts())
  assert.equal(r.doses.fraiche, 1.15)
  const manuelle = { ...r, doses: { ...r.doses, fraiche: 1.4 } }
  const p = { ...manuelle, petrissage: 'intensif' }
  contient(ecranDe(Calculateur, p), '1,8-2,2 % de la farine totale', 'Réglage actuel : 1,4 %', 'Partir du bas : 1,8 %', 'Partir du milieu : 2 %')
  assert.equal(choisir(Calculateur, 'Agent levant', 'seche', p).doses.seche, 0.67)
})
