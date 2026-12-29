// Calculs de boulangerie : fonctions pures, sans dépendance à React.

export const AGENTS = {
  liquide: { nom: 'Levain liquide', detail: '100 %', levain: true, hydratation: 100, min: 5, max: 100, pas: 1 },
  madre: { nom: 'Levain madre', detail: '50 %', levain: true, hydratation: 50, min: 5, max: 100, pas: 1 },
  fraiche: { nom: 'Levure fraîche', detail: 'cube', levain: false, min: 0.1, max: 5, pas: 0.1 },
  seche: { nom: 'Levure sèche', detail: 'instantanée', levain: false, min: 0.05, max: 2, pas: 0.05 },
}

// w : force habituelle ; bonus : points d'hydratation absorbés en plus (son) ou en moins ;
// hydraMax : plafond fixe quand le W n'a pas de sens (seigle, petit épeautre).
export const FARINES = {
  t45: { nom: 'Blé T45', w: 200, bonus: 0 },
  t55: { nom: 'Blé T55', w: 190, bonus: 0 },
  t65: { nom: 'Blé T65', w: 220, bonus: 0 },
  t80: { nom: 'Blé T80 (bise)', w: 210, bonus: 2 },
  t110: { nom: 'Blé T110 (semi-complète)', w: 190, bonus: 4 },
  t150: { nom: 'Blé T150 (complète)', w: 180, bonus: 7 },
  tipo0: { nom: 'Tipo 0', w: 260, bonus: 0 },
  tipo00: { nom: 'Tipo 00', w: 240, bonus: 0 },
  manitoba: { nom: 'Manitoba / gruau', w: 350, bonus: 0 },
  epeautre: { nom: 'Grand épeautre', w: 160, bonus: 0 },
  petitEpeautre: { nom: 'Petit épeautre', w: null, hydraMax: 72 },
  seigle: { nom: 'Seigle T130', w: null, hydraMax: 88 },
}

export const POIDS_FARINE = { min: 100, max: 5000, rapides: [500, 750, 1000, 1500] }

export const PETRISSAGES = {
  main: { nom: 'À la main', friction: 1 },
  robot: { nom: 'Au robot', friction: 4 },
}

// Hydratation réelle confortable selon la force (repères usuels, interpolés).
const REPERES_W = [[80, 54], [150, 62], [200, 68], [250, 73], [300, 78], [350, 83], [420, 90]]

export function hydratationMax(farineId, w) {
  const f = FARINES[farineId]
  if (f.hydraMax) return f.hydraMax
  const pts = REPERES_W
  if (w <= pts[0][0]) return pts[0][1] + f.bonus
  for (let i = 1; i < pts.length; i++) {
    const [w0, h0] = pts[i - 1]
    const [w1, h1] = pts[i]
    if (w <= w1) return h0 + ((w - w0) / (w1 - w0)) * (h1 - h0) + f.bonus
  }
  return pts.at(-1)[1] + f.bonus
}

// Chaleurs massiques approximatives, J/(g·K)
const C_FARINE = 1.8
const C_EAU = 4.18
export const EAU_MIN = 2
export const EAU_MAX = 40

/**
 * @param r recette : { agent, doses, farine, w, poidsFarine, hydratation, sel,
 *                      tPiece, tFarine, tPate, petrissage }
 * L'hydratation et la dose sont exprimées sur la farine pesée (hors levain) ;
 * le sel est calculé sur la farine totale, levain compris.
 */
export function calculer(r) {
  const agent = AGENTS[r.agent]
  const dose = r.doses[r.agent]
  const farine = r.poidsFarine
  const eau = (farine * r.hydratation) / 100
  const poidsAgent = (farine * dose) / 100

  const farineLevain = agent.levain ? poidsAgent / (1 + agent.hydratation / 100) : 0
  const eauLevain = agent.levain ? poidsAgent - farineLevain : 0
  const levure = agent.levain ? 0 : poidsAgent

  const farineTotale = farine + farineLevain
  const eauTotale = eau + eauLevain
  const sel = (farineTotale * r.sel) / 100
  const total = farineTotale + eauTotale + sel + levure
  const pct = (g) => (g / farineTotale) * 100
  const hydratationReelle = pct(eauTotale)

  // Bilan thermique ; levain supposé à température de la pièce, sel et levure négligés.
  const friction = PETRISSAGES[r.petrissage].friction
  const cFarine = farine * C_FARINE
  const cLevain = farineLevain * C_FARINE + eauLevain * C_EAU
  const cEau = eau * C_EAU
  const cTotal = cFarine + cLevain + cEau
  const tEauIdeale =
    ((r.tPate - friction) * cTotal - cFarine * r.tFarine - cLevain * r.tPiece) / cEau
  const tEau = Math.min(EAU_MAX, Math.max(EAU_MIN, tEauIdeale))
  const tPateObtenue = (cFarine * r.tFarine + cLevain * r.tPiece + cEau * tEau) / cTotal + friction

  const res = {
    peser: { farine, eau, agent: poidsAgent, sel },
    farineLevain, eauLevain, levure, farineTotale, eauTotale, sel, total,
    pct: { farine: 100, eau: hydratationReelle, sel: pct(sel), levure: pct(levure), total: pct(total) },
    hydratationReelle,
    hydratationMax: hydratationMax(r.farine, r.w),
    tEau, tEauIdeale, tPateObtenue,
  }
  res.temps = estimerTemps(r, res)
  res.avertissements = avertir(r, res)
  return res
}

