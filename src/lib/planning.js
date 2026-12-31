import { AGENTS, FARINES, arrondi5, facteurTemp } from './calcul.js'
import { fmtFourchette, fmtG, fmtHeure, fmtPlage } from './format.js'
import { FORMES, FROID } from './reperes.js'

const MIN = 60000
export const FROID_MIN = 8
export const FROID_MAX = 24

// Rafraîchi : parts levain / farine / eau et durée (min) jusqu'au pic à 25 °C.
export const RAFRAICHIS = {
  liquide: {
    court: { parts: [1, 1, 1], duree: 240 },
    nuit: { parts: [1, 5, 5], duree: 420 },
  },
  madre: {
    court: { parts: [1, 1, 0.5], duree: 210 },
    nuit: { parts: [1, 4, 2], duree: 420 },
  },
}
const RESTE_LEVAIN = 20 // g gardés pour entretenir le levain

/** Étapes calculées à rebours depuis `pret` (Date). mode : 'veille' ou 'jour'. */
export function construirePlanning({ recette, res, mode, pret, froidH, rafraichi, cuisson }) {
  const agent = AGENTS[recette.agent]
  const gluten = Boolean(FARINES[recette.farine].w)
  const { peser, temps, tEau } = res
  const moule = !gluten || Boolean(FORMES[recette.forme].moule)
  const suite = [] // étapes enchaînées, dans l'ordre
  const farine = res.melange
    ? res.melange.farines.map((f) => `${fmtG(f.peser)} g de ${f.nom}`).join(' + ')
    : `${fmtG(peser.farine)} g de farine`
  const eau = `${fmtG(peser.eau)} g d'eau à ${Math.round(tEau)} °C`

  if (agent.levain) {
    const { parts, duree } = RAFRAICHIS[recette.agent][rafraichi]
    const total = peser.agent + RESTE_LEVAIN
    const part = total / (parts[0] + parts[1] + parts[2])
    const [l, f, e] = parts.map((p) => fmtG(Math.round(p * part)))
    suite.push({
      id: 'levain', titre: 'Rafraîchir le levain',
      duree: arrondi5(duree * facteurTemp(recette.tPiece, 25)),
      texte: `${l} g de levain + ${f} g de farine + ${e} g d'eau. Durée estimée : il est prêt quand il a au moins doublé. Il en restera environ ${RESTE_LEVAIN} g à garder.`,
    })
  }
  if (gluten) {
    suite.push({
      id: 'autolyse', titre: 'Mélanger farine et eau', duree: 40,
      texte: `${farine} + ${eau}. Couvrir et laisser reposer (autolyse).`,
    })
    suite.push({
      id: 'petrissage', titre: 'Ajouter ferment et sel, pétrir', duree: 15,
      texte: `${fmtG(peser.agent)} g de ${agent.nom.toLowerCase()} et ${fmtG(peser.sel)} g de sel. Pétrir jusqu'à une pâte lisse, vers ${Math.round(res.tPateObtenue)} °C.`,
    })
  } else {
    suite.push({
      id: 'petrissage', titre: 'Mélanger tous les ingrédients', duree: 15,
      texte: `${farine}, ${eau}, ${fmtG(peser.agent)} g de ${agent.nom.toLowerCase()} et ${fmtG(peser.sel)} g de sel. Mélanger sans pétrir longtemps.`,
    })
  }
  suite.push({ id: 'pointage', titre: 'Pointage', duree: temps.plan.pointage })
  suite.push({
    id: 'faconnage', titre: gluten ? 'Préformer, détendre, façonner' : 'Mettre en moule', duree: gluten ? 30 : 10,
    texte: gluten ? `Bouler, 20 min de repos sous un torchon, puis façonner et déposer en ${moule ? 'moule graissé' : 'banneton'}.` : 'Verser dans un moule graissé et lisser la surface avec une main mouillée.',
  })
  suite.push(mode === 'veille'
    ? { id: 'appret', titre: 'Apprêt au réfrigérateur', duree: Math.round(froidH * 60), froid: true, texte: 'À 4-6 °C, bien couvert. La pâte passe directement du froid au four.' }
    : { id: 'appret', titre: 'Apprêt à température ambiante', duree: temps.plan.appret, texte: `Fourchette : ${fmtFourchette(temps.appret)}. Prêt quand l’empreinte du doigt revient lentement, sans disparaître tout à fait.` })
  const fini = ` Cuit à ${fmtPlage(res.cuisson.coeur)} °C à cœur : commencer à contrôler 5 à 10 min avant la fin.`
  suite.push({
    id: 'cuisson1', titre: `Enfourner à ${cuisson.t1} °C`, duree: cuisson.m1,
    texte: `${moule ? 'Enfourner' : 'Grigner, puis enfourner'} avec de la buée (cocotte fermée ou lèchefrite d'eau chaude).${cuisson.m2 ? '' : fini}`,
  })
  if (cuisson.m2) suite.push({
    id: 'cuisson2', titre: `Baisser à ${cuisson.t2} °C`, duree: cuisson.m2,
    texte: `Retirer la buée ou le couvercle.${fini}`,
  })
  suite.push({ id: 'ressuage', titre: 'Sortir du four, ressuage', duree: cuisson.ressuage, texte: 'Laisser refroidir sur une grille avant de trancher.' })

  let fin = pret.getTime()
  for (const e of [...suite].reverse()) {
    e.fin = new Date(fin)
    fin -= e.duree * MIN
    e.debut = new Date(fin)
  }

  const pointage = suite.find((e) => e.id === 'pointage')
  pointage.texte = `Fourchette : ${fmtFourchette(temps.pointage)} à ${Math.round(temps.t)} °C. Laisser lever couvert, jusqu'à ${agent.levain ? '+40 à 50 % de volume' : 'doublement'}.`
  if (mode === 'veille') pointage.texte += ' Arrêter un peu avant : la pâte lève encore au froid.'
  if (gluten && pointage.duree >= 120) {
    const rabats = [30, 60, 90].map((m) => fmtHeure(new Date(pointage.debut.getTime() + m * MIN)))
    pointage.texte += ` Rabats à ${rabats.join(', ')}.`
  }

  const four = suite.find((e) => e.id === 'cuisson1').debut
  const etapes = [...suite, {
    id: 'prechauffage', titre: `Préchauffer le four à ${cuisson.t1} °C`, duree: cuisson.prechauffage,
    parallele: true, debut: new Date(four.getTime() - cuisson.prechauffage * MIN), fin: four,
    texte: 'Avec la pierre, la plaque ou la cocotte dedans.',
  }].sort((a, b) => a.debut - b.debut)

  for (const e of etapes) e.nuit = e.debut.getHours() >= 23 || e.debut.getHours() < 6
  return etapes
}

/** Durée au froid conseillée la plus proche de l'actuelle qui évite toute étape entre 23 h et 6 h. */
export function froidSansNuit(params) {
  let choix = null
  for (let h = FROID[0]; h <= FROID[1]; h += 0.5) {
    if (construirePlanning({ ...params, froidH: h }).some((e) => e.nuit)) continue
    if (choix === null || Math.abs(h - params.froidH) < Math.abs(choix - params.froidH)) choix = h
  }
  return choix
}
