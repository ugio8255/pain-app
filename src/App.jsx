import { useState } from 'react'
import { calculer } from './lib/calcul.js'
import { remettreDefauts, useEtat } from './etat.js'
import Calculateur from './ecrans/Calculateur.jsx'
import Planning from './ecrans/Planning.jsx'
import Madre from './ecrans/Madre.jsx'
import Aide from './ecrans/Aide.jsx'

const ONGLETS = {
  calcul: { nom: 'Calculateur', Ecran: Calculateur },
  planning: { nom: 'Planning', Ecran: Planning },
  madre: { nom: 'Levain madre', Ecran: Madre },
  aide: { nom: 'Aide', Ecran: Aide },
}

export default function App() {
  const { etat, setEtat, modifier, sauve } = useEtat()
  const res = calculer(etat.recette)
  const onglet = ONGLETS[etat.onglet] ? etat.onglet : 'calcul'
  const { nom, Ecran } = ONGLETS[onglet]

  const ouvrir = (id) => {
    setEtat((e) => ({ ...e, onglet: id }))
    window.scrollTo(0, 0)
  }
  // Changer la clé recrée l'écran : les saisies en cours et la pâte mesurée sont effacées aussi.
  const [remises, setRemises] = useState(0)
  const reinitialiser = () => {
    setEtat(remettreDefauts)
    setRemises((n) => n + 1)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <header><h1>{nom}</h1></header>
      <main>
        {!sauve && <p className="avis danger" role="alert">Sauvegarde impossible dans ce navigateur : les réglages seront perdus à la fermeture.</p>}
        <Ecran key={`${onglet}-${remises}`} recette={etat.recette} planning={etat.planning} madre={etat.madre} res={res} modifier={modifier} />
        {onglet === 'calcul' && <Reinitialiser key={remises} confirmer={reinitialiser} />}
        <p className="version">Version {__APP_VERSION__}</p>
      </main>
      <nav aria-label="Modules">
        {Object.entries(ONGLETS).map(([id, o]) => (
          <button key={id} type="button" aria-current={id === onglet ? 'page' : undefined} onClick={() => ouvrir(id)}>{o.nom}</button>
        ))}
      </nav>
    </>
  )
}

// Amène la question au milieu de l'écran, sinon la barre du bas cache ses boutons.
const montrer = (el) => { el?.scrollIntoView({ block: 'center' }) }

// Confirmation dans la page : certains navigateurs bloquent window.confirm, et rien ne se passait.
function Reinitialiser({ confirmer }) {
  const [demande, setDemande] = useState(false)
  if (!demande) return <button type="button" className="lien" onClick={() => setDemande(true)}>Revenir aux valeurs par défaut</button>
  return (
    <div className="avis attention" role="alert" ref={montrer}>
      <strong>Revenir aux valeurs par défaut ?</strong>
      <div>
        <p>Tous les réglages du calculateur seront remplacés. Le planning et le levain madre sont conservés.</p>
        <div className="actions">
          <button type="button" className="bouton" onClick={confirmer}>Oui, tout remettre</button>
          <button type="button" className="lien" onClick={() => setDemande(false)}>Annuler</button>
        </div>
      </div>
    </div>
  )
}
