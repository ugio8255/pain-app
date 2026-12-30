// Calculs de boulangerie : fonctions pures, sans dépendance à React.
// Tous les pourcentages portent sur la farine totale, celle du levain comprise.
import {
  APPRET, CUISSONS, DOSES_POINTAGE, FORMES, HYDRA_FARINE_FORTE, HYDRA_T65_LEVAIN, PAINS, PATE,
  PETRISSAGES, PIECE_MAX, POINTAGE_LEVAIN, POINTAGE_LEVURE, SEL, SURPLUS_COMPLETE, W_COURANT, W_FORT,
} from './reperes.js'

// courant : fourchette usuelle ; admis : au-delà, la dose est signalée.
export const AGENTS = {
  liquide: { nom: 'Levain liquide', detail: '100 %', levain: true, hydratation: 100, defaut: 20, courant: [15, 25], admis: [15, 25], min: 2, max: 70, pas: 1 },
  madre: { nom: 'Levain madre', detail: '50 %', levain: true, hydratation: 50, defaut: 20, courant: [15, 25], admis: [15, 25], min: 2, max: 70, pas: 1 },
  fraiche: { nom: 'Levure fraîche', detail: 'cube', levain: false, equivalent: 1, defaut: 2, courant: [2, 3], admis: [0.5, 3], min: 0.3, max: 5, pas: 0.1 },
  seche: { nom: 'Levure sèche', detail: 'instantanée', levain: false, equivalent: 3, defaut: 0.67, courant: [0.67, 1], admis: [0.16, 1], min: 0.1, max: 2, pas: 0.05 },
}

// w : valeur de départ estimée, à remplacer par celle du paquet quand il la donne.
export const FARINES = {
  t45: { nom: 'Blé T45', w: 200 },
  t55: { nom: 'Blé T55', w: 190 },
  t65: { nom: 'Blé T65', w: 220 },
  t80: { nom: 'Blé T80 (bise)', w: 210 },
  t110: { nom: 'Blé T110 (semi-complète)', w: 190, complete: true },
  t150: { nom: 'Blé T150 (complète)', w: 180, complete: true },
  tipo0: { nom: 'Tipo 0', w: 260 },
  tipo00: { nom: 'Tipo 00', w: 240 },
  manitoba: { nom: 'Manitoba / gruau', w: 350 },
  epeautre: { nom: 'Grand épeautre', w: 160 },
  petitEpeautre: { nom: 'Petit épeautre', w: null },
  seigle: { nom: 'Seigle T130', w: null },
}

export const POIDS = {
  farine: { min: 100, max: 5000, rapides: [300, 500, 750, 1000] },
  pate: { min: 150, max: 9000, rapides: [500, 800, 1000, 1500] },
}
export const HYDRA = { min: 45, max: 110 }
export const EAU_MIN = 2
export const EAU_MAX = 40

export const decomposerLevain = (poids, hydratation) => {
  const farine = poids / (1 + hydratation / 100)
  return { farine, eau: poids - farine }
}

/** Traduit des poids pesés en pourcentages de la farine totale. */
export function depuisPesees({ farine, eau, levain, hydratationLevain, sel }) {
  const l = decomposerLevain(levain, hydratationLevain)
  const total = farine + l.farine
  return {
    farineTotale: total,
    hydratation: ((eau + l.eau) / total) * 100,
    dose: (levain / total) * 100,
    sel: (sel / total) * 100,
  }
}

/** r : recette, voir defauts() dans etat.js. */
export function calculer(r) {
  const agent = AGENTS[r.agent]
  const dose = r.doses[r.agent]
  const doseLevure = agent.levain ? 0 : dose

  // Le levain est déjà compris dans la farine et l'eau totales.
  const pctTotal = 100 + r.hydratation + r.sel + doseLevure
  const farineTotale = r.entree === 'pate' ? (r.poidsPate / pctTotal) * 100 : r.poidsFarine
  const part = (p) => (farineTotale * p) / 100

  const poidsAgent = part(dose)
  const levain = agent.levain ? decomposerLevain(poidsAgent, agent.hydratation) : { farine: 0, eau: 0 }
  const eauTotale = part(r.hydratation)
  const sel = part(r.sel)
  const levure = part(doseLevure)
  const peser = { farine: farineTotale - levain.farine, eau: eauTotale - levain.eau, agent: poidsAgent, sel }
  const total = farineTotale + eauTotale + sel + levure

  const res = {
    peser, farineTotale, eauTotale, sel, levure, total,
    farineLevain: levain.farine, eauLevain: levain.eau,
    pct: { farine: 100, eau: r.hydratation, sel: r.sel, agent: dose, levure: doseLevure, total: pctTotal },
    hydratationReelle: r.hydratation,
    hydraConseil: conseilHydratation(r),
    ...temperatureEau(r, levain, peser.eau),
    poidsPiece: total / r.pieces,
  }
  res.temps = estimerTemps(r)
  res.cuisson = conseilCuisson(r, res.poidsPiece)
  res.avertissements = avertir(r, res)
  return res
}

