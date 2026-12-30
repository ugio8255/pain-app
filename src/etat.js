import { useCallback, useEffect, useState } from 'react'
import { AGENTS, FARINES, HYDRA, PETRISSAGES, POIDS, reglageCuisson } from './lib/calcul.js'
import { CUISSONS, FORMES, PAINS, PATE, SEL } from './lib/reperes.js'
import { COEF, COTE, CREATIONS, FORMES_MOULE, NOUVEAU_MOULE, POIDS_CREATION, TEMP } from './lib/creations.js'
import { versChamp } from './lib/format.js'

const CLE = 'pain-maison-v2'
const CLE_V1 = 'pain-maison-v1'

// Midi demain, ou après-demain s'il est trop tard pour rafraîchir le levain aujourd'hui.
function prochainMidi() {
  const d = new Date()
  d.setDate(d.getDate() + (d.getHours() < 10 ? 1 : 2))
  d.setHours(12, 0, 0, 0)
  return versChamp(d)
}

/** Recette de départ : tous les pourcentages portent sur la farine totale. */
export const defauts = () => ({
  entree: 'farine', poidsFarine: 500, poidsPate: 800,
  agent: 'liquide',
  doses: Object.fromEntries(Object.entries(AGENTS).map(([id, a]) => [id, a.defaut])),
  pain: 'levain', farine: 't65', w: 220, hydratation: 69, sel: SEL.defaut,
  tPiece: 21, tFarine: 20, tLevain: 21, tPate: PATE.defaut,
  pousseAuto: true, tPousse: 21,
  petrissage: 'main',
  bases: Object.fromEntries(Object.entries(PETRISSAGES).map(([id, p]) => [id, p.base])),
  forme: 'boule', pieces: 1,
})

export const exemple = () => ({
  onglet: 'calcul',
  recette: defauts(),
  planning: {
    mode: 'veille', pret: prochainMidi(), froidH: 12,
    rafraichi: { veille: 'court', jour: 'nuit' },
    // Boule de 750 g : repère sourcé le plus proche de la recette de départ.
    cuisson: { ...reglageCuisson(CUISSONS.boule[1]), prechauffage: 45, ressuage: 60 },
  },
  madre: { vue: 'creation', debut: '', faits: [], calcul: 'besoin', levain: 50, besoin: 160, reserve: 50 },
  creations: {
    creation: 'mieLevure', mode: 'moule', moule: '', poids: 900, temperature: TEMP.defaut,
    moules: [], reglages: {}, etapes: {},
  },
})

/** Reprend les valeurs sauvegardées seulement si elles ont le type attendu. */
export function fusionner(base, lu) {
  if (Array.isArray(base)) return Array.isArray(lu) ? lu : base
  if (base && typeof base === 'object') {
    if (!lu || typeof lu !== 'object') return base
    return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, fusionner(v, lu[k])]))
  }
  return typeof lu === typeof base ? lu : base
}

const ANCIEN = {
  agent: 'liquide', doses: { liquide: 32, madre: 30, fraiche: 1, seche: 0.35 },
  farine: 't65', w: 220, poidsFarine: 500, hydratation: 64, sel: 2,
  tPiece: 21, tFarine: 20, tPate: 25, petrissage: 'main',
}

/** Version 1 : hydratation et doses portaient sur la farine ajoutée. Mêmes pesées après conversion. */
export function migrerV1(v1) {
  if (!v1 || typeof v1 !== 'object') return null
  const a = fusionner(ANCIEN, v1.recette)
  if (!AGENTS[a.agent]) a.agent = ANCIEN.agent
  const partFarine = (id) => (AGENTS[id].levain ? a.doses[id] / (1 + AGENTS[id].hydratation / 100) / 100 : 0)
  const doses = Object.fromEntries(Object.keys(AGENTS).map((id) => [id, a.doses[id] / (1 + partFarine(id))]))
  const f = partFarine(a.agent)
  const eauLevain = AGENTS[a.agent].levain ? a.doses[a.agent] - f * 100 : 0
  return {
    ...v1,
    recette: {
      ...defauts(), ...a, doses, entree: 'farine',
      poidsFarine: a.poidsFarine * (1 + f),
      hydratation: (a.hydratation + eauLevain) / (1 + f),
      tLevain: a.tPiece, tPousse: a.tPiece,
      pain: AGENTS[a.agent].levain ? 'levain' : 'blanc',
    },
  }
}

