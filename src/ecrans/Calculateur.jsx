import { AGENTS, FARINES, PETRISSAGES, POIDS_FARINE } from '../lib/calcul.js'
import { fmtDuree, fmtG, fmtN, fmtPct } from '../lib/format.js'
import { Avis, Choix, Nombre } from '../champs.jsx'

const agents = Object.entries(AGENTS).map(([id, a]) => ({ id, ...a }))
const petrissages = Object.entries(PETRISSAGES).map(([id, p]) => ({ id, nom: p.nom }))

export default function Calculateur({ recette: r, res, modifier }) {
  const agent = AGENTS[r.agent]
  const farine = FARINES[r.farine]
  const maj = (v) => modifier('recette', v)
  const majDose = (d) => maj({ doses: { ...r.doses, [r.agent]: d } })
  const nomAgent = agent.levain ? 'levain' : 'levure'

  return (
    <>
      <section className="resultat" aria-label="Quantités à peser">
        <h2>À peser</h2>
        <dl className="peser">
          <div><dt>Farine</dt><dd>{fmtG(res.peser.farine)}<i> g</i></dd></div>
          <div><dt>Eau à {fmtN(res.tEau)} °C</dt><dd>{fmtG(res.peser.eau)}<i> g</i></dd></div>
          <div><dt>{agent.nom}</dt><dd>{fmtG(res.peser.agent)}<i> g</i></dd></div>
          <div><dt>Sel</dt><dd>{fmtG(res.peser.sel)}<i> g</i></dd></div>
        </dl>
        <p className="total">Pâte totale : <b>{fmtG(res.total)} g</b>, hydratation réelle <b>{fmtPct(res.hydratationReelle)}{'\u00a0'}%</b></p>
      </section>

      <div aria-live="polite">
        {res.avertissements.map((a) => <Avis key={a.titre} niveau={a.niveau} titre={a.titre}>{a.texte}</Avis>)}
      </div>

      <section>
        <h2>Recette</h2>
        <div className="poids">
          <Nombre label="Poids de farine" unite="g" valeur={r.poidsFarine} min={POIDS_FARINE.min} max={POIDS_FARINE.max} pas={50}
            onChange={(poidsFarine) => maj({ poidsFarine })} />
          <div className="rapides" role="group" aria-label="Poids de farine rapides">
            {POIDS_FARINE.rapides.map((g) => (
              <button key={g} type="button" aria-pressed={r.poidsFarine === g} onClick={() => maj({ poidsFarine: g })}>
                {g < 1000 ? `${g} g` : `${fmtG(g / 1000)} kg`}
              </button>
            ))}
          </div>
          <p className="aide">De 100 g à 5 kg. Les pourcentages sont conservés, les poids suivent.</p>
        </div>
        <Choix legende="Agent levant" options={agents} valeur={r.agent} onChange={(id) => maj({ agent: id })} />
        <div className="champ">
          <label htmlFor="farine">Type de farine</label>
          <select id="farine" value={r.farine} onChange={(e) => {
            const w = FARINES[e.target.value].w
            maj({ farine: e.target.value, ...(w ? { w } : {}) })
          }}>
            {Object.entries(FARINES).map(([id, f]) => <option key={id} value={id}>{f.nom}</option>)}
          </select>
        </div>
        <div className="grille">
          {farine.w && (
            <Nombre label="Force" unite="W" valeur={r.w} min={80} max={420} pas={10} onChange={(w) => maj({ w })}
              aide={`Jusqu'à ${fmtN(res.hydratationMax)} % d'eau`} />
          )}
          <Nombre label="Hydratation" unite="%" valeur={r.hydratation} min={40} max={110} onChange={(hydratation) => maj({ hydratation })} aide="Hors levain" />
          <Nombre label="Eau" unite="g" valeur={res.peser.eau} min={r.poidsFarine * 0.4} max={r.poidsFarine * 1.1} pas={5}
            onChange={(g) => maj({ hydratation: (g / r.poidsFarine) * 100 })} aide="Liée à l'hydratation" />
          <Nombre label={`Part de ${nomAgent}`} unite="%" valeur={r.doses[r.agent]} min={agent.min} max={agent.max} pas={agent.pas} onChange={majDose} aide="Sur la farine pesée" />
          <Nombre label={`Poids de ${nomAgent}`} unite="g" valeur={res.peser.agent}
            min={(r.poidsFarine * agent.min) / 100} max={(r.poidsFarine * agent.max) / 100} pas={agent.levain ? 5 : 0.5}
            onChange={(g) => majDose((g / r.poidsFarine) * 100)} />
          <Nombre label="Sel" unite="%" valeur={r.sel} min={0} max={4} pas={0.1} onChange={(sel) => maj({ sel })} aide="Sur la farine totale" />
        </div>
      </section>

      <section>
        <h2>Températures</h2>
        <div className="grille">
          <Nombre label="Pièce" unite="°C" valeur={r.tPiece} min={10} max={40} onChange={(tPiece) => maj({ tPiece })} />
          <Nombre label="Farine" unite="°C" valeur={r.tFarine} min={0} max={40} onChange={(tFarine) => maj({ tFarine })} />
          <Nombre label="Pâte visée" unite="°C" valeur={r.tPate} min={18} max={30} onChange={(tPate) => maj({ tPate })} />
        </div>
        <Choix legende="Pétrissage" options={petrissages} valeur={r.petrissage} onChange={(petrissage) => maj({ petrissage })} />
        <p className="phrase">Eau à viser : <b>{fmtN(res.tEau)} °C</b>, pour une pâte vers {fmtN(res.tPateObtenue)} °C.</p>
      </section>

      <section>
        <h2>Pourcentage du boulanger complet</h2>
        <table>
          <thead><tr><th scope="col">Ingrédient</th><th scope="col">Poids</th><th scope="col">%</th></tr></thead>
          <tbody>
            <Ligne nom="Farine totale" g={res.farineTotale} p={100} />
            {agent.levain && <Ligne sous nom="dont levain" g={res.farineLevain} p={(res.farineLevain / res.farineTotale) * 100} />}
            <Ligne nom="Eau totale" g={res.eauTotale} p={res.pct.eau} />
            {agent.levain && <Ligne sous nom="dont levain" g={res.eauLevain} p={(res.eauLevain / res.farineTotale) * 100} />}
            <Ligne nom="Sel" g={res.sel} p={res.pct.sel} />
            {!agent.levain && <Ligne nom={agent.nom} g={res.levure} p={res.pct.levure} />}
          </tbody>
          <tfoot><Ligne nom="Pâte" g={res.total} p={res.pct.total} /></tfoot>
        </table>
      </section>

      <section>
        <h2>Temps estimés</h2>
        <table>
          <tbody>
            <tr><th scope="row">Pointage</th><td>{fmtDuree(res.temps.pointage)}</td></tr>
            <tr><th scope="row">Apprêt à {fmtN(r.tPiece)} °C</th><td>{fmtDuree(res.temps.appret)}</td></tr>
            <tr><th scope="row">ou apprêt au froid (4 °C)</th><td>8 à 16 h</td></tr>
          </tbody>
        </table>
        <p className="aide">Ordres de grandeur : la vigueur du ferment change beaucoup les durées. Se fier au volume de la pâte.</p>
      </section>
    </>
  )
}

function Ligne({ nom, g, p, sous }) {
  return (
    <tr className={sous ? 'sous' : undefined}>
      <th scope="row">{nom}</th><td>{fmtG(g)} g</td><td>{fmtPct(p)}</td>
    </tr>
  )
}