/** Pourcentage à donner à la recette pour qu'un ingrédient pèse g grammes. */
export function pctDepuisGrammes(r, res, champ, g) {
  if (AGENTS[r.agent].levain && champ === 'agent') return (g / res.farineTotale) * 100
  // En mode pâte, le total reste fixe : les autres ingrédients se répartissent le reste.
  const autres = (res.total - res.peser[champ]) / res.farineTotale
  const x = r.entree === 'pate' ? (g * autres) / (res.total - g) : g / res.farineTotale
  return (x + (champ === 'eau' ? res.eauLevain / res.farineTotale : 0)) * 100
}

export function conseilHydratation(r) {
  const f = FARINES[r.farine]
  if (!f.w) return null
  let [min, max] = PAINS[r.pain].hydra
  let depart = null
  if (r.pain === 'levain' && r.farine === 't65') {
    depart = HYDRA_T65_LEVAIN
    min = depart[0]
  }
  if (f.complete) {
    min *= SURPLUS_COMPLETE[0]
    max *= SURPLUS_COMPLETE[1]
  }
  return { min, max, depart }
}

// Chaleurs massiques, J/(g·K) ; celle de la farine est approximative.
const C_FARINE = 1.8
const C_EAU = 4.18

/**
 * Température de base : trois facteurs (eau, pièce, farine). Le levain s'y ajoute
 * selon son poids : il compte pour sa capacité thermique divisée par celle de
 * l'eau ajoutée. Sans levain, on retrouve la formule classique.
 * La base réglée vaut pour trois facteurs et une pâte à 24 °C ; on en déduit
 * l'échauffement du pétrissage, puis la base pour la pâte visée.
 */
export function temperatureEau(r, levain = { farine: 0, eau: 0 }, eauAjoutee = 1) {
  const poidsLevain = (levain.farine * C_FARINE + levain.eau * C_EAU) / (eauAjoutee * C_EAU)
  const n = 3 + poidsLevain
  const echauffement = PATE.defaut - r.bases[r.petrissage] / 3
  const base = n * (r.tPate - echauffement)
  const autres = r.tPiece + r.tFarine + poidsLevain * r.tLevain
  const tEauIdeale = base - autres
  const tEau = Math.min(EAU_MAX, Math.max(EAU_MIN, tEauIdeale))
  return { base, poidsLevain, echauffement, tEauIdeale, tEau, tPateObtenue: (tEau + autres) / n + echauffement }
}

/** Nouvelle base à trois facteurs après mesure : 3 × l'écart. */
export const ajusterBase = (base, attendue, mesuree) => base + 3 * (attendue - mesuree)

/** Interpolation linéaire entre lignes [x, [min, max]], sans extrapoler. */
function interpoler(lignes, x) {
  const i = lignes.findIndex(([x1]) => x <= x1)
  if (i === 0) return lignes[0][1]
  if (i < 0) return lignes.at(-1)[1]
  const [x0, a] = lignes[i - 1]
  const [x1, b] = lignes[i]
  const k = (x - x0) / (x1 - x0)
  return [0, 1].map((j) => a[j] + k * (b[j] - a[j]))
}

export const arrondi5 = (min) => Math.round(min / 5) * 5
const enMinutes = (h) => h.map((x) => arrondi5(x * 60))

/** Température de la pâte pendant la pousse : celle de la pièce, sauf réglage. */
export const temperaturePousse = (r) => (r.pousseAuto ? r.tPiece : r.tPousse)

/** Fourchettes en minutes, et valeur retenue pour caler le planning. */
export function estimerTemps(r) {
  const agent = AGENTS[r.agent]
  const dose = r.doses[r.agent]
  const t = temperaturePousse(r)
  const table = agent.levain ? POINTAGE_LEVAIN : POINTAGE_LEVURE
  const notes = []
  if (t < table[0][0]) notes.push(`Sous ${table[0][0]} °C, hors du tableau : ce sera plus long.`)
  if (t > table.at(-1)[0]) notes.push(`Au-dessus de ${table.at(-1)[0]} °C, hors du tableau : ce sera plus court.`)

  let pointage
  if (agent.levain) {
    const colonnes = DOSES_POINTAGE.map((d, i) => [d, interpoler(table.map((l) => [l[0], l[i + 1]]), t)])
    pointage = enMinutes(interpoler(colonnes, dose))
    if (dose > 20) notes.push('Plus de 20 % de levain : peut finir avant la fourchette, surveiller tôt.')
    if (dose < 5) notes.push('Moins de 5 % de levain : ce sera plus long.')
    if (r.agent === 'madre') notes.push('Tableau établi au levain liquide : le madre est plutôt plus lent, prévoir au moins le haut de la fourchette.')
  } else {
    const fraiche = dose * agent.equivalent
    // Sous 2 % : durée supposée inversement proportionnelle à la dose (estimation).
    const k = fraiche < 1.95 ? 2 / fraiche : 1
    pointage = enMinutes(interpoler(table, t).map((h) => h * k))
    if (k > 1) notes.push('Dose sous 2 % : durée extrapolée, simple estimation.')
    if (fraiche > 3.05) notes.push('Dose au-dessus de 3 % : ce sera plus court.')
  }
  const appret = agent.levain ? APPRET.levain : APPRET.levure
  const milieu = ([a, b]) => arrondi5((a + b) / 2)
  return {
    t, pointage, appret, notes,
    plan: { pointage: r.agent === 'madre' ? pointage[1] : milieu(pointage), appret: milieu(appret) },
  }
}

