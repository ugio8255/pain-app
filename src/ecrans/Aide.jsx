import { calculer, EAU_MAX, temperatureEau } from '../lib/calcul.js'
import { DOSES_POINTAGE, POINTAGE_LEVAIN, POINTAGE_LEVURE, RAFRAICHIS_REF, REPERES_PL, REPERES_W, TYPES_FARINE } from '../lib/reperes.js'
import { CONFIANCE, SOURCES, VALEURS } from '../lib/sources.js'
import { defauts } from '../etat.js'
import { fmtG, fmtN, fmtPart, fmtPct, fmtPlage, fmtTemp } from '../lib/format.js'

const recette = defauts()
const ex = calculer(recette)
const eau = temperatureEau({ ...recette, agent: 'fraiche', petrissage: 'robot', bases: { robot: 65 }, tPate: 24, tPiece: 21, tFarine: 20, tLevain: 21 })
// Contrôle : l'exemple du livre, puis la base à la main dans les mêmes conditions.
const sansLevain = { ...recette, agent: 'fraiche', petrissage: 'main', tPate: 24, tPiece: 22, tFarine: 20 }
const repere = temperatureEau({ ...sansLevain, bases: { main: 60 } })
const main = temperatureEau({ ...sansLevain, bases: { main: 70 } })
const cendres = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2 })