const borner = (x, { min, max }) => Math.min(max, Math.max(min, x))

export function reparer(lu, base = exemple()) {
  const etat = fusionner(base, lu)
  const r = { ...etat.recette, doses: { ...etat.recette.doses } }
  for (const [champ, liste] of Object.entries({ agent: AGENTS, farine: FARINES, petrissage: PETRISSAGES, pain: PAINS, forme: FORMES }))
    if (!Object.hasOwn(liste, r[champ])) r[champ] = base.recette[champ]
  if (r.entree !== 'pate') r.entree = 'farine'
  r.poidsFarine = borner(r.poidsFarine, POIDS.farine)
  r.poidsPate = borner(r.poidsPate, POIDS.pate)
  r.hydratation = borner(r.hydratation, HYDRA)
  r.sel = borner(r.sel, { min: 0, max: 4 })
  r.pieces = Math.round(borner(r.pieces, { min: 1, max: 20 }))
  for (const id of Object.keys(AGENTS)) r.doses[id] = borner(r.doses[id], AGENTS[id])
  return { ...etat, recette: r, creations: reparerCreations(etat.creations, lu?.creations, base.creations) }
}

const nombre = (x) => typeof x === 'number' && Number.isFinite(x)
const objet = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {})

/** Moules, coefficients et étapes sauvegardés : on écarte seulement ce qui est illisible. */
function reparerCreations(c, lu, base) {
  const moules = (Array.isArray(lu?.moules) ? lu.moules : [])
    .filter((m) => m && typeof m.id === 'string' && m.id && typeof m.nom === 'string' && Object.hasOwn(FORMES_MOULE, m.forme))
    .map((m) => ({
      ...NOUVEAU_MOULE, id: m.id, nom: m.nom, forme: m.forme, couvercle: m.couvercle === true,
      ...Object.fromEntries(['longueur', 'largeur', 'hauteur', 'diametre'].filter((k) => nombre(m[k])).map((k) => [k, borner(m[k], COTE)])),
    }))
  const reglages = Object.fromEntries(Object.entries(objet(lu?.reglages)).filter(([k, r]) => {
    const [creation, moule] = k.split('|')
    return Object.hasOwn(CREATIONS, creation) && moules.some((m) => m.id === moule) && nombre(r?.coef) && r.coef >= COEF.min && r.coef <= COEF.max
      && (r.origine === 'manuel' || (r.origine === 'essai' && nombre(r.hauteur) && nombre(r.avant)))
  }))
  const etapes = Object.fromEntries(Object.entries(objet(lu?.etapes)).filter(([k, l]) => Object.hasOwn(CREATIONS, k) && Array.isArray(l)))
  return {
    creation: Object.hasOwn(CREATIONS, c.creation) ? c.creation : base.creation,
    mode: c.mode === 'poids' ? 'poids' : 'moule',
    moule: moules.some((m) => m.id === c.moule) ? c.moule : moules[0]?.id ?? '',
    poids: Math.round(borner(c.poids, POIDS_CREATION)),
    temperature: borner(c.temperature, TEMP),
    moules, reglages, etapes,
  }
}

function charger() {
  const base = exemple()
  let etat = base
  try {
    const v2 = localStorage.getItem(CLE)
    etat = reparer(v2 ? JSON.parse(v2) : migrerV1(JSON.parse(localStorage.getItem(CLE_V1))), base)
  } catch { /* stockage indisponible ou illisible : on garde l'exemple */ }

  // Une heure de sortie dépassée est reportée au prochain jour, à la même heure.
  const pret = new Date(etat.planning.pret)
  if (Number.isNaN(pret.getTime())) etat.planning.pret = base.planning.pret
  else if (pret < new Date()) {
    const prochain = new Date()
    prochain.setHours(pret.getHours(), pret.getMinutes(), 0, 0)
    if (prochain < new Date()) prochain.setDate(prochain.getDate() + 1)
    etat.planning.pret = versChamp(prochain)
  }
  return etat
}

export function useEtat() {
  const [etat, setEtat] = useState(charger)
  const [sauve, setSauve] = useState(true)
  useEffect(() => {
    try {
      localStorage.setItem(CLE, JSON.stringify(etat))
      setSauve(true)
    } catch {
      setSauve(false)
    }
  }, [etat])
  const modifier = useCallback(
    (section, valeurs) => setEtat((e) => ({ ...e, [section]: { ...e[section], ...valeurs } })), [])
  return { etat, setEtat, modifier, sauve }
}
