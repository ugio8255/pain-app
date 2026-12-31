// Rendu des écrans en HTML, pour vérifier ce que l'utilisateur lit vraiment.
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { calculer } from '../src/lib/calcul.js'
import { defauts, exemple } from '../src/etat.js'

let vite, Aide, Calculateur, Planning
before(async () => {
  vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
  const ecran = async (nom) => (await vite.ssrLoadModule(`/src/ecrans/${nom}.jsx`)).default
  Aide = await ecran('Aide'); Calculateur = await ecran('Calculateur'); Planning = await ecran('Planning')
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
