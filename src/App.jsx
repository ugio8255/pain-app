import { calculer } from './lib/calcul.js'
import { controle, defauts, useEtat } from './etat.js'
import Calculateur from './ecrans/Calculateur.jsx'
import Planning from './ecrans/Planning.jsx'
import Madre from './ecrans/Madre.jsx'
import Aide from './ecrans/Aide.jsx'
import { CONTROLE } from './lib/reperes.js'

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
  const remplacer = (question, recette) => {
    if (window.confirm(`${question} La recette actuelle sera remplacée ; le planning et le levain madre sont conservés.`)) setEtat((e) => ({ ...e, recette }))
  }

  return (
    <>
      <header><h1>{nom}</h1></header>
      <main>
        {!sauve && <p className="avis danger" role="alert">Sauvegarde impossible dans ce navigateur : les réglages seront perdus à la fermeture.</p>}
        <Ecran key={onglet} recette={etat.recette} planning={etat.planning} madre={etat.madre} res={res} modifier={modifier} />
        {onglet === 'calcul' && (
          <>
            <button type="button" className="lien" onClick={() => remplacer(`Charger le pain du ${CONTROLE.date} ?`, controle())}>Charger mon pain du {CONTROLE.date}</button>
            <button type="button" className="lien" onClick={() => remplacer('Revenir aux valeurs par défaut ?', defauts())}>Revenir aux valeurs par défaut</button>
          </>
        )}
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
