import { useCallback, useEffect, useState } from 'react'
import { AGENTS, FARINES, PETRISSAGES, POIDS_FARINE } from './lib/calcul.js'
import { versChamp } from './lib/format.js'

const CLE = 'pain-maison-v1'

// Midi demain, ou après-demain s'il est trop tard pour rafraîchir le levain aujourd'hui.
function prochainMidi() {
  const d = new Date()
  d.setDate(d.getDate() + (d.getHours() < 10 ? 1 : 2))
  d.setHours(12, 0, 0, 0)
  return versChamp(d)
}

export const exemple = () => ({
  onglet: 'calcul',
  recette: {
    agent: 'liquide',
    doses: { liquide: 32, madre: 30, fraiche: 1, seche: 0.35 },
    farine: 't65', w: 220, poidsFarine: 500, hydratation: 64, sel: 2,
    tPiece: 21, tFarine: 20, tPate: 25, petrissage: 'main',
  },
  planning: {
    mode: 'veille', pret: prochainMidi(), froidH: 12,
    rafraichi: { veille: 'court', jour: 'nuit' },
    cuisson: { t1: 240, m1: 20, t2: 220, m2: 20, prechauffage: 45, ressuage: 60 },
  },
  madre: { vue: 'creation', debut: '', faits: [], calcul: 'besoin', levain: 50, besoin: 160, reserve: 50 },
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

function charger() {
  const base = exemple()
  let etat = base
  try {
    etat = fusionner(base, JSON.parse(localStorage.getItem(CLE)))
  } catch { /* stockage indisponible ou illisible : on garde l'exemple */ }
  if (!AGENTS[etat.recette.agent]) etat.recette.agent = base.recette.agent
  if (!FARINES[etat.recette.farine]) etat.recette.farine = base.recette.farine
  if (!PETRISSAGES[etat.recette.petrissage]) etat.recette.petrissage = base.recette.petrissage

  etat.recette.poidsFarine = Math.min(POIDS_FARINE.max, Math.max(POIDS_FARINE.min, etat.recette.poidsFarine))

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