export default function Aide() {
  return (
    <>
      <section>
        <h2>Comment lire les chiffres</h2>
        <p>Les poids et les pourcentages sont des calculs exacts. L'hydratation conseillée, les temps et la cuisson sont des repères, donnés en fourchettes.</p>
        <dl className="definitions">
          <dt>Confirmé</dt><dd>Lu dans au moins une source citée, sans contradiction relevée.</dd>
          <dt>Varie selon les sources</dt><dd>Les sources donnent des chiffres différents.</dd>
          <dt>Estimation</dt><dd>Pas de source vérifiée : à ajuster par l'expérience.</dd>
        </dl>
      </section>

      <Rubrique titre="Pourcentage du boulanger et levain" valeurs="pourcentage">
        <p>La farine totale vaut toujours 100 %. Chaque ingrédient se compare à elle. Le levain contient de la farine et de l'eau : on les compte avec le reste.</p>
        <p className="exemple">
          {fmtG(ex.peser.farine)} g de farine, {fmtG(ex.peser.eau)} g d'eau, {fmtG(ex.peser.agent)} g de levain liquide, {fmtG(ex.peser.sel)} g de sel.
          Le levain apporte {fmtG(ex.farineLevain)} g de farine et {fmtG(ex.eauLevain)} g d'eau. Farine totale {fmtG(ex.farineTotale)} g,
          levain {fmtPct(Math.round(ex.pct.agent * 10) / 10)} %, sel {fmtPct(Math.round(ex.pct.sel * 10) / 10)} %.
        </p>
        <p>Un levain madre à 50 % est plus sec : 150 g contiennent 100 g de farine et 50 g d'eau.</p>
      </Rubrique>

      <Rubrique titre="Hydratation réelle" valeurs="hydratation">
        <p>C'est toute l'eau divisée par toute la farine, levain compris.</p>
        <p className="exemple">{fmtG(ex.peser.eau)} + {fmtG(ex.eauLevain)} = {fmtG(ex.eauTotale)} g d'eau, pour {fmtG(ex.farineTotale)} g de farine : {fmtPct(ex.hydratationReelle)} %.</p>
        <p>L'eau absorbée varie d'une farine à l'autre, même à type égal : partir du bas de la fourchette et ajouter l'eau peu à peu.</p>
      </Rubrique>

      <Rubrique titre="Farines françaises" valeurs="farines">
        <table className="texte">
          <caption>Types T45 à T150, cendres environ</caption>
          <thead><tr><th scope="col">Type</th><th scope="col">Cendres</th><th scope="col">Farine et usages</th></tr></thead>
          <tbody>{TYPES_FARINE.map((f) => <tr key={f.type}><th scope="row">{f.type}</th><td>{cendres.format(f.cendres)} %</td><td><b>{f.nature}</b> : {f.usages}</td></tr>)}</tbody>
        </table>
        <p>Le type T indique le taux de cendres, donc le degré d'extraction : plus il est haut, plus la farine garde l'enveloppe du grain. Il ne donne directement ni la force boulangère, ni l'absorption exacte.</p>
        <Reperes titre="Force W" lignes={REPERES_W} />
        <p>Le W mesure la force de la pâte à l'alvéographe. D'autres conventions existent, avec d'autres seuils : ce sont des repères, pas des frontières absolues. Le W seul ne suffit ni à choisir une farine, ni à calculer une hydratation exacte.</p>
        <p><b>Mélange de deux farines :</b> l'application n'estime la force que si les deux W sont connus. C'est une moyenne pondérée, pas une mesure.</p>
        <details>
          <summary>Facultatif : protéines, P/L, Hagberg</summary>
          <div className="contenu">
            <p>Ces critères sont rarement sur les paquets. L'application ne les demande pas : on peut s'en passer.</p>
            <p><b>Protéines.</b> Leur teneur est liée à la capacité de former le gluten. Elle ne suffit pas à elle seule : leur qualité compte aussi.</p>
            <Reperes titre="Rapport P/L : ténacité sur extensibilité" lignes={REPERES_PL} />
            <p><b>Temps de chute de Hagberg.</b> Il renseigne sur l'activité enzymatique. Zone de référence : 150 à 250 secondes. Plus court, l'activité est forte et la mie peut coller ; plus long, elle est faible et la pousse peut ralentir. Il ne dit rien de la force, et un ajout de malt par le meunier le modifie.</p>
          </div>
        </details>
      </Rubrique>

      <Rubrique titre="Température de l'eau" valeurs="eau">
        <p>La température de la pâte règle la vitesse de fermentation. L'eau est l'ingrédient le plus facile à chauffer ou refroidir : on s'en sert pour viser 24 °C en fin de pétrissage. Pétrir chauffe aussi la pâte, d'où une base plus basse en machine.</p>
        <dl className="definitions">
          <dt>Température de base</dt><dd>Un total de réglage. Elle dépend du pétrissage, de la farine, de la recette et de la température finale visée.</dd>
          <dt>Température de l'eau</dt><dd>Le résultat : base − pièce − farine, puis la part du levain.</dd>
          <dt>Pâte visée</dt><dd>Celle à mesurer en fin de pétrissage, de 23 à 25 °C.</dd>
        </dl>
        <p className="exemple">À la levure, au robot : base {fmtPct(eau.base)} − pièce 21 − farine 20 = eau à {fmtN(eau.tEau)} °C.</p>
        <p>Le levain compte aussi, selon son poids. Il ajoute un quatrième terme à la base, puis sa température est retirée comme les autres. Plus il est froid, plus l'eau doit être chaude.</p>
        <p className="exemple">{fmtG(ex.peser.agent)} g de levain face à {fmtG(ex.peser.eau)} g d'eau ajoutée comptent pour {fmtPart(ex.poidsLevain)}. La base passe de {fmtPct(recette.bases.main)} à {fmtPct(ex.base)}. Puis {fmtPct(ex.base)} − pièce {recette.tPiece} − farine {recette.tFarine} − {fmtPart(ex.poidsLevain)} × levain {recette.tLevain} = eau à {fmtTemp(ex.tEauIdeale)} °C.</p>
        <p><b>Repère professionnel :</b> base généralement entre 50 et 75 °C, autour de 60 °C pour un pétrissage modéré avec une farine classique.</p>
        <p className="exemple">Base 60 − pièce 22 − farine 20 = eau à {fmtN(repere.tEau)} °C.</p>
        <p>Ce repère ne remplace pas la base de 70 réglée ici pour la main : ni le pétrissage, ni la température finale ne sont les mêmes. Pour finir à 24 °C, une base de 60 suppose que le pétrissage réchauffe la pâte d'environ {fmtN(repere.echauffement)} °C ; une base de 70, de moins de 1 °C. Dans les mêmes conditions, la base 70 donne une eau à {fmtN(main.tEau)} °C. C'est une estimation : seule la mesure de la pâte la confirme.</p>
        <p><b>Après mesure :</b> pâte trop froide, monter la base ; pâte trop chaude, la baisser. Compter 3 × l'écart, pour la prochaine pétrissée.</p>
        <p className="exemple">Pâte à 22 °C au lieu de 24 : base + 6. Pâte à 26 °C : base − 6. L'eau change d'autant, un peu plus avec du levain.</p>
      </Rubrique>

      <Rubrique titre="Pointage et apprêt" valeurs="temps">
        <p>Les temps sont des fourchettes car la vigueur du levain, la farine et la température changent d'un jour à l'autre. C'est la pâte qui décide.</p>
        <p><b>Fin du pointage au levain :</b> +40 à 50 % de volume avec 20 % de levain, environ +75 % avec 10 %, doublement avec 5 %. À la levure, le volume double.</p>
        <p><b>Fin de l'apprêt :</b> appuyer un doigt fariné. L'empreinte revient vite : attendre. Lentement : enfourner. Pas du tout : enfourner tout de suite.</p>
        <table>
          <caption>Levain liquide, en heures, pâte blanche à 70-75 %</caption>
          <thead><tr><th scope="col">Pâte</th>{DOSES_POINTAGE.map((d) => <th key={d} scope="col">{d} %</th>)}</tr></thead>
          <tbody>{POINTAGE_LEVAIN.map(([t, ...f]) => <tr key={t}><th scope="row">{t} °C</th>{f.map((x, i) => <td key={i}>{fmtPlage(x)}</td>)}</tr>)}</tbody>
        </table>
        <table>
          <caption>Levure fraîche à 2 %, en heures (estimation)</caption>
          <tbody>{POINTAGE_LEVURE.map(([t, f]) => <tr key={t}><th scope="row">{t} °C</th><td>{fmtPlage(f)}</td></tr>)}</tbody>
        </table>
        <p className="exemple">Avec 20 % de levain, une pâte à 24 °C pointe en 4 à 5 h, mais en 6 à 7 h à 20 °C.</p>
      </Rubrique>

      <Rubrique titre="Cuisson" valeurs="cuisson">
        <p>Elle dépend du poids de pâte de chaque pièce et de sa forme, pas du poids de farine. Une baguette fine cuit deux fois plus vite qu'une miche.</p>
        <p className="exemple">1 000 g de pâte en une boule se lisent sur la ligne « miche 1 kg ». Divisée en deux, chaque pièce de 500 g suit la ligne « boule 500 g ».</p>
        <p>Une sonde au centre du pain est le contrôle le plus fiable : 96 à 98 °C, ou 93 à 95 °C pour un pain de mie.</p>
      </Rubrique>

      <Rubrique titre="Levure boulangère" valeurs="levure">
        <p>Les trois formes ne s'emploient pas de la même façon.</p>
        <dl className="definitions">
          <dt>Fraîche</dt><dd>En cube. L'émietter dans la farine ou la délayer dans l'eau.</dd>
          <dt>Sèche active</dt><dd>La réhydrater 10 à 15 min dans un liquide tiède, sauf indication contraire du fabricant.</dd>
          <dt>Sèche instantanée</dt><dd>En général, la mélanger directement à la farine. Suivre le sachet.</dd>
        </dl>
        <p className="exemple">Conversion indicative : sèche ≈ fraîche ÷ 3. Ainsi, 15 g de fraîche donnent environ 5 g de sèche.</p>
        <p><b>Sel :</b> éviter qu'il reste longtemps concentré au contact de la levure. Les disperser séparément dans la farine.</p>
        <p><b>Sucre et matières grasses :</b> en quantité importante, ils peuvent ralentir la fermentation.</p>
        <p><b>Température de la pâte :</b> zone favorable autour de 24 à 28 °C. Au-delà d'environ 35 °C, la levure souffre ; au-delà de 45 °C, ses cellules sont détruites.</p>
        <p>C'est pourquoi l'application plafonne l'eau calculée à {EAU_MAX} °C : une marge de prudence sous le seuil de destruction, car la levure peut toucher l'eau avant qu'elle ne refroidisse.</p>
        <p><b>Conservation :</b> levure fraîche au réfrigérateur, entre 0 et 4 °C, dans la limite de la date du produit. La congélation est possible, mais peut réduire son activité.</p>
      </Rubrique>

      <Rubrique titre="Levain naturel et rafraîchis" valeurs="levain">
        <dl className="definitions">
          <dt>Levain liquide</dt><dd>Environ 100 % d'hydratation. Fermentation plus rapide, goût plutôt lactique et doux.</dd>
          <dt>Levain dur générique</dt><dd>Environ 50 % d'hydratation. Fermentation plus lente, acidité acétique souvent plus marquée.</dd>
          <dt>Levain tout point</dt><dd>Levain mûr, prêt à incorporer : bien gonflé, aéré, d'odeur équilibrée. Repère : il double en 4 à 6 h environ à 20-25 °C après le rafraîchi, selon la farine et son état.</dd>
        </dl>
        <table>
          <caption>Rafraîchis de référence, en parts</caption>
          <thead><tr><th scope="col">Type</th><th scope="col">Levain</th><th scope="col">Farine</th><th scope="col">Eau</th></tr></thead>
          <tbody>{RAFRAICHIS_REF.map((x) => <tr key={x.nom}><th scope="row">{x.nom}</th>{x.parts.map((n, i) => <td key={i}>{fmtPct(n)}</td>)}</tr>)}</tbody>
        </table>
        <p><b>Ne pas confondre :</b> le levain madre italien est ferme lui aussi, mais il s'entretient en 1:1:0,5 à 26-28 °C. Le rafraîchi 1:2:1 du levain dur générique ne remplace pas cette méthode, décrite dans l'onglet Levain madre.</p>
        <p><b>Entretien des levains liquide et dur :</b> un rafraîchi par jour à température ambiante, autour de 20-24 °C ; un par semaine au réfrigérateur, comme référence.</p>
        <p><b>Après le froid :</b> sortir le levain 24 h à 2 jours avant de panifier et le réactiver par un ou plusieurs rafraîchis, selon son activité.</p>
        <p><b>Sel :</b> jamais dans le levain d'entretien. Il va dans la pâte finale.</p>
      </Rubrique>

      <Rubrique titre="Levain madre" valeurs="madre">
        <p>Il est prêt quand il double en 3 à 4 h à 26-28 °C, plusieurs fois de suite, avec une odeur de yaourt et non de vinaigre.</p>
        <p className="exemple">Nourrir 50 g de madre : 50 g de farine et 25 g d'eau, soit 125 g.</p>
      </Rubrique>
    </>
  )
}

function Reperes({ titre, lignes }) {
  return (
    <table className="texte">
      <caption>{titre}</caption>
      <tbody>{lignes.map(([valeur, sens]) => <tr key={valeur}><th scope="row">{valeur}</th><td>{sens}</td></tr>)}</tbody>
    </table>
  )
}

function Rubrique({ titre, valeurs, children }) {
  return (
    <section className="rubrique">
      <h2>{titre}</h2>
      {children}
      <details>
        <summary>Valeurs, sources et confiance</summary>
        <ul className="valeurs">
          {VALEURS[valeurs].map((v) => (
            <li key={v.nom}>
              <p><b>{v.nom}</b> <span className={`confiance ${v.confiance}`}>{CONFIANCE[v.confiance]}</span></p>
              <p>{v.valeur}</p>
              {v.note && <p className="aide">{v.note}</p>}
              <p className="aide">{v.sources.length ? v.sources.map((id, i) => {
                const s = SOURCES[id]
                return <span key={id}>{i > 0 && ' ; '}{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.nom}</a> : s.nom}{s.lue === false && ' (page non revérifiée)'}</span>
              }) : 'Sans source vérifiée.'}</p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