/** Repères de cuisson encadrant le poids d'une pièce ; aucun n'est interpolé. */
export function conseilCuisson(r, poids) {
  const liste = CUISSONS[r.forme]
  const exact = liste.find((c) => Math.abs(c.poids - poids) <= c.poids * 0.05)
  const dessous = liste.filter((c) => c.poids <= poids).at(-1)
  const dessus = liste.find((c) => c.poids > poids)
  const reperes = exact ? [exact] : [dessous, dessus].filter(Boolean)
  const tropGros = poids > PIECE_MAX * 1.02
  return {
    reperes, tropGros,
    horsReperes: !exact && !tropGros && !(dessous && dessus),
    cocotte: r.forme === 'cocotte',
    coeur: r.pain === 'mie' ? [93, 95] : [96, 98],
  }
}

/** Réglage en un ou deux temps à reporter dans le planning (milieu des fourchettes). */
export function reglageCuisson(c) {
  if (c.phases) return c.phases
  const t = arrondi5((c.t[0] + c.t[1]) / 2)
  return { t1: t, m1: Math.round((c.m[0] + c.m[1]) / 2), t2: t, m2: 0 }
}

/** Rafraîchi du levain : la vitesse double environ tous les 8 °C (estimation). */
export const facteurTemp = (t, ref) => 2 ** ((ref - t) / 8)

const fr = (x) => String(Math.round(x * 10) / 10).replace('.', ',')

function avertir(r, res) {
  const liste = []
  const ajouter = (niveau, titre, texte) => liste.push({ niveau, titre, texte })
  const agent = AGENTS[r.agent]
  const f = FARINES[r.farine]
  const h = r.hydratation
  const c = res.hydraConseil

  if (f.w) {
    // Une farine complète absorbe plus : on compare à l'équivalent en farine blanche.
    const blanche = f.complete ? h / SURPLUS_COMPLETE[0] : h
    if (blanche > HYDRA_FARINE_FORTE && r.w < W_FORT)
      ajouter('attention', 'Beaucoup d’eau pour cette farine', `${fr(h)} % d'hydratation réelle avec un W d'environ ${fr(r.w)} : au-delà de ${HYDRA_FARINE_FORTE} %, prendre une farine forte (W ${W_FORT} ou plus), sinon la pâte risque de s'étaler.`)
    else if (blanche > PAINS.blanc.hydra[1] && r.w < W_COURANT)
      ajouter('attention', 'Farine faible', `W ${fr(r.w)} pour ${fr(h)} % d'hydratation : la pâte risque de manquer de tenue. Réduire l'eau.`)
    if (h < c.min - 0.5 || h > c.max + 0.5)
      ajouter('info', 'Hydratation hors de la fourchette', `${fr(h)} % réels, pour ${fr(c.min)} à ${fr(c.max)} % conseillés (${PAINS[r.pain].nom.toLowerCase()}, ${f.nom}).`)
  } else {
    ajouter('info', 'Farine pauvre en gluten', 'Le W ne s’applique pas et l’application n’a pas de fourchette d’hydratation sourcée : suivre le paquet ou une recette dédiée. Mélanger sans pétrir longtemps, cuire de préférence en moule.')
  }

  const hors = []
  const dose = r.doses[r.agent]
  if (dose < agent.admis[0] - 0.05 || dose > agent.admis[1] + 0.05)
    hors.push(`${agent.nom.toLowerCase()} ${fr(dose)} % (courant : ${fr(agent.courant[0])} à ${fr(agent.courant[1])} %)`)
  if (r.sel < SEL.min - 0.001 || r.sel > SEL.max + 0.001)
    hors.push(`sel ${fr(r.sel)} % (courant : ${fr(SEL.min)} à ${fr(SEL.max)} %)`)
  if (hors.length) ajouter('info', 'Hors des fourchettes courantes', `${hors.join(' ; ')}. Possible si c'est voulu.`)

  if (res.tEauIdeale > EAU_MAX)
    ajouter('attention', 'Eau plafonnée à 40 °C', `Plafond de prudence pour les ferments. La pâte sortira vers ${Math.round(res.tPateObtenue)} °C : la laisser lever dans un endroit tiède.`)
  if (res.tEauIdeale < EAU_MIN)
    ajouter('attention', 'Eau glacée insuffisante', `La pâte sortira vers ${Math.round(res.tPateObtenue)} °C. Refroidir aussi la farine au réfrigérateur.`)
  if (res.cuisson.tropGros)
    ajouter('info', 'Plus de 1 kg en une seule pièce', 'Pas de durée unique fiable au four ménager. Diviser en deux pains, ou cuire plus longtemps à température plus basse en contrôlant à cœur.')
  return liste
}

export const nomForme = (id) => FORMES[id].nom
export { PETRISSAGES }
