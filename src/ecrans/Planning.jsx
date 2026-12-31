import { useEffect, useState } from 'react'
import { AGENTS } from '../lib/calcul.js'
import { construirePlanning, FROID_MAX, FROID_MIN, froidSansNuit } from '../lib/planning.js'
import { FROID } from '../lib/reperes.js'
import { fmtDuree, fmtHeure, fmtJour, versChamp } from '../lib/format.js'
import { Avis, Choix, Nombre } from '../champs.jsx'

const MODES = [
  { id: 'veille', nom: 'Pâte la veille', detail: 'cuisson le matin' },
  { id: 'jour', nom: 'Dans la journée', detail: 'tout le même jour' },
]
const RAFRAICHI = [
  { id: 'court', nom: 'Court', detail: 'quelques heures avant' },
  { id: 'nuit', nom: 'De nuit', detail: 'la nuit précédente' },
]

export default function Planning({ recette, res, planning: p, modifier }) {
  const maj = (v) => modifier('planning', v)
  const majCuisson = (v) => maj({ cuisson: { ...p.cuisson, ...v } })
  const [maintenant, setMaintenant] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setMaintenant(new Date()), 30000)
    return () => clearInterval(t)
  }, [])

  const params = {
    recette, res, mode: p.mode, pret: new Date(p.pret), froidH: p.froidH,
    rafraichi: p.rafraichi[p.mode], cuisson: p.cuisson,
  }
  const etapes = construirePlanning(params)
  const debut = etapes[0].debut
  const enRetard = debut < maintenant
  const w = res.melange ? res.melange.w : recette.w
  const nuit = etapes.filter((e) => e.nuit)
  const froidConseille = nuit.length && p.mode === 'veille' ? froidSansNuit(params) : null

  const auPlusTot = () => {
    // Départ dans 5 min, arrondi aux 5 min supérieures.
    const pas = 5 * 60000
    const depart = Math.ceil((Date.now() + pas) / pas) * pas
    maj({ pret: versChamp(new Date(depart + (params.pret - debut))) })
  }

  let jour = ''
  return (
    <>
      <section>
        <h2>Pain prêt</h2>
        <div className="champ">
          <label htmlFor="pret">Jour et heure voulus</label>
          <input id="pret" type="datetime-local" value={p.pret} onChange={(e) => e.target.value && maj({ pret: e.target.value })} />
        </div>
        <Choix legende="Organisation" options={MODES} valeur={p.mode} onChange={(mode) => maj({ mode })} />
        {p.mode === 'veille' && (
          <Nombre label="Apprêt au froid" unite="h" valeur={p.froidH} min={FROID_MIN} max={FROID_MAX} pas={0.5} onChange={(froidH) => maj({ froidH })} aide={`Repère : ${FROID[0]} à ${FROID[1]} h à 4-6 °C`} />
        )}
        {AGENTS[recette.agent].levain && (
          <Choix legende="Rafraîchi du levain" options={RAFRAICHI} valeur={p.rafraichi[p.mode]}
            onChange={(v) => maj({ rafraichi: { ...p.rafraichi, [p.mode]: v } })} />
        )}
      </section>

      <div aria-live="polite">
        {enRetard && (
          <Avis niveau="danger" titre="Trop tard pour cette heure">
            <p>Il aurait fallu commencer {fmtJour(debut).toLowerCase()} à {fmtHeure(debut)}.</p>
            <button type="button" className="bouton" onClick={auPlusTot}>Commencer maintenant</button>
          </Avis>
        )}
        {nuit.length > 0 && (
          <Avis niveau="attention" titre="Étape en pleine nuit">
            <p>{nuit.map((e) => `${e.titre} à ${fmtHeure(e.debut)}`).join(' ; ')}.</p>
            {froidConseille !== null
              ? <button type="button" className="bouton" onClick={() => maj({ froidH: froidConseille })}>Passer à {fmtDuree(froidConseille * 60)} au froid</button>
              : <p>Décaler l'heure du pain prêt{AGENTS[recette.agent].levain ? ' ou changer le rafraîchi du levain' : ''}.</p>}
          </Avis>
        )}
        {p.mode === 'veille' && p.froidH > 14 && w < 200 && (
          <Avis niveau="attention" titre="Long séjour au froid">{w ? `Avec une farine de W ${Math.round(w)}` : 'Force du mélange inconnue : par prudence'}, rester sous 14 h pour que la pâte garde sa tenue.</Avis>
        )}
      </div>

      <section>
        <h2>Déroulé</h2>
        <p className="aide">Horaires indicatifs, calés à l'intérieur des fourchettes. L'état de la pâte prime sur l'heure.</p>
        <ol className="deroule">
          {etapes.map((e) => {
            const j = fmtJour(e.debut)
            const nouveau = j !== jour
            jour = j
            const encours = e.debut <= maintenant && maintenant < e.fin
            return (
              <li key={e.id} className={encours ? 'encours' : undefined}>
                {nouveau && <h3>{j}</h3>}
                <div className="etape">
                  <time dateTime={versChamp(e.debut)}>{fmtHeure(e.debut)}</time>
                  <div>
                    <p className="titre">{e.titre} <span>{fmtDuree(e.duree)}</span></p>
                    <p>{e.texte}</p>
                  </div>
                </div>
              </li>
            )
          })}
          <li className="fin">
            {fmtJour(params.pret) !== jour && <h3>{fmtJour(params.pret)}</h3>}
            <div className="etape"><time dateTime={p.pret}>{fmtHeure(params.pret)}</time><p className="titre">Pain prêt</p></div>
          </li>
        </ol>
      </section>

      <section>
        <h2>Cuisson</h2>
        <p className="aide">Repères selon le poids et la forme : voir le calculateur. Mettre 0 min au 2e temps pour cuire à une seule température.</p>
        <div className="grille">
          <Nombre label="1er temps" unite="°C" valeur={p.cuisson.t1} min={150} max={300} pas={5} onChange={(t1) => majCuisson({ t1 })} />
          <Nombre label="Durée du 1er" unite="min" valeur={p.cuisson.m1} min={5} max={90} pas={5} onChange={(m1) => majCuisson({ m1 })} />
          <Nombre label="2e temps" unite="°C" valeur={p.cuisson.t2} min={150} max={300} pas={5} onChange={(t2) => majCuisson({ t2 })} />
          <Nombre label="Durée du 2e" unite="min" valeur={p.cuisson.m2} min={0} max={90} pas={5} onChange={(m2) => majCuisson({ m2 })} />
          <Nombre label="Préchauffage" unite="min" valeur={p.cuisson.prechauffage} min={10} max={90} pas={5} onChange={(prechauffage) => majCuisson({ prechauffage })} />
          <Nombre label="Ressuage" unite="min" valeur={p.cuisson.ressuage} min={0} max={240} pas={15} onChange={(ressuage) => majCuisson({ ressuage })} />
        </div>
      </section>
    </>
  )
}
