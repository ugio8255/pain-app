import { useState } from 'react'
import {
  AGENTS, BASE, FARINES, FORCE, HYDRA, PART2, PETRISSAGES, POIDS, choisirAgent, conseilLevure, corrigerApresMesure, nomForme, pctDepuisGrammes, reglageCuisson, temperaturePousse,
} from '../lib/calcul.js'
import { FORMES, FROID, PAINS, PATE, SEL } from '../lib/reperes.js'
import { fmtFourchette, fmtG, fmtN, fmtPart, fmtPct, fmtPlage, fmtTemp } from '../lib/format.js'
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
  const m = res.melange
  const changerFarine = (id) => maj({
    farine: id, wConnu1: 0, ...(FARINES[id].w ? { w: FARINES[id].w } : {}),
    // Principale identique à la seconde : les deux s'échangent.
    ...(id === r.farine2 && { farine2: r.farine, wConnu2: r.wConnu1 }),
  })

  return (
    <>
      <section className="resultat" aria-label="Quantités à peser">
        <h2>À peser</h2>
        <dl className="peser">
          {m
            ? m.farines.map((f) => <div key={f.id}><dt>{f.nom}</dt><dd>{fmtG(f.peser)}<i> g</i></dd></div>)
            : <div><dt>Farine</dt><dd>{fmtG(res.peser.farine)}<i> g</i></dd></div>}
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
        <Choix legende="Agent levant" options={liste(AGENTS)} valeur={r.agent} onChange={(id) => maj(choisirAgent(r, id))} />
        <Choix legende="Type de pain" options={liste(PAINS)} valeur={r.pain} onChange={(pain) => maj({ pain })} />
        <div className="champ">
          <label htmlFor="farine">{m ? 'Farine principale' : 'Type de farine'}</label>
          <select id="farine" value={r.farine} onChange={(e) => changerFarine(e.target.value)}>
            {Object.entries(FARINES).map(([id, f]) => <option key={id} value={id}>{f.nom}</option>)}
          </select>
        </div>
        <Melange r={r} m={m} maj={maj} levain={agent.levain} />
        {m && c && (
          <div className="contenu">
            <p className="phrase">
              Hydratation de départ du mélange : <b>entre {fmtN(c.min)} et {fmtN(c.max)} %</b> environ. Commencer par le bas, en gardant un peu d'eau de côté.
            </p>
            <button type="button" className="bouton" disabled={r.hydratation === Math.round(c.min)} onClick={() => maj({ hydratation: Math.round(c.min) })}>
              Partir du bas : {fmtN(c.min)} %
            </button>
          </div>
        )}
        {c && !m && (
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
            aide={agent.levain ? `Courant : ${fmtPlage(agent.courant)} %` : 'Repère selon le pétrissage : ci-dessous'} />
          <Nombre label={`Poids de ${nomAgent}`} unite="g" valeur={res.peser.agent} min={0.1} max={4000} pas={agent.levain ? 5 : 0.5} onChange={(g) => peser('agent', g)} />
          <Nombre label="Sel" unite="%" valeur={r.sel} min={0} max={4} pas={0.1} onChange={(sel) => maj({ sel })} aide={`Courant : ${fmtPlage([SEL.min, SEL.max])} %`} />
          <Nombre label="Poids de sel" unite="g" valeur={res.peser.sel} min={0} max={250} pas={0.5} onChange={(g) => peser('sel', g)} />
          {farine.w && !m && (
            <Nombre label="Force" unite="W" valeur={r.w} min={FORCE.min} max={FORCE.max} pas={10} onChange={(w) => maj({ w })} aide="Estimation : mettre celle du paquet" />
          )}
        </div>
        <p className="aide">Pourcentages sur la farine totale.</p>
        {!agent.levain && <Levure r={r} maj={maj} />}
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

/** Dosage de levure conseillé ; rien n'est appliqué sans clic. */
export function Levure({ r, maj }) {
  const c = conseilLevure(r)
  const seche = r.agent === 'seche'
  const p = PETRISSAGES[r.petrissage]
  const appliquer = (dose) => maj({ doses: { ...r.doses, [r.agent]: dose } })
  return (
    <div className="contenu">
      <h3>Dosage de la levure</h3>
      <p className="phrase">
        {seche ? 'Levure sèche instantanée' : 'Levure fraîche'}, {p.nom.toLowerCase()} ({p.detail}) : <b>{fmtPlage([c.min, c.max])} %</b> de la farine totale. Réglage actuel : {fmtPct(r.doses[r.agent])} %.
      </p>
      <div className="actions">
        <button type="button" className="bouton" disabled={r.doses[r.agent] === c.bas} onClick={() => appliquer(c.bas)}>Partir du bas : {fmtPct(c.bas)} %</button>
        <button type="button" className="bouton" disabled={r.doses[r.agent] === c.milieu} onClick={() => appliquer(c.milieu)}>Partir du milieu : {fmtPct(c.milieu)} %</button>
      </div>
      <p className="aide">Repère de départ. La dose dépend aussi de la durée et de la température de fermentation, de la recette et des ingrédients enrichissants (sucre, beurre, œufs).</p>
      {seche && <p className="aide">Équivalence indicative : levure fraîche ÷ 3. Les indications du sachet priment.</p>}
      {!seche && <p className="aide"><b>Levure fraîche en pousse longue :</b> 15 g/kg de farine pour 12 à 18 h au froid ; 5 à 8 g/kg pour environ 24 h à température ambiante.</p>}
    </div>
  )
}

function Melange({ r, m, maj, levain }) {
  const basculer = (e) => maj({
    melange: e.target.checked,
    // Un W déjà réglé à la main est repris ; l'estimation de départ n'est pas un W connu.
    ...(e.target.checked && !r.wConnu1 && r.w !== FARINES[r.farine].w && { wConnu1: r.w }),
  })
  const champW = (id, champ) => FARINES[id].w && (
    <Nombre label={`W ${FARINES[id].nom}`} unite="W" facultatif valeur={r[champ]} min={FORCE.min} max={FORCE.max} pas={10}
      onChange={(w) => maj({ [champ]: w })} aide="Facultatif : celui du paquet" />
  )
  return (
    <div className="contenu">
      <label className="case"><input type="checkbox" checked={r.melange} onChange={basculer} /> Mélanger deux farines</label>
      {m && (
        <>
          <div className="champ">
            <label htmlFor="farine2">Seconde farine</label>
            <select id="farine2" value={r.farine2} onChange={(e) => maj({ farine2: e.target.value, wConnu2: 0 })}>
              {Object.entries(FARINES).filter(([id]) => id !== r.farine).map(([id, f]) => <option key={id} value={id}>{f.nom}</option>)}
            </select>
          </div>
          <div className="grille">
            <Nombre label="Part principale" unite="%" valeur={100 - r.part2} min={100 - PART2.max} max={100 - PART2.min} pas={5} onChange={(p) => maj({ part2: 100 - p })} aide="Au moins la moitié" />
            <Nombre label="Part de la seconde" unite="%" valeur={r.part2} min={PART2.min} max={PART2.max} pas={5} onChange={(part2) => maj({ part2 })} aide="Le total fait toujours 100 %" />
            {champW(r.farine, 'wConnu1')}
            {champW(r.farine2, 'wConnu2')}
          </div>
          <table>
            <thead><tr><th scope="col">Farine</th><th scope="col">%</th><th scope="col">Total</th><th scope="col">À peser</th></tr></thead>
            <tbody>{m.farines.map((f) => <tr key={f.id}><th scope="row">{f.nom}</th><td>{fmtPct(f.pct)}</td><td>{fmtG(f.total)} g</td><td>{fmtG(f.peser)} g</td></tr>)}</tbody>
            <tfoot><tr><th scope="row">Total</th><td>100</td><td>{fmtG(m.farines[0].total + m.farines[1].total)} g</td><td>{fmtG(m.farines[0].peser + m.farines[1].peser)} g</td></tr></tfoot>
          </table>
          {levain && <p className="aide">Parts de la farine totale, levain compris. La farine du levain est comptée avec la farine principale.</p>}
          <p className="phrase">
            {m.w
              ? <>Force du mélange : <b>vers W {fmtN(Math.round(m.w / 10) * 10)}</b>. Estimation pondérée, pas une mesure.</>
              : `Force du mélange : non calculable de façon fiable. ${m.sansW.length ? `Le W ne s'applique pas à : ${m.sansW.join(', ')}.` : 'Il faut le W des deux farines.'}`}
          </p>
        </>
      )}
    </div>
  )
}

function Temperatures({ r, res, maj, levain }) {
  const [mesure, setMesure] = useState(null)
  const p = PETRISSAGES[r.petrissage]
  const base = r.bases[r.petrissage]
  const majBase = (b) => maj({ bases: { ...r.bases, [r.petrissage]: b } })
  const k = corrigerApresMesure(r, res, mesure ?? res.tPateObtenue)
  const signe = (x) => `${x < 0 ? '−' : '+'} ${fmtPct(Math.abs(x))}`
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
      <Nombre label="Température de base" unite="°C" valeur={base} min={BASE.min} max={BASE.max} onChange={majBase} aide={`Pour une pâte à 24 °C, sans levain. ${p.origine}`} />
      <h3>Calcul de l'eau</h3>
      <p className="aide">
        Eau = base{r.tPate !== PATE.defaut && ' + ajustement pour la pâte visée'}{levain && ' + part du levain × (pâte visée − échauffement)'} − pièce − farine{levain && ' − part du levain × levain'}
      </p>
      <table className="calcul">
        <tbody>
          <tr><th scope="row">Base réglée</th><td>{fmtPct(base)}</td></tr>
          {r.tPate !== PATE.defaut && <tr><th scope="row">Pâte visée : 3 × ({fmtPct(r.tPate)} − {PATE.defaut})</th><td>{signe(res.ajoutVisee)}</td></tr>}
          {levain && <tr><th scope="row">Levain, 4e terme : {fmtPart(res.poidsLevain)} × ({fmtPct(r.tPate)} − {fmtPct(res.echauffement)})</th><td>{signe(res.ajoutLevain)}</td></tr>}
          {levain && <tr className="sous"><th scope="row">base, levain compris</th><td>{fmtPct(res.base)}</td></tr>}
          <tr><th scope="row">Pièce</th><td>{signe(-r.tPiece)}</td></tr>
          <tr><th scope="row">Farine</th><td>{signe(-r.tFarine)}</td></tr>
          {levain && <tr><th scope="row">Levain : {fmtPart(res.poidsLevain)} × {fmtPct(r.tLevain)}</th><td>{signe(-res.poidsLevain * r.tLevain)}</td></tr>}
        </tbody>
        <tfoot><tr><th scope="row">Eau calculée</th><td>{fmtTemp(res.tEauIdeale)} °C</td></tr></tfoot>
      </table>
      {res.tEau !== res.tEauIdeale && <p className="aide">Eau ramenée à {fmtN(res.tEau)} °C, limite de l'application.</p>}
      {levain && (
        <p className="aide">
          Par sa masse, le levain compte pour {fmtPart(res.poidsLevain)} fois l'eau ajoutée (chaleur stockée). Sans lui, l'eau serait à {fmtTemp(res.tEauIdeale - res.effetLevain)} °C ;
          à {fmtPct(r.tLevain)} °C, il change l'eau de {signe(res.effetLevain)} °C. Plus il est froid, plus l'eau doit être chaude.
        </p>
      )}
      <p className="aide">
        L'échauffement est ce que le pétrissage ajoute à la pâte : {PATE.defaut} − base ÷ 3 = {fmtPct(res.echauffement)} °C.
      </p>
      <details>
        <summary>Base, eau, pâte : ne pas confondre</summary>
        <dl className="definitions">
          <dt>Température de base</dt><dd>Un total de réglage, pas une température à mesurer. Elle dépend du pétrissage, de la farine, de la recette et de la pâte visée.</dd>
          <dt>Température de l'eau</dt><dd>Le résultat du calcul : celle de l'eau à verser.</dd>
          <dt>Pâte visée</dt><dd>Celle à lire au thermomètre, au cœur de la pâte, en fin de pétrissage.</dd>
        </dl>
      </details>
      <details>
        <summary>Corriger après mesure</summary>
        <div className="contenu">
          <Nombre label="Pâte mesurée en fin de pétrissage" unite="°C" valeur={mesure ?? res.tPateObtenue} min={10} max={40} pas={0.5} onChange={setMesure} />
          <p className="phrase">
            {k.sens === 'juste'
              ? `Pâte à la température attendue (${fmtPct(res.tPateObtenue)} °C) : ne rien changer.`
              : <><b>Pâte trop {k.sens} de {fmtPct(k.ecart)} °C.</b> À la prochaine pétrissée, {k.sens === 'froide' ? 'monter' : 'baisser'} la base de {fmtPct(base)} à {fmtPct(k.base)} : l'eau passera d'environ {fmtN(res.tEau)} à {fmtN(k.tEau)} °C, si le reste ne change pas.</>}
          </p>
          {k.sens !== 'juste' && k.base !== base && (
            <button type="button" className="bouton" onClick={() => { majBase(k.base); setMesure(null) }}>
              Passer la base de {fmtPct(base)} à {fmtPct(k.base)}
            </button>
          )}
          {k.bornee && <p className="aide">Base limitée entre {BASE.min} et {BASE.max} °C : vérifier la mesure et les températures saisies.</p>}
          <p className="aide">Règle : 3 × l'écart avec les {fmtPct(res.tPateObtenue)} °C attendus, si l'eau était bien à {fmtN(res.tEau)} °C. Changer la base ou l'eau, pas les deux : l'eau suit la base.</p>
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
