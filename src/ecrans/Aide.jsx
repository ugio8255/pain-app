import { calculer, temperatureEau } from '../lib/calcul.js'
import { CONTROLE, DOSES_POINTAGE, POINTAGE_LEVAIN, POINTAGE_LEVURE } from '../lib/reperes.js'
import { CONFIANCE, SOURCES, VALEURS } from '../lib/sources.js'
import { controle } from '../etat.js'
import { fmtG, fmtN, fmtPct, fmtPlage } from '../lib/format.js'

const recette = controle()
const ex = calculer(recette)
const eau = temperatureEau({ ...recette, agent: 'fraiche', petrissage: 'robot', bases: { robot: 65 }, tPate: 24, tPiece: 21, tFarine: 20, tLevain: 21 })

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
          Le pain du {CONTROLE.date} : {CONTROLE.farine} g de farine, {CONTROLE.eau} g d'eau, {CONTROLE.levain} g de levain liquide, {CONTROLE.sel} g de sel.
          Le levain apporte {fmtG(ex.farineLevain)} g de farine et {fmtG(ex.eauLevain)} g d'eau. Farine totale {fmtG(ex.farineTotale)} g,
          levain {fmtPct(Math.round(ex.pct.agent * 10) / 10)} %, sel {fmtPct(Math.round(ex.pct.sel * 10) / 10)} %.
        </p>
        <p>Un levain madre à 50 % est plus sec : 150 g contiennent 100 g de farine et 50 g d'eau.</p>
      </Rubrique>

      <Rubrique titre="Hydratation réelle" valeurs="hydratation">
        <p>C'est toute l'eau divisée par toute la farine, levain compris.</p>
        <p className="exemple">{CONTROLE.eau} + {fmtG(ex.eauLevain)} = {fmtG(ex.eauTotale)} g d'eau, pour {fmtG(ex.farineTotale)} g de farine : {fmtPct(ex.hydratationReelle)} %.</p>
        <p>Le type T (T55, T65, T150) mesure le raffinage, par le taux de cendres. Il ne dit rien de la force.</p>
        <p>Le W mesure la tenue du gluten : plus il est haut, mieux la pâte supporte l'eau et les longues pousses. Il est rarement écrit sur le paquet, et ne suffit pas à calculer une hydratation exacte.</p>
      </Rubrique>

      <Rubrique titre="Température de l'eau" valeurs="eau">
        <p>La température de la pâte règle la vitesse de fermentation. L'eau est l'ingrédient le plus facile à chauffer ou refroidir : on s'en sert pour viser 24 °C en fin de pétrissage. Pétrir chauffe aussi la pâte, d'où une base plus basse en machine.</p>
        <p className="exemple">À la levure, au robot : base {fmtPct(eau.base)} − pièce 21 − farine 20 = eau à {fmtN(eau.tEau)} °C.</p>
        <p>Le levain compte aussi, selon son poids. S'il est plus froid que la pâte visée, l'eau doit être un peu plus chaude pour compenser.</p>
        <p className="exemple">Pain du {CONTROLE.date} : {CONTROLE.levain} g de levain face à {CONTROLE.eau} g d'eau ajoutée comptent pour {fmtPct(ex.poidsLevain)}. Base {fmtPct(ex.base)} − pièce 21 − farine 20 − {fmtPct(ex.poidsLevain)} × levain 21 = eau à {fmtN(ex.tEau)} °C.</p>
        <p>Si la pâte sort à 22 °C au lieu de 24, augmenter la base de 3 × 2 = 6.</p>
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
        <p className="exemple">{CONTROLE.pate} g de pâte en une boule se lit sur la ligne « miche 1 kg ». Divisée en deux, chaque pièce de {CONTROLE.pate / 2} g suit la ligne « boule 500 g ».</p>
        <p>Une sonde au centre du pain est le contrôle le plus fiable : 96 à 98 °C, ou 93 à 95 °C pour un pain de mie.</p>
      </Rubrique>

      <Rubrique titre="Levain madre" valeurs="madre">
        <p>Il est prêt quand il double en 3 à 4 h à 26-28 °C, plusieurs fois de suite, avec une odeur de yaourt et non de vinaigre.</p>
        <p className="exemple">Nourrir 50 g de madre : 50 g de farine et 25 g d'eau, soit 125 g.</p>
      </Rubrique>
    </>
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
                return <span key={id}>{i > 0 && ' ; '}<a href={s.url} target="_blank" rel="noreferrer">{s.nom}</a>{s.lue === false && ' (page non revérifiée)'}</span>
              }) : 'Sans source vérifiée.'}</p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
