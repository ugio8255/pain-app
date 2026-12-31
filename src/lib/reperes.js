// Repères empiriques, tous en fourchettes. L'origine et le degré de confiance
// de chaque valeur sont décrits dans sources.js et affichés dans l'onglet Aide.

export const SEL = { defaut: 2, min: 1.8, max: 2.2 }

// Hydratation réelle conseillée, en % de la farine totale.
export const PAINS = {
  mie: { nom: 'Pain de mie', hydra: [50, 62] },
  blanc: { nom: 'Baguette, blanc', hydra: [62, 68] },
  campagne: { nom: 'Campagne', hydra: [65, 72] },
  levain: { nom: 'Au levain', hydra: [70, 80] },
}
export const HYDRA_T65_LEVAIN = [68, 70]
export const SURPLUS_COMPLETE = [1.10, 1.15] // eau en plus par rapport à une farine blanche
export const HYDRA_FARINE_FORTE = 75
export const W_FORT = 250
export const W_COURANT = 150

// Farines françaises : cendres en % environ. Le type ne mesure ni la force ni l'absorption.
export const TYPES_FARINE = [
  { type: 'T45', cendres: 0.45, nature: 'blanche', usages: 'pâtisserie, viennoiserie' },
  { type: 'T55', cendres: 0.55, nature: 'blanche, polyvalente', usages: 'pains courants, pâte à pizza' },
  { type: 'T65', cendres: 0.65, nature: 'souvent de tradition française', usages: 'pains de campagne et semi-complets' },
  { type: 'T80', cendres: 0.80, nature: 'bise', usages: 'pain bis, pain de meule' },
  { type: 'T110', cendres: 1.10, nature: 'semi-complète', usages: 'pain bis, pain de meule' },
  { type: 'T150', cendres: 1.50, nature: 'intégrale', usages: 'pain complet' },
]
// Repères de lecture, affichés dans l'Aide ; aucun calcul ne s'en sert.
export const REPERES_W = [
  ['moins de 150', 'farine faible'],
  ['150 à 220', 'pain courant'],
  ['220 à 300', 'pâte résistante, panification longue'],
]
export const REPERES_PL = [
  ['moins de 0,5', 'pâte très extensible'],
  ['environ 0,7 à 1', 'équilibre favorable aux pains'],
  ['plus de 1', 'pâte très tenace'],
]

export const PATE = { defaut: 24, min: 23, max: 25 }

// Base à trois facteurs (eau + pièce + farine) pour une pâte à 24 °C.
// levure : fourchette de départ en levure fraîche, en % de la farine totale.
export const PETRISSAGES = {
  main: { nom: 'À la main', detail: 'lent', levure: [1, 1.3], base: 70, origine: 'Wikipédia : environ 70 en pétrissage lent. L’appliquer au pétrissage à la main est une estimation.' },
  robot: { nom: 'Robot', detail: 'vitesse lente', levure: [1, 1.3], base: 65, origine: 'Repère ENSMIC : environ 65 en vitesse lente.' },
  petrin: { nom: 'Pétrin', detail: 'amélioré', levure: [1.5, 1.8], base: 58, origine: 'Repère ENSMIC : 58 en pétrissage amélioré.' },
  intensif: { nom: 'Pétrin', detail: 'intensifié', levure: [1.8, 2.2], base: 54, origine: 'Repère ENSMIC : 54 en pétrissage intensifié.' },
}

// Pointage au levain liquide, en heures : [température de pâte, 5 %, 10 %, 20 % de levain].
export const POINTAGE_LEVAIN = [
  [20, [12, 14], [9, 10], [6, 7]],
  [22, [10, 11.5], [7, 8.5], [5, 6]],
  [24, [8.5, 9.5], [6, 7], [4, 5]],
  [26, [7.5, 8.5], [5.5, 6], [3.5, 4.5]],
  [28, [6.25, 7.25], [4.5, 5.25], [3, 3.75]],
]
export const DOSES_POINTAGE = [5, 10, 20]

// Pointage à environ 2 % de levure fraîche, en heures.
export const POINTAGE_LEVURE = [
  [17, [3, 4]], [20, [1.75, 2.5]], [24, [1, 1.5]], [28, [0.75, 1]],
]
export const APPRET = { levain: [60, 180], levure: [45, 60] } // minutes
export const FROID = [12, 16] // heures, à 4-6 °C

export const FORMES = {
  boule: { nom: 'Boule' },
  batard: { nom: 'Bâtard' },
  baguette: { nom: 'Baguette' },
  cocotte: { nom: 'Cocotte' },
  ouvert: { nom: 'Moule ouvert', moule: true },
  ferme: { nom: 'Moule fermé', moule: true },
}

// Repères par poids de pâte d'une pièce : t en °C, m en minutes au total.
const BOULES = [
  { poids: 500, nom: 'Boule 500 g', t: [230, 230], m: [30, 35] },
  { poids: 750, nom: 'Boule ou miche 750 g', t: [220, 230], m: [40, 45] },
  { poids: 1000, nom: 'Miche 1 kg', t: [220, 220], m: [45, 55], note: 'Ou départ à 240 °C puis 210-220 °C.' },
]
export const CUISSONS = {
  boule: BOULES,
  cocotte: BOULES,
  baguette: [{ poids: 250, nom: 'Baguette 250 g', t: [240, 250], m: [20, 22] }],
  batard: [{ poids: 375, nom: 'Bâtard 350-400 g', t: [230, 240], m: [25, 30] }, ...BOULES],
  ouvert: [{ poids: 500, nom: 'Moule ouvert 500 g', t: [200, 210], m: [35, 40] }],
  ferme: [
    { poids: 740, nom: 'Pain de mie, moule fermé, 740 g', t: [190, 190], m: [25, 30], note: 'Fiche école.' },
    { poids: 800, nom: 'Pain de mie au levain, moule Pullman, 800 g', t: [220, 220], m: [45, 50], phases: { t1: 220, m1: 15, t2: 175, m2: 33 }, note: '15 min à 220 °C, puis 175 °C.' },
  ],
}
export const PIECE_MAX = 1000

// Rafraîchis de référence, en parts [levain, farine, eau] ; aucun calcul ne s'en sert.
export const RAFRAICHIS_REF = [
  { nom: 'Liquide', parts: [1, 2, 2] },
  { nom: 'Dur générique', parts: [1, 2, 1] },
  { nom: 'Madre italien', parts: [1, 1, 0.5] },
]
