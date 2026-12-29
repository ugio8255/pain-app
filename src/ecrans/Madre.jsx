import { CREATION, nourrirDepuisLevain, nourrirPourObtenir } from '../lib/madre.js'
import { fmtG, fmtJour } from '../lib/format.js'
import { Avis, Choix, Nombre } from '../champs.jsx'

const VUES = [
  { id: 'creation', nom: 'Création' },
  { id: 'entretien', nom: 'Entretien' },
  { id: 'nourrissage', nom: 'Nourrissage' },
]

export default function Madre({ madre: m, modifier, recette, res }) {
  const maj = (v) => modifier('madre', v)
  const vue = VUES.some((v) => v.id === m.vue) ? m.vue : 'creation'
  return (
    <>
      <Choix cache legende="Rubrique" options={VUES} valeur={vue} onChange={(v) => maj({ vue: v })} />
      {vue === 'creation' && <Creation m={m} maj={maj} />}
      {vue === 'entretien' && <Entretien />}
      {vue === 'nourrissage' && <Nourrissage m={m} maj={maj} recette={recette} res={res} />}
    </>
  )
}

function Creation({ m, maj }) {
  const basculer = (j) => maj({ faits: m.faits.includes(j) ? m.faits.filter((x) => x !== j) : [...m.faits, j] })
  const dateDu = (j) => {
    const d = new Date(`${m.debut}T12:00`)
    d.setDate(d.getDate() + j - 1)
    return fmtJour(d)
  }
  return (
    <section>
      <h2>Créer son levain en 14 jours</h2>
      <p>Farine de force (W 280 et plus) et eau peu chlorée. Compter parfois une semaine de plus.</p>
      <div className="champ">
        <label htmlFor="debut">Date du jour 1</label>
        <input id="debut" type="date" value={m.debut} onChange={(e) => maj({ debut: e.target.value })} />
      </div>
      <p className="phrase">{m.faits.length} jour{m.faits.length > 1 ? 's' : ''} sur {CREATION.length} cochés</p>
      <ol className="jours">
        {CREATION.map((c) => (
          <li key={c.jour} className={m.faits.includes(c.jour) ? 'fait' : undefined}>
            <label>
              <input type="checkbox" checked={m.faits.includes(c.jour)} onChange={() => basculer(c.jour)} />
              <span>
                <b>Jour {c.jour} : {c.titre.toLowerCase()}</b>
                {m.debut && <small>{dateDu(c.jour)}</small>}
              </span>
            </label>
            <p>{c.gestes}</p>
            <p className="aide">{c.repos}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Entretien() {
  return (
    <>
      <section>
        <h2>Au réfrigérateur</h2>
        <p>Pour une ou deux fournées par semaine.</p>
        <ol className="liste">
          <li>Rafraîchir une fois par semaine en 1:1:0,5.</li>
          <li>Laisser 1 h à température ambiante, puis ranger à 4 °C en bocal couvert.</li>
          <li>Avant de panifier, faire deux ou trois rafraîchis rapprochés à 26–28 °C, jusqu'à ce qu'il double en 3 à 4 h.</li>
        </ol>
      </section>
      <section>
        <h2>À température ambiante</h2>
        <p>Pour une panification presque quotidienne : deux rafraîchis par jour, vers 18–20 °C entre les deux.</p>
      </section>
      <section>
        <h2>Reconnaître et corriger</h2>
        <dl className="definitions">
          <dt>Trop acide</dt>
          <dd>Odeur piquante, pâte collante et grisâtre. Couper en tranches, baigner 15 à 20 min dans de l'eau à 20 °C avec 2 g de sucre par litre, essorer, puis rafraîchir.</dd>
          <dt>Trop faible</dt>
          <dd>Il double en plus de 5 h. Rafraîchir deux ou trois fois de suite à 28 °C.</dd>
          <dt>En forme</dt>
          <dd>Pâte blanche, alvéoles allongées, odeur douce, goût à peine acidulé.</dd>
          <dt>Croûte sèche</dt>
          <dd>Retirer la croûte et n'utiliser que le cœur.</dd>
        </dl>
        <Avis niveau="danger" titre="Moisissure ou taches roses">Tout jeter, sans prélever le cœur, et stériliser le bocal.</Avis>
      </section>
      <section>
        <h2>Convertir</h2>
        <dl className="definitions">
          <dt>Liquide vers madre</dt>
          <dd>100 g de levain liquide + 50 g de farine = 150 g à 50 %.</dd>
          <dt>Madre vers liquide</dt>
          <dd>150 g de levain madre + 50 g d'eau = 200 g à 100 %.</dd>
        </dl>
        <p className="aide">Rafraîchir une ou deux fois après la conversion.</p>
      </section>
    </>
  )
}

function Nourrissage({ m, maj, recette, res }) {
  const parBesoin = m.calcul !== 'levain'
  const q = parBesoin ? nourrirPourObtenir(m.besoin, m.reserve) : nourrirDepuisLevain(m.levain)
  const recetteMadre = recette.agent === 'madre' ? Math.ceil(res.peser.agent) : null
  return (
    <>
      <section className="resultat">
        <h2>Nourrir en 1:1:0,5</h2>
        <dl className="peser trois">
          <div><dt>Levain</dt><dd>{fmtG(q.levain)}<i> g</i></dd></div>
          <div><dt>Farine</dt><dd>{fmtG(q.farine)}<i> g</i></dd></div>
          <div><dt>Eau</dt><dd>{fmtG(q.eau)}<i> g</i></dd></div>
        </dl>
        <p className="total">Total obtenu : <b>{fmtG(q.total)} g</b>, à 50 % d'hydratation</p>
      </section>
      <section>
        <h2>Partir de</h2>
        <Choix cache legende="Partir de" valeur={parBesoin ? 'besoin' : 'levain'} onChange={(calcul) => maj({ calcul })}
          options={[{ id: 'besoin', nom: 'Ce qu’il me faut' }, { id: 'levain', nom: 'Ce que j’ai' }]} />
        {parBesoin ? (
          <>
            <div className="grille">
              <Nombre label="Pour la recette" unite="g" valeur={m.besoin} min={0} max={10000} pas={10} onChange={(besoin) => maj({ besoin })} />
              <Nombre label="À garder ensuite" unite="g" valeur={m.reserve} min={10} max={2000} pas={10} onChange={(reserve) => maj({ reserve })} />
            </div>
            {recetteMadre !== null && recetteMadre !== m.besoin && (
              <button type="button" className="bouton" onClick={() => maj({ besoin: recetteMadre })}>Reprendre les {fmtG(recetteMadre)} g de ma recette</button>
            )}
          </>
        ) : (
          <Nombre label="Levain disponible" unite="g" valeur={m.levain} min={1} max={5000} pas={10} onChange={(levain) => maj({ levain })} />
        )}
        <p className="aide">Eau à 28–30 °C, pâte ferme et lisse, puis 3 à 4 h à 26–28 °C jusqu'à ce qu'il double.</p>
      </section>
    </>
  )
}