/** Vitesse de fermentation : elle double environ tous les 8 °C. */
export const facteurTemp = (t, ref) => 2 ** ((ref - t) / 8)

/** Durées en minutes, à prendre comme des ordres de grandeur. */
export function estimerTemps(r, res) {
  const agent = AGENTS[r.agent]
  // La pâte dérive peu à peu de sa température de départ vers celle de la pièce.
  const t = (res.tPateObtenue + r.tPiece) / 2
  let pointage
  let appret
  if (agent.levain) {
    // Repère : 10 % de farine préfermentée (20 % de levain liquide), 4 h 30 à 25 °C.
    const prefermentee = (res.farineLevain / res.peser.farine) * 100
    const raideur = r.agent === 'madre' ? 1.15 : 1
    pointage = 270 * Math.sqrt(10 / prefermentee) * raideur * facteurTemp(t, 25)
    appret = pointage * 0.45
  } else {
    // Repère : 1 % de levure fraîche, 2 h à 24 °C. Levure sèche ≈ 3 fois plus active.
    const equivalentFraiche = r.doses[r.agent] * (r.agent === 'seche' ? 3 : 1)
    pointage = 120 * (1 / equivalentFraiche) ** 0.7 * facteurTemp(t, 24)
    appret = pointage * 0.55
  }
  return { pointage: arrondi5(Math.max(30, pointage)), appret: arrondi5(Math.max(25, appret)) }
}

export const arrondi5 = (min) => Math.round(min / 5) * 5

function avertir(r, res) {
  const liste = []
  const ajouter = (niveau, titre, texte) => liste.push({ niveau, titre, texte })
  const h = Math.round(res.hydratationReelle)
  const max = Math.round(res.hydratationMax)
  const ecart = res.hydratationReelle - res.hydratationMax
  const f = FARINES[r.farine]
  const force = f.w ? `${f.nom}, W ${Math.round(r.w)}` : f.nom

  if (ecart > 0) {
    // Eau à verser pour revenir au maximum conseillé.
    const eauConseillee = (res.hydratationMax / 100) * res.farineTotale - res.eauLevain
    const conseil = eauConseillee > 0
      ? `Descendre à environ ${Math.floor(eauConseillee)} g d'eau${f.w ? ' ou choisir une farine plus forte' : ''}.`
      : 'Réduire la part de levain.'
    ajouter(
      ecart > 4 ? 'danger' : 'attention',
      ecart > 4 ? 'Hydratation trop haute pour cette farine' : 'Hydratation à la limite',
      `${h} % réels, levain compris, pour environ ${max} % conseillés (${force}). ${
        ecart > 4 ? 'La pâte risque de s’étaler.' : 'La pâte sera collante.'} ${conseil}`,
    )
  }
  if (res.hydratationReelle < 55)
    ajouter('attention', 'Pâte très ferme', `${h} % d'hydratation réelle : mie serrée et pétrissage difficile.`)
  if (!f.w)
    ajouter('info', 'Farine pauvre en gluten', 'Le W ne s’applique pas. Pas de rabats ni de long pétrissage : mélanger, puis cuire de préférence en moule.')
  if (res.tEauIdeale > EAU_MAX)
    ajouter('attention', 'Eau plafonnée à 40 °C', `Plus chaude, elle abîmerait les ferments. La pâte sortira vers ${Math.round(res.tPateObtenue)} °C : la laisser lever dans un endroit tiède.`)
  if (res.tEauIdeale < EAU_MIN)
    ajouter('attention', 'Eau glacée insuffisante', `La pâte sortira vers ${Math.round(res.tPateObtenue)} °C. Refroidir aussi la farine au réfrigérateur.`)
  const equivalent = r.agent === 'fraiche' ? r.doses.fraiche : r.agent === 'seche' ? r.doses.seche * 3 : 0
  if (equivalent > 2.5)
    ajouter('attention', 'Beaucoup de levure', 'Levée très rapide, goût de levure et pain qui rassit vite.')
  if (AGENTS[r.agent].levain && r.doses[r.agent] > 50)
    ajouter('attention', 'Beaucoup de levain', 'Fermentation rapide et pâte plus acide : surveiller le pointage de près.')
  if (r.sel < 1.5 || r.sel > 2.5)
    ajouter('info', 'Sel inhabituel', 'Le repère courant est de 1,8 à 2,2 % de la farine totale.')
  return liste
}
