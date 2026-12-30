import { useState } from 'react'
import {
  AGENTS, FARINES, HYDRA, PETRISSAGES, POIDS, ajusterBase, nomForme, pctDepuisGrammes, reglageCuisson, temperaturePousse,
} from '../lib/calcul.js'
import { CONTROLE, FORMES, FROID, PAINS, PATE, SEL } from '../lib/reperes.js'
import { fmtFourchette, fmtG, fmtN, fmtPct, fmtPlage } from '../lib/format.js'
import { Avis, Choix, Nombre } from '../champs.jsx'

const liste = (o) => Object.entries(o).map(([id, x]) => ({ id, nom: x.nom, detail: x.detail }))
const ENTREES = [
  { id: 'farine', nom: 'Farine totale', detail: 'levain compris' },
  { id: 'pate', nom: 'Pâte', detail: 'total à cuire' },
]

export default function Calculateur({ recette: r, planning, res, modifier }) {
  const agent = AGENTS[r.agent]
  const farine = FARINES[r.farine]
  const maj = (v) => modifier('recette', v)
  const dose = (d) => ({ doses: { ...r.doses, [r.agent]: d } })
  const nomAgent = agent.levain ? 'levain' : 'levure'
  const parPate = r.entree === 'pate'
  const poids = POIDS[r.entree]
  const champPoids = parPate ? 'poidsPate' : 'poidsFarine'
  // Changer de mode garde la même recette : on reprend le poids calculé.
  const changerEntree = (entree) => entree !== r.entree && maj(
    entree === 'pate' ? { entree, poidsPate: Math.round(res.total) } : { entree, poidsFarine: res.farineTotale })

  const borner = (x, min, max) => Math.min(max, Math.max(min, x))
  const peser = (champ, g) => {
    const p = pctDepuisGrammes(r, res, champ, g)
    if (champ === 'eau') maj({ hydratation: borner(p, HYDRA.min, HYDRA.max) })
    else if (champ === 'sel') maj({ sel: borner(p, 0, 4) })
    else maj(dose(borner(p, agent.min, agent.max)))
  }
  const c = res.hydraConseil

  return (
    <>
      <section className="resultat" aria-label="Quantités à peser">
        <h2>À peser</h2>
        <dl className="peser">
          <div><dt>Farine</dt><dd>{fmtG(res.peser.farine)}<i> g</i></dd></div>
          <div><dt>Eau vers {fmtN(res.tEau)} °C</dt><dd>{fmtG(res.peser.eau)}<i> g</i></dd></div>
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
        <Choix legende="Partir du poids de" options={ENTREES} valeur={r.entree} onChange={changerEntree} />
        <div className="poids">
          <Nombre key={r.entree} label={parPate ? 'Poids de pâte final' : 'Poids de farine totale'} unite="g" valeur={r[champPoids]}
            min={poids.min} max={poids.max} pas={50} onChange={(g) => maj({ [champPoids]: g })} />
          <div className="rapides" role="group" aria-label="Poids rapides">
            {poids.rapides.map((g) => (
              <button key={g} type="button" aria-pressed={Math.abs(r[champPoids] - g) < 0.01} onClick={() => maj({ [champPoids]: g })}>
                {g < 1000 ? `${g} g` : `${fmtG(g / 1000)} kg`}
              </button>
            ))}
          </div>
          <p className="aide">
            {parPate
              ? `Tous les ingrédients réunis font ${fmtG(res.total)} g, dont ${fmtG(res.farineTotale)} g de farine totale.`
              : agent.levain
                ? `${fmtG(res.peser.farine)} g à peser + ${fmtG(res.farineLevain)} g déjà dans le levain.`
                : 'Toute la farine est à peser.'}
          </p>
        </div>
        <Choix legende="Agent levant" options={liste(AGENTS)} valeur={r.agent} onChange={(id) => maj({ agent: id })} />
        <Choix legende="Type de pain" options={liste(PAINS)} valeur={r.pain} onChange={(pain) => maj({ pain })} />
        <div className="champ">
          <label htmlFor="farine">Type de farine</label>
          <select id="farine" value={r.farine} onChange={(e) => {
            const w = FARINES[e.target.value].w
            maj({ farine: e.target.value, ...(w ? { w } : {}) })
          }}>
            {Object.entries(FARINES).map(([id, f]) => <option key={id} value={id}>{f.nom}</option>)}
          </select>
        </div>
        {c && (
          <p className="phrase">
            Hydratation conseillée : <b>{fmtPlage([c.min, c.max])} %</b>
            {c.depart && `, en commençant vers ${fmtPlage(c.depart)} % avec une T65`}.
            {farine.complete && ' Mie plus dense qu’avec une farine blanche.'}
          </p>
        )}
        <div className="grille">
          <Nombre label="Hydratation réelle" unite="%" valeur={r.hydratation} min={HYDRA.min} max={HYDRA.max} onChange={(hydratation) => maj({ hydratation })} aide="Eau du levain comprise" />
          <Nombre label="Eau ajoutée" unite="g" valeur={res.peser.eau} min={1} max={6000} pas={5} onChange={(g) => peser('eau', g)} aide="Liée à l'hydratation" />
          <Nombre label={`Part de ${nomAgent}`} unite="%" valeur={r.doses[r.agent]} min={agent.min} max={agent.max} pas={agent.pas} onChange={(d) => maj(dose(d))}
            aide={`Courant : ${fmtPlage(agent.courant)} %`} />
          <Nombre label={`Poids de ${nomAgent}`} unite="g" valeur={res.peser.agent} min={0.1} max={4000} pas={agent.levain ? 5 : 0.5} onChange={(g) => peser('agent', g)} />
          <Nombre label="Sel" unite="%" valeur={r.sel} min={0} max={4} pas={0.1} onChange={(sel) => maj({ sel })} aide={`Courant : ${fmtPlage([SEL.min, SEL.max])} %`} />
          <Nombre label="Poids de sel" unite="g" valeur={res.peser.sel} min={0} max={250} pas={0.5} onChange={(g) => peser('sel', g)} />
          {farine.w && (
            <Nombre label="Force" unite="W" valeur={r.w} min={80} max={420} pas={10} onChange={(w) => maj({ w })} aide="Estimation : mettre celle du paquet" />
          )}
        </div>
        <p className="aide">
          Pourcentages sur la farine totale.
          {r.agent === 'fraiche' && ' Pousse longue : 15 g/kg pour 12-18 h au froid, 5-8 g/kg pour une nuit ambiante (estimations).'}
          {r.agent === 'seche' && ' Équivalence indicative : levure fraîche ÷ 3, à vérifier sur le sachet.'}
        </p>
      </section>

      <Temperatures r={r} res={res} maj={maj} levain={agent.levain} />

      <section>
        <h2>Pourcentage du boulanger</h2>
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
        {agent.levain && <p className="aide">Le levain pèse {fmtG(res.peser.agent)} g, soit {fmtPct(res.pct.agent)} % de la farine totale. Il est déjà compté dans la farine et l'eau.</p>}
      </section>

      <section>
        <h2>Temps de fermentation</h2>
        <table>
          <tbody>
            <tr><th scope="row">Pointage à {fmtN(res.temps.t)} °C</th><td>{fmtFourchette(res.temps.pointage)}</td></tr>
            <tr><th scope="row">Apprêt ambiant</th><td>{fmtFourchette(res.temps.appret)}</td></tr>
            <tr><th scope="row">ou au froid (4-6 °C)</th><td>{fmtPlage(FROID)} h</td></tr>
          </tbody>
        </table>
        {res.temps.notes.map((n) => <p key={n} className="aide">{n}</p>)}
        <p><b>Fin du pointage :</b> {agent.levain ? '+40 à 50 % de volume (plus avec peu de levain), dôme bombé et bulles sur les bords.' : 'volume doublé.'}</p>
        <p><b>Fin de l'apprêt :</b> l'empreinte du doigt revient lentement, sans disparaître tout à fait.</p>
        <p className="aide">Avant un apprêt au froid, arrêter le pointage un peu plus tôt : la pâte continue de lever en refroidissant.</p>
      </section>

      <Cuisson r={r} res={res} maj={maj} cuisson={planning.cuisson} appliquer={(v) => modifier('planning', { cuisson: { ...planning.cuisson, ...v } })} />
    </>
  )
}

function Temperatures({ r, res, maj, levain }) {
  const [mesure, setMesure] = useState(res.tPateObtenue)
  const p = PETRISSAGES[r.petrissage]
  const base = r.bases[r.petrissage]
  const majBase = (b) => maj({ bases: { ...r.bases, [r.petrissage]: Math.min(85, Math.max(35, b)) } })
  const nouvelle = ajusterBase(base, res.tPateObtenue, mesure)
  return (
    <section>
      <h2>Températures</h2>
      <p className="phrase">Eau vers <b>{fmtN(res.tEau)} °C</b>, pour une pâte vers {fmtN(res.tPateObtenue)} °C.</p>
      <div className="grille">
        <Nombre label="Pâte visée" unite="°C" valeur={r.tPate} min={18} max={32} onChange={(tPate) => maj({ tPate })} aide={`En fin de pétrissage : ${fmtPlage([PATE.min, PATE.max])} °C`} />
        <Nombre label="Pièce" unite="°C" valeur={r.tPiece} min={5} max={40} onChange={(tPiece) => maj({ tPiece })} />
        <Nombre label="Farine" unite="°C" valeur={r.tFarine} min={0} max={40} onChange={(tFarine) => maj({ tFarine })} />
        {levain && <Nombre label="Levain" unite="°C" valeur={r.tLevain} min={0} max={40} onChange={(tLevain) => maj({ tLevain })} />}
        <Nombre label="Pâte en pousse" unite="°C" valeur={temperaturePousse(r)} min={5} max={40} onChange={(tPousse) => maj({ tPousse, pousseAuto: false })}
          aide={r.pousseAuto ? 'Suit la pièce ; mieux : la mesurer' : 'Réglée à la main'} />
      </div>
      {!r.pousseAuto && <button type="button" className="lien" onClick={() => maj({ pousseAuto: true })}>Suivre la température de la pièce</button>}
      <Choix legende="Pétrissage" options={liste(PETRISSAGES)} valeur={r.petrissage} onChange={(petrissage) => maj({ petrissage })} />
      <Nombre label="Température de base" unite="°C" valeur={base} min={35} max={85} onChange={majBase} aide={`Pour une pâte à 24 °C, sans levain. ${p.origine}`} />
      <p className="aide">
        Calcul : base {fmtPct(res.base)}{levain ? ' (levain compris)' : ''} − pièce {fmtPct(r.tPiece)} − farine {fmtPct(r.tFarine)}
        {levain && ` − levain ${fmtPct(res.poidsLevain)} × ${fmtPct(r.tLevain)}`} = {fmtPct(res.tEauIdeale)} °C.
      </p>
      <details>
        <summary>Corriger la base après mesure</summary>
        <div className="contenu">
          <Nombre label="Pâte mesurée en fin de pétrissage" unite="°C" valeur={mesure} min={10} max={40} pas={0.5} onChange={setMesure} />
          <button type="button" className="bouton" disabled={Math.abs(nouvelle - base) < 0.05} onClick={() => { majBase(nouvelle); setMesure(res.tPateObtenue) }}>
            Passer la base de {fmtPct(base)} à {fmtPct(nouvelle)}
          </button>
          <p className="aide">3 × l'écart avec les {fmtN(res.tPateObtenue)} °C attendus, si l'eau était bien à {fmtN(res.tEau)} °C.</p>
        </div>
      </details>
    </section>
  )
}

function Cuisson({ r, res, maj, cuisson, appliquer }) {
  const k = res.cuisson
  const actif = (g) => ['t1', 'm1', 't2', 'm2'].every((x) => cuisson[x] === g[x])
  const Bouton = ({ reglage }) => (
    <button type="button" className="bouton" disabled={actif(reglage)} onClick={() => appliquer(reglage)}>
      {actif(reglage) ? 'Utilisé dans le planning' : 'Utiliser dans le planning'}
    </button>
  )
  return (
    <section>
      <h2>Cuisson</h2>
      <Choix legende="Forme" options={liste(FORMES)} valeur={r.forme} onChange={(forme) => maj({ forme })} />
      <Nombre label="Nombre de pièces" unite="" valeur={r.pieces} min={1} max={20} onChange={(n) => maj({ pieces: Math.max(1, Math.round(n)) })}
        aide={`${fmtG(res.poidsPiece)} g de pâte par pièce, avant cuisson`} />
      {!k.tropGros && k.reperes.map((c) => (
        <div key={c.nom} className="repere">
          <p><b>{c.nom}</b><br />{fmtPlage(c.t)} °C, {fmtPlage(c.m)} min{c.phases ? ' au total' : ''}</p>
          {c.note && <p className="aide">{c.note}</p>}
          <Bouton reglage={reglageCuisson(c)} />
        </div>
      ))}
      {k.tropGros && <p>Au-delà de 1 kg par pièce, aucune durée unique n'est fiable : diviser la pâte, ou cuire plus longtemps et moins chaud en contrôlant à cœur.</p>}
      {k.horsReperes && <p className="aide">Pas de repère sourcé à ce poids en {nomForme(r.forme).toLowerCase()} : le plus proche est affiché, à adapter avec la température à cœur.</p>}
      {k.cocotte && <p className="aide">Repères de la boule, faute de source propre à la cocotte. Retirer le couvercle en cours de cuisson.</p>}
      <p>Le contrôle le plus fiable : <b>{fmtPlage(k.coeur)} °C à cœur</b>.</p>
      <div className="repere">
        <p><b>Mon pain du {CONTROLE.date}</b><br />Environ {CONTROLE.pate} g de pâte : {CONTROLE.cuisson.t1} °C {CONTROLE.cuisson.m1} min, puis {CONTROLE.cuisson.t2} °C {CONTROLE.cuisson.m2} min</p>
        <Bouton reglage={CONTROLE.cuisson} />
      </div>
    </section>
  )
}

function Ligne({ nom, g, p, sous }) {
  return (
    <tr className={sous ? 'sous' : undefined}>
      <th scope="row">{nom}</th><td>{fmtG(g)} g</td><td>{fmtPct(p)}</td>
    </tr>
  )
}
