// Module Créations : moules, formules et dosage. Fonctions pures, sans React.
// Chaque formule reprend les pesées de sa source ; les pourcentages en découlent.
import { decomposerLevain, facteurTemp } from './calcul.js'

export const FORMES_MOULE = {
  rectangulaire: { nom: 'Rectangulaire', champs: ['longueur', 'largeur', 'hauteur'] },
  cube: { nom: 'Cube', champs: ['longueur'] },
  cylindrique: { nom: 'Cylindrique', champs: ['diametre', 'hauteur'] },
}
export const COTE = { min: 3, max: 80 } // cm
export const NOUVEAU_MOULE = { nom: '', forme: 'rectangulaire', longueur: 25, largeur: 10, hauteur: 10, diametre: 16, couvercle: false }

export const hauteurMoule = (m) => (m.forme === 'cube' ? m.longueur : m.hauteur)

/** Volume intérieur en litres. */
export function volumeMoule(m) {
  if (m.forme === 'cube') return m.longueur ** 3 / 1000
  if (m.forme === 'cylindrique') return (Math.PI * (m.diametre / 2) ** 2 * m.hauteur) / 1000
  return (m.longueur * m.largeur * m.hauteur) / 1000
}

export const INGREDIENTS = {
  farine: 'Farine', farineComplete: 'Farine complète de blé blanc', eau: 'Eau', lait: 'Lait entier', oeufs: 'Œufs',
  levain: 'Levain liquide (100 %)', levure: 'Levure fraîche', beurre: 'Beurre doux', sucre: 'Sucre', miel: 'Miel', sel: 'Sel',
}
export const G_PAR_OEUF = 50

// coef : g de pâte par litre de moule. Fourchettes et valeurs détaillées dans sources.js.
export const CREATIONS = {
  mieLevain: {
    nom: 'Pain de mie', detail: 'levain liquide', famille: 'mie',
    pesees: { farine: 764, eau: 330, levain: 149, lait: 184, beurre: 100, miel: 58, sel: 15 },
    coef: { defaut: 360, min: 245, max: 381, note: 'La source de la formule donne 339 à 381 g/L.' },
    coeur: [93, 95], poidsCuisson: [800, 900], sources: ['loaf'],
  },
  mieLevure: {
    nom: 'Pain de mie', detail: 'levure fraîche', famille: 'mie',
    pesees: { farine: 500, eau: 100, lait: 200, levure: 20, beurre: 50, sucre: 20, sel: 10 },
    coef: { defaut: 370, min: 245, max: 371, note: 'La source de la formule donne environ 370 g/L, moule fermé.' },
    coeur: [88, 95], poidsCuisson: [900, 1150], sources: ['philippe'],
  },
  briocheLevain: {
    nom: 'Brioche', detail: 'levain liquide', famille: 'brioche', provisoire: true,
    pesees: { farine: 278, farineComplete: 185, lait: 148, oeufs: 185, levain: 185, beurre: 162, sucre: 46, sel: 10 },
    coef: { defaut: 285, min: 285, max: 333, provisoire: true, note: 'Repris de la brioche à la levure, faute de source propre.' },
    coeur: [88, 93], poidsCuisson: [467, 660], sources: ['buns'],
    alerte: 'La formule vient de petits pains briochés au levain, cuits sans moule. Le coefficient, le façonnage et la cuisson en moule sont adaptés de la brioche à la levure.',
  },
  briocheLevure: {
    nom: 'Brioche', detail: 'levure fraîche', famille: 'brioche',
    pesees: { farine: 270, oeufs: 162, levure: 10, beurre: 175, sucre: 37, sel: 5 },
    coef: { defaut: 285, min: 285, max: 333, note: 'La source de la formule donne 285 g/L pour ses trois moules.' },
    coeur: [88, 93], poidsCuisson: [467, 660], sources: ['urraca'],
  },
}
export const COEF = { min: 50, max: 1500 }
export const POIDS_CREATION = { min: 100, max: 10000 }
export const TEMP = { min: 16, max: 32, defaut: 24 }

const somme = (o) => Object.values(o).reduce((a, b) => a + b, 0)

/** Totaux, levain décomposé en farine et eau. */
export function totaux(pesees) {
  const l = decomposerLevain(pesees.levain ?? 0, 100)
  return {
    farineLevain: l.farine, eauLevain: l.eau,
    farine: (pesees.farine ?? 0) + (pesees.farineComplete ?? 0) + l.farine,
    eau: (pesees.eau ?? 0) + l.eau,
  }
}

/** Pourcentages du boulanger : farine totale, levain compris = 100 %. */
export function pourcentages(id) {
  const { pesees } = CREATIONS[id]
  const f = totaux(pesees).farine
  return Object.fromEntries(Object.entries(pesees).map(([k, g]) => [k, (g / f) * 100]))
}

/** Répartit un poids entier entre des parts, au gramme, sans perdre ni ajouter un gramme. */
export function repartir(poids, parts) {
  const total = Math.round(poids)
  const s = somme(parts)
  const exacts = Object.entries(parts).map(([k, p]) => [k, (total * p) / s])
  const res = Object.fromEntries(exacts.map(([k, x]) => [k, Math.floor(x)]))
  const reste = total - somme(res)
  exacts.sort((a, b) => (b[1] % 1) - (a[1] % 1)).slice(0, reste).forEach(([k]) => { res[k] += 1 })
  return res
}

export const cleReglage = (creation, moule) => `${creation}|${moule}`

/** Coefficient d'un couple création + moule : réglé, mesuré par un essai, ou repère de la source. */
export function coefficient(creation, moule, reglages) {
  const r = moule && reglages[cleReglage(creation, moule.id)]
  return r ?? { coef: CREATIONS[creation].coef.defaut, origine: 'repere' }
}

/** c : section « creations » de l'état. */
export function doser(c) {
  const moule = c.moules.find((m) => m.id === c.moule) ?? null
  const volume = moule ? volumeMoule(moule) : null
  const reglage = coefficient(c.creation, moule, c.reglages)
  const parMoule = c.mode === 'moule'
  if (parMoule && !moule) return { moule, volume, reglage, pesees: null }
  const poids = Math.round(parMoule ? volume * reglage.coef : c.poids)
  const pesees = repartir(poids, CREATIONS[c.creation].pesees)
  return {
    moule, volume, reglage, poids, pesees, totaux: totaux(pesees),
    coefReel: parMoule ? reglage.coef : volume ? poids / volume : null,
  }
}

/** Coefficient corrigé après essai : coefficient × hauteur du moule ÷ hauteur obtenue. */
export const calibrer = (coef, hauteur, obtenue) => (coef * hauteur) / obtenue

/** Durée adaptée à la température : le double pour 8 °C de moins (estimation). */
export function adapterDuree([a, b], [r0, r1], t) {
  if (t >= r0 && t <= r1) return { duree: [a, b], estimee: false }
  const k = facteurTemp(t, t < r0 ? r0 : r1)
  return { duree: [a, b].map((x) => Math.round((x * k) / 5) * 5), estimee: true }
}

/** Fichier d'échange des moules et de leurs coefficients, relu par l'application Créations pain. */
export const exporterMoules = ({ moules, reglages }) => JSON.stringify({ format: 'moules-pain', version: 1, moules, reglages }, null, 2)
