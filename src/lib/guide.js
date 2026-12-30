// Guides d'assemblage. Durées en minutes, toujours en fourchettes ; ref = températures de la source.
import { adapterDuree, CREATIONS, G_PAR_OEUF, hauteurMoule, repartir } from './creations.js'
import { fmtFourchette, fmtN, fmtPct, fmtPlage } from './format.js'

const g = (x) => `${fmtN(x)} g`

export function construireGuide(id, { pesees: p, moule, poids }, t) {
  const c = CREATIONS[id]
  const levain = Boolean(p.levain)
  const mie = c.famille === 'mie'
  const couvercle = Boolean(moule?.couvercle)
  const etapes = []
  const ajouter = (cle, titre, texte, { duree, ref, provisoire = false } = {}) => {
    const d = duree && (ref ? adapterDuree(duree, ref, t) : { duree, estimee: false })
    etapes.push({
      id: cle, titre, texte, provisoire: provisoire || Boolean(d?.estimee),
      duree: d && fmtFourchette(d.duree),
      note: d?.estimee ? `Durée estimée pour ${fmtN(t)} °C, à partir de ${fmtFourchette(duree)} à ${fmtPlage(ref)} °C.` : null,
    })
  }
  const oeufs = p.oeufs ? `${g(p.oeufs)} d'œufs (environ ${fmtPct(Math.round((p.oeufs / G_PAR_OEUF) * 2) / 2)} œufs)` : ''

  if (levain) {
    // Proportions de la source du pain de mie : 7 g de levain mûr, 71 g de farine, 71 g d'eau.
    const l = repartir(p.levain, { chef: 7, farine: 71, eau: 71 })
    ajouter('levain', 'Préparer le levain', `Mélanger ${g(l.chef)} de levain mûr, ${g(l.farine)} de farine et ${g(l.eau)} d'eau, soit ${g(p.levain)}. Prévoir un peu plus pour les pertes et pour garder du levain. Prêt quand il est gonflé et plein de bulles.`,
      { duree: [660, 720], ref: [23, 24], provisoire: !mie })
  }

  if (id === 'mieLevain') {
    const e = repartir(p.eau, { autolyse: 305, ajout: 25 })
    ajouter('melange', 'Mélanger, puis autolyse', `Mélanger à vitesse lente ${g(p.farine)} de farine, ${g(p.lait)} de lait, ${g(e.autolyse)} d'eau et les ${g(p.levain)} de levain. Couvrir et laisser reposer. Viser une pâte à environ 25 °C.`, { duree: [30, 30] })
    ajouter('ajouts', 'Ajouter miel, sel et eau', `Ajouter ${g(p.miel)} de miel, ${g(p.sel)} de sel et les ${g(e.ajout)} d'eau restants. Pétrir jusqu'à ce que la pâte s'accroche au crochet.`, { duree: [8, 10] })
    ajouter('beurre', 'Incorporer le beurre', `Ajouter ${g(p.beurre)} de beurre à température ambiante, morceau par morceau, en attendant que chacun soit absorbé. La pâte reste très souple.`, { duree: [5, 8] })
    ajouter('pointage', 'Pointage avec rabats', 'Trois séries de rabats espacées de 30 min, la première après 30 min, puis repos couvert. Prêt vers +40 % de volume : pâte bombée et pleine de bulles.', { duree: [240, 300], ref: [23, 24] })
  } else if (id === 'mieLevure') {
    ajouter('melange', 'Mélanger', `Mélanger ${g(p.farine)} de farine, ${g(p.sucre)} de sucre et ${g(p.sel)} de sel. Ajouter ${g(p.levure)} de levure fraîche, ${g(p.lait)} de lait tiédi à 25-30 °C, ${g(p.eau)} d'eau et ${g(p.beurre)} de beurre fondu. Pétrir à petite vitesse jusqu'à ce que tout soit lié. Pas d'autolyse dans cette formule.`)
    ajouter('petrissage', 'Pétrir', 'Pétrir à vitesse moyenne. La pâte se décolle de la cuve et s’étire en un voile fin sans se déchirer.', { duree: [8, 10] })
    ajouter('pointage', 'Pointage', 'Laisser lever couvert, sans rabats, jusqu’à ce que le volume double. Chasser ensuite le gaz avec le poing.', { duree: [30, 60], ref: [28, 30] })
  } else if (id === 'briocheLevure') {
    ajouter('melange', 'Mélanger sans le beurre', `Garder ${g(p.beurre)} de beurre au frais. Mettre dans la cuve ${oeufs}, ${g(p.sucre)} de sucre et ${g(p.sel)} de sel, puis ${g(p.farine)} de farine (moitié T55, moitié gruau). Émietter ${g(p.levure)} de levure fraîche sur la farine, à l'écart du sel. Pas d'autolyse dans cette formule.`)
    ajouter('petrissage', 'Pétrir', 'Pétrir longtemps, jusqu’à une pâte lisse et très élastique, avant tout ajout de beurre. Durée indiquée au robot, en vitesse 3 sur 10.', { duree: [30, 30] })
    ajouter('beurre', 'Incorporer le beurre', 'Ajouter le beurre froid en gros cubes, un quart à la fois. Continuer jusqu’à ce que la pâte soit brillante et ne colle plus à la cuve.')
    ajouter('pointage', 'Pointage', 'Laisser lever couvert à température ambiante, sans rabats.', { duree: [60, 60] })
    ajouter('froid', 'Repos au réfrigérateur', 'Filmer au contact. Une nuit est l’idéal : la pâte froide se façonne mieux.', { duree: [240, 720] })
  } else {
    ajouter('melange', 'Mélanger sans le beurre', `Mélanger ${oeufs}, ${g(p.sucre)} de sucre, ${g(p.lait)} de lait froid et ${g(p.levain)} de levain. Ajouter ${g(p.sel)} de sel, ${g(p.farine)} de farine blanche et ${g(p.farineComplete)} de farine complète. Laisser reposer couvert.`, { duree: [10, 10] })
    ajouter('petrissage', 'Pétrir', 'Pétrir jusqu’à ce que la pâte se décolle des parois.', { duree: [4, 6] })
    ajouter('beurre', 'Incorporer le beurre', `Ajouter ${g(p.beurre)} de beurre souple, non fondu, morceau par morceau. Si la pâte chauffe trop, la refroidir 15 min.`, { duree: [8, 10] })
    ajouter('pointage', 'Pointage avec rabats', 'Deux séries de rabats espacées de 30 min, la première 30 min après le pétrissage. Laisser gonfler, puis passer au froid.', { duree: [60, 120], ref: [22, 24], provisoire: true })
    ajouter('froid', 'Repos au réfrigérateur', 'Couvrir. Une nuit est possible : la pâte froide se façonne mieux.', { duree: [60, 120] })
  }

  const carre = moule && moule.forme !== 'rectangulaire'
  if (mie) {
    ajouter('faconnage', 'Façonner', `${id === 'mieLevain' ? 'Bouler, puis laisser détendre 30 à 35 min. ' : ''}${carre
      ? `Former une seule boule serrée de ${g(poids)} et la poser au centre du moule graissé, soudure dessous. Façonnage adapté : la source utilise un moule long.`
      : `Rouler les ${g(poids)} en un cylindre serré de la longueur du moule. Le poser dans le moule graissé, soudure dessous.`}${couvercle ? ' Graisser aussi le couvercle.' : ''}`, { provisoire: Boolean(carre) })
  } else {
    const b = carre ? repartir(poids, { a: 1, b: 1, c: 1, d: 1 }) : repartir(poids, { a: 5, b: 5, c: 6, d: 6 })
    ajouter('faconnage', 'Diviser et bouler', carre
      ? `Diviser en 4 boules d'environ ${g(b.a)}. Les disposer dans le moule graissé, côté lisse vers le haut. Division adaptée : la source utilise un moule long.`
      : `Diviser en 4 : 2 boules d'environ ${g(b.a)} aux extrémités, 2 d'environ ${g(b.c)} au centre, où la pâte lève moins. Les poser dans le moule graissé, côté lisse vers le haut.`, { provisoire: Boolean(carre) || levain })
  }

  const h = moule ? hauteurMoule(moule) : null
  const bord = h ? ` (moule de ${fmtPct(h)} cm)` : ''
  const signe = mie
    ? couvercle
      ? `Laisser le couvercle un peu ouvert pour surveiller. Prêt quand la pâte arrive juste sous le bord${bord}, avant de toucher le couvercle.`
      : `Couvrir. Prêt quand la pâte arrive presque au bord du moule${bord}.`
    : `Filmer sans serrer. Prêt quand la brioche atteint les bords du moule${bord}.`
  const appret = {
    mieLevain: { duree: [165, 180], ref: [23, 24] },
    mieLevure: { duree: [30, 45], ref: [28, 28] },
    briocheLevain: { duree: [150, 180], ref: [22, 24], provisoire: true },
    briocheLevure: { duree: [90, 150], ref: [20, 25] },
  }[id]
  ajouter('appret', 'Apprêt dans le moule', signe, appret)

  // Cuisson : repère de la source, avec réserve si le poids de pâte s'en écarte.
  const [pmin, pmax] = c.poidsCuisson
  const lourd = poids > pmax * 1.15
  const leger = poids < pmin * 0.85
  const reserve = lourd
    ? ` Repère établi pour ${fmtPlage([pmin, pmax])} g : avec ${g(poids)}, compter plus long, sans durée sourcée. Baisser un peu le four si la croûte fonce, et se fier à la température à cœur.`
    : leger ? ` Repère établi pour ${fmtPlage([pmin, pmax])} g : avec ${g(poids)}, contrôler plus tôt.` : ''
  let cuisson
  let duree
  if (id === 'mieLevain') {
    cuisson = `${couvercle ? 'Fermer le couvercle.' : 'Sans couvercle, dorer à l’œuf battu avec un peu de lait.'} Enfourner à 220 °C pendant 15 min, puis baisser à 175 °C.`
    duree = [45, 50]
  } else if (id === 'mieLevure') {
    cuisson = `${couvercle ? 'Fermer complètement le couvercle.' : 'La source cuit avec un couvercle : sans lui, surveiller la couleur.'} Préchauffer à 220 °C, puis baisser à 180 °C dès l'enfournement (four ventilé).`
    duree = [35, 45] // King Arthur : 35-45 min à 177 °C ; Chef Philippe : 45 min à 180 °C
  } else {
    cuisson = `${couvercle ? 'Cuire sans le couvercle. ' : ''}Dorer délicatement à l'œuf battu. Enfourner à 180 °C.`
    duree = [30, 40]
  }
  ajouter('cuisson', 'Cuire', `${cuisson}${reserve}`, { duree, provisoire: lourd || leger || levain && !mie || (id === 'mieLevure' && !couvercle) })
  ajouter('coeur', 'Contrôler à cœur', `Viser ${fmtPlage(c.coeur)} °C au centre. En dessous, prolonger de 5 min et mesurer à nouveau.`)
  ajouter('demoulage', 'Démouler et refroidir', {
    mieLevain: 'Attendre 10 min, démouler, puis laisser refroidir complètement sur une grille avant de trancher : 1 à 2 h.',
    mieLevure: 'Démouler à chaud sur une grille, puis laisser refroidir complètement avant de trancher.',
  }[id] ?? 'Attendre 2 min, démouler, puis laisser refroidir complètement sur une grille avant de trancher.')
  return etapes
}

