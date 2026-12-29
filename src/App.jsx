import { calculer } from './lib/calcul.js'
import { exemple, useEtat } from './etat.js'
import Calculateur from './ecrans/Calculateur.jsx'
import Planning from './ecrans/Planning.jsx'
import Madre from './ecrans/Madre.jsx'

const ONGLETS = {
  calcul: { nom: 'Calculateur', Ecran: Calculateur },
  planning: { nom: 'Planning', Ecran: Planning },
  madre: { nom: 'Levain madre', Ecran: Madre },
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
    if (!window.confirm('Remplacer la recette et le planning par l’exemple ? Le suivi du levain madre est conservé.')) return
    const { recette, planning } = exemple()
    setEtat((e) => ({ ...e, recette, planning }))
  }

  return (
    <>
      <header><h1>{nom}</h1></header>
      <main>
        {!sauve && <p className="avis danger" role="alert">Sauvegarde impossible dans ce navigateur : les réglages seront perdus à la fermeture.</p>}
        <Ecran key={onglet} recette={etat.recette} planning={etat.planning} madre={etat.madre} res={res} modifier={modifier} />
        {onglet !== 'madre' && <button type="button" className="lien" onClick={reinitialiser}>Revenir à l'exemple</button>}
      </main>
      <nav aria-label="Modules">
        {Object.entries(ONGLETS).map(([id, o]) => (
          <button key={id} type="button" aria-current={id === onglet ? 'page' : undefined} onClick={() => ouvrir(id)}>{o.nom}</button>
        ))}
      </nav>
    </>
  )
}
