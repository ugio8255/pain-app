import { calculer } from './lib/calcul.js'
import { defauts, useEtat } from './etat.js'
import Calculateur from './ecrans/Calculateur.jsx'
import Creations from './ecrans/Creations.jsx'
import Planning from './ecrans/Planning.jsx'
import Madre from './ecrans/Madre.jsx'
import Aide from './ecrans/Aide.jsx'

const ONGLETS = {
  calcul: { nom: 'Calculateur', Ecran: Calculateur },
  creations: { nom: 'Créations', Ecran: Creations },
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
  const reinitialiser = () => {
    if (window.confirm('Revenir aux valeurs par défaut ? La recette actuelle sera remplacée ; tout le reste est conservé.')) setEtat((e) => ({ ...e, recette: defauts() }))
  }

  return (
    <>
      <header><h1>{nom}</h1></header>
      <main>
        {!sauve && <p className="avis danger" role="alert">Sauvegarde impossible dans ce navigateur : les réglages seront perdus à la fermeture.</p>}
        <Ecran key={onglet} recette={etat.recette} planning={etat.planning} madre={etat.madre} creations={etat.creations} res={res} modifier={modifier} />
        {onglet === 'calcul' && <button type="button" className="lien" onClick={reinitialiser}>Revenir aux valeurs par défaut</button>}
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
