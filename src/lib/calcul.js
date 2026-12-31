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
// Hors de ces bornes, l'eau est signalée comme inhabituelle, sans rien bloquer (estimation).
export const EAU_FROIDE = 10
export const EAU_CHAUDE = 35
export const BASE = { min: 35, max: 85 }
// Seconde farine : la principale garde au moins la moitié, donc couvre toujours la farine du levain.
export const PART2 = { min: 1, max: 50 }
export const FORCE = { min: 80, max: 420 }

export const decomposerLevain = (poids, hydratation) => {
  const farine = poids / (1 + hydratation / 100)
  return { farine, eau: poids - farine }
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
    melange: calculerMelange(r, farineTotale, levain.farine),
    ...temperatureEau(r, levain, peser.eau),
    poidsPiece: total / r.pieces,
  }
  res.temps = estimerTemps(r)
  res.cuisson = conseilCuisson(r, res.poidsPiece)
  res.avertissements = avertir(r, res)
  return res
}

/**
 * Dose de levure de départ selon le pétrissage, en % de la farine totale ; null au levain.
 * Simple conseil : la recette ne change que si l'utilisateur applique bas ou milieu.
 */
export function conseilLevure(r) {
  const agent = AGENTS[r.agent]
  if (agent.levain) return null
  const [min, max] = PETRISSAGES[r.petrissage].levure.map((p) => p / agent.equivalent)
  const centieme = (x) => Math.round(x * 100) / 100
  return { min, max, bas: centieme(min), milieu: centieme((min + max) / 2) }
}

/**
 * Choix de l'agent levant : une levure part du milieu de la fourchette du pétrissage
 * en cours. Changer ensuite de pétrissage ne touche plus à la dose.
 */
export function choisirAgent(r, agent) {
  const c = conseilLevure({ ...r, agent })
  return { agent, ...(c && { doses: { ...r.doses, [agent]: c.milieu } }) }
}

/** Pourcentage à donner à la recette pour qu'un ingrédient pèse g grammes. */
export function pctDepuisGrammes(r, res, champ, g) {
  if (AGENTS[r.agent].levain && champ === 'agent') return (g / res.farineTotale) * 100
  // En mode pâte, le total reste fixe : les autres ingrédients se répartissent le reste.
  const autres = (res.total - res.peser[champ]) / res.farineTotale
  const x = r.entree === 'pate' ? (g * autres) / (res.total - g) : g / res.farineTotale
  return (x + (champ === 'eau' ? res.eauLevain / res.farineTotale : 0)) * 100
}

/**
 * Mélange facultatif de deux farines, en % de la farine totale. La farine du levain
 * est comptée avec la farine principale. w : moyenne pondérée, seulement si les deux
 * W sont connus (0 = inconnu) ; sinon null.
 */
export function calculerMelange(r, farineTotale, farineLevain) {
  if (!r.melange) return null
  const farine = (id, pct, w, levain) => {
    const total = (farineTotale * pct) / 100
    return { id, nom: FARINES[id].nom, pct, total, peser: total - levain, w: FARINES[id].w && w ? w : null }
  }
  const farines = [farine(r.farine, 100 - r.part2, r.wConnu1, farineLevain), farine(r.farine2, r.part2, r.wConnu2, 0)]
  const [a, b] = farines
  return {
    farines,
    w: a.w && b.w ? (a.w * a.pct + b.w * b.pct) / 100 : null,
    sansW: farines.filter((f) => !FARINES[f.id].w).map((f) => f.nom),
  }
}

/** Fourchette conseillée ; pour un mélange, moyenne pondérée des deux fourchettes. */
export function conseilHydratation(r) {
  const a = conseilFarine(r, r.farine)
  if (!r.melange) return a
  const b = conseilFarine(r, r.farine2)
  if (!a || !b) return null
  const moyenne = (x, y) => (x * (100 - r.part2) + y * r.part2) / 100
  return { min: moyenne(a.min, b.min), max: moyenne(a.max, b.max), depart: null }
}

function conseilFarine(r, id) {
  const f = FARINES[id]
  if (!f.w) return null
  let [min, max] = PAINS[r.pain].hydra
  let depart = null
  if (r.pain === 'levain' && id === 't65') {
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
 * base = base réglée + ajoutVisee + ajoutLevain ; effetLevain = degrés que le
 * levain ajoute à l'eau (ou retire) par rapport au même calcul sans levain.
 */
export function temperatureEau(r, levain = { farine: 0, eau: 0 }, eauAjoutee = 1) {
  const poidsLevain = (levain.farine * C_FARINE + levain.eau * C_EAU) / (eauAjoutee * C_EAU)
  const n = 3 + poidsLevain
  const echauffement = PATE.defaut - r.bases[r.petrissage] / 3
  const base = n * (r.tPate - echauffement)
  const autres = r.tPiece + r.tFarine + poidsLevain * r.tLevain
  const tEauIdeale = base - autres
  const tEau = Math.min(EAU_MAX, Math.max(EAU_MIN, tEauIdeale))
  const ajoutVisee = 3 * (r.tPate - PATE.defaut)
  const ajoutLevain = poidsLevain * (r.tPate - echauffement)
  const effetLevain = ajoutLevain - poidsLevain * r.tLevain
  return { base, ajoutVisee, ajoutLevain, effetLevain, poidsLevain, echauffement, tEauIdeale, tEau, tPateObtenue: (tEau + autres) / n + echauffement }
}

/** Nouvelle base à trois facteurs après mesure : 3 × l'écart. */
export const ajusterBase = (base, attendue, mesuree) => base + 3 * (attendue - mesuree)

/** Correction pour la prochaine pétrissée : nouvelle base, et eau si rien d'autre ne change. */
export function corrigerApresMesure(r, res, mesuree) {
  const actuelle = r.bases[r.petrissage]
  const ecart = mesuree - res.tPateObtenue
  const voulue = ajusterBase(actuelle, res.tPateObtenue, mesuree)
  const base = Math.min(BASE.max, Math.max(BASE.min, voulue))
  const { tEau } = calculer({ ...r, bases: { ...r.bases, [r.petrissage]: base } })
  const sens = Math.abs(ecart) < 0.05 ? 'juste' : ecart < 0 ? 'froide' : 'chaude'
  return { sens, ecart: Math.abs(ecart), actuelle, base, tEau, bornee: base !== voulue }
}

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
  const m = res.melange
  const w = m ? m.w : r.w

  if (m?.sansW.length) {
    ajouter('info', 'Mélange sans fourchette d’hydratation', `Pas de fourchette sourcée avec : ${m.sansW.join(', ')}. Garder un peu d'eau de côté et l'ajouter selon la pâte, qui peut coller et moins bien se tenir.`)
  } else if (f.w) {
    // Une farine complète absorbe plus : on compare à l'équivalent en farine blanche.
    const surplus = (id) => (FARINES[id].complete ? SURPLUS_COMPLETE[0] : 1)
    const blanche = h / (m ? (surplus(r.farine) * (100 - r.part2) + surplus(r.farine2) * r.part2) / 100 : surplus(r.farine))
    if (blanche > HYDRA_FARINE_FORTE && w === null)
      ajouter('attention', 'Beaucoup d’eau, force inconnue', `${fr(h)} % d'hydratation réelle et force du mélange non calculable : la pâte risque de s'étaler. Garder un peu d'eau de côté.`)
    else if (blanche > HYDRA_FARINE_FORTE && w < W_FORT)
      ajouter('attention', 'Beaucoup d’eau pour cette farine', `${fr(h)} % d'hydratation réelle avec un W d'environ ${fr(w)} : au-delà de ${HYDRA_FARINE_FORTE} %, prendre une farine forte (W ${W_FORT} ou plus), sinon la pâte risque de s'étaler.`)
    else if (blanche > PAINS.blanc.hydra[1] && w !== null && w < W_COURANT)
      ajouter('attention', 'Farine faible', `W ${fr(w)} pour ${fr(h)} % d'hydratation : la pâte risque de manquer de tenue. Réduire l'eau.`)
    if (h < c.min - 0.5 || h > c.max + 0.5)
      ajouter('info', 'Hydratation hors de la fourchette', `${fr(h)} % réels, pour ${fr(c.min)} à ${fr(c.max)} % conseillés (${PAINS[r.pain].nom.toLowerCase()}, ${m ? 'mélange' : f.nom}).`)
  } else {
    ajouter('info', 'Farine pauvre en gluten', 'Le W ne s’applique pas et l’application n’a pas de fourchette d’hydratation sourcée : suivre le paquet ou une recette dédiée. Mélanger sans pétrir longtemps, cuire de préférence en moule.')
  }

  const hors = []
  const dose = r.doses[r.agent]
  if (dose < agent.admis[0] - 0.05 || dose > agent.admis[1] + 0.05)
{
    const l = conseilLevure(r)
    const [bas, haut] = l ? [l.min, l.max] : agent.courant
    const deux = (x) => String(Math.round(x * 100) / 100).replace('.', ',')
    hors.push(`${agent.nom.toLowerCase()} ${deux(dose)} % (${l ? 'repère' : 'courant'} : ${deux(bas)} à ${deux(haut)} %)`)
  }
  if (r.sel < SEL.min - 0.001 || r.sel > SEL.max + 0.001)
    hors.push(`sel ${fr(r.sel)} % (courant : ${fr(SEL.min)} à ${fr(SEL.max)} %)`)
  if (hors.length) ajouter('info', 'Hors des fourchettes courantes', `${hors.join(' ; ')}. Possible si c'est voulu.`)

  if (res.tEauIdeale > EAU_MAX)
    ajouter('attention', 'Eau plafonnée à 40 °C', `Plafond de prudence pour les ferments. La pâte sortira vers ${Math.round(res.tPateObtenue)} °C : la laisser lever dans un endroit tiède.`)
  if (res.tEauIdeale < EAU_MIN)
    ajouter('attention', 'Eau glacée insuffisante', `La pâte sortira vers ${Math.round(res.tPateObtenue)} °C. Refroidir aussi la farine au réfrigérateur.`)
  if (res.tEauIdeale > EAU_CHAUDE && res.tEauIdeale <= EAU_MAX)
    ajouter('info', 'Eau inhabituellement chaude', `Environ ${Math.round(res.tEau)} °C. Vérifier les températures saisies et la base ; mélanger l'eau à la farine avant d'ajouter le ferment.`)
  if (res.tEauIdeale < EAU_FROIDE && res.tEauIdeale >= EAU_MIN)
    ajouter('info', 'Eau inhabituellement froide', `Environ ${Math.round(res.tEau)} °C. Vérifier les températures saisies et la base ; mettre l'eau au réfrigérateur à l'avance.`)
  if (res.cuisson.tropGros)
    ajouter('info', 'Plus de 1 kg en une seule pièce', 'Pas de durée unique fiable au four ménager. Diviser en deux pains, ou cuire plus longtemps à température plus basse en contrôlant à cœur.')
  return liste
}

export const nomForme = (id) => FORMES[id].nom
export { PETRISSAGES }
