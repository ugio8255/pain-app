import { useState } from 'react'
import {
  calibrer, cleReglage, COEF, COTE, CREATIONS, doser, exporterMoules, FORMES_MOULE, hauteurMoule, INGREDIENTS, NOUVEAU_MOULE,
  POIDS_CREATION, pourcentages, TEMP, volumeMoule,
} from '../lib/creations.js'
import { construireGuide } from '../lib/guide.js'
import { fmtG, fmtN, fmtPct, fmtPlage } from '../lib/format.js'
import { Avis, Choix, Nombre } from '../champs.jsx'

const creations = Object.entries(CREATIONS).map(([id, c]) => ({ id, nom: c.nom, detail: c.detail }))
const formes = Object.entries(FORMES_MOULE).map(([id, f]) => ({ id, nom: f.nom }))
const MODES = [{ id: 'moule', nom: 'Un moule' }, { id: 'poids', nom: 'Un poids de pâte' }]
const Provisoire = () => <span className="confiance estimation">Provisoire</span>

const dimensions = (m) => ({
  cube: `cube de ${fmtPct(m.longueur)} cm`,
  cylindrique: `Ø ${fmtPct(m.diametre)} × ${fmtPct(m.hauteur)} cm`,
  rectangulaire: `${fmtPct(m.longueur)} × ${fmtPct(m.largeur)} × ${fmtPct(m.hauteur)} cm`,
}[m.forme])

function telecharger(texte) {
  const url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: 'moules-pain.json' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export default function Creations({ creations: c, modifier }) {
  const maj = (v) => modifier('creations', v)
  const [edition, setEdition] = useState(null) // moule en cours de saisie
  const creation = CREATIONS[c.creation]
  const d = doser(c)

  const enregistrer = (m) => {
    const ancien = c.moules.find((x) => x.id === m.id)
    const moules = ancien ? c.moules.map((x) => (x.id === m.id ? m : x)) : [...c.moules, m]
    // Un coefficient mesuré ne vaut que pour les dimensions de l'essai.
    const garder = !ancien || dimensions(ancien) === dimensions(m)
    maj({ moules, moule: m.id, mode: 'moule', reglages: garder ? c.reglages : sansMoule(m.id) })
    setEdition(null)
  }
  const sansMoule = (id) => Object.fromEntries(Object.entries(c.reglages).filter(([k]) => !k.endsWith(`|${id}`)))
  const supprimer = (m) => {
    if (!window.confirm(`Supprimer le moule « ${m.nom} » et ses coefficients enregistrés ?`)) return
    const moules = c.moules.filter((x) => x.id !== m.id)
    maj({ moules, moule: c.moule === m.id ? moules[0]?.id ?? '' : c.moule, reglages: sansMoule(m.id) })
  }

  return (
    <>
      <section>
        <h2>Création</h2>
        <Choix cache legende="Création" options={creations} valeur={c.creation} onChange={(id) => maj({ creation: id })} />
        <Choix legende="Doser pour" options={MODES} valeur={c.mode} onChange={(mode) => maj({ mode, ...(mode === 'poids' && d.poids ? { poids: d.poids } : {}) })} />
        {c.mode === 'poids' && (
          <Nombre label="Poids de pâte" unite="g" valeur={c.poids} min={POIDS_CREATION.min} max={POIDS_CREATION.max} pas={50} onChange={(poids) => maj({ poids: Math.round(poids) })} />
        )}
      </section>

      {creation.provisoire && <Avis niveau="attention" titre="Création provisoire">{creation.alerte}</Avis>}

      {edition
        ? <FormMoule key={edition.id} moule={edition} mesure={Object.keys(c.reglages).some((k) => k.endsWith(`|${edition.id}`))} enregistrer={enregistrer} annuler={() => setEdition(null)} />
        : (
          <section>
            <h2>Mes moules</h2>
            {c.moules.length === 0 && <p>Aucun moule enregistré. Mesurer l'intérieur du moule, puis l'ajouter ici.</p>}
            <ul className="moules">
              {c.moules.map((m) => (
                <li key={m.id}>
                  <label>
                    <input type="radio" name="moule" checked={m.id === c.moule} onChange={() => maj({ moule: m.id })} />
                    <span><b>{m.nom}</b><small>{dimensions(m)}, {m.couvercle ? 'avec' : 'sans'} couvercle, {fmtPct(volumeMoule(m))} litres</small></span>
                  </label>
                  <div className="actions">
                    <button type="button" className="lien" onClick={() => setEdition(m)} aria-label={`Modifier ${m.nom}`}>Modifier</button>
                    <button type="button" className="lien" onClick={() => supprimer(m)} aria-label={`Supprimer ${m.nom}`}>Supprimer</button>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" className="bouton" onClick={() => setEdition({ ...NOUVEAU_MOULE, id: `m${Date.now()}` })}>Ajouter un moule</button>
            {c.moules.length > 0 && <button type="button" className="lien" onClick={() => telecharger(exporterMoules(c))}>Exporter mes moules</button>}
          </section>
        )}

      {!d.pesees
        ? <Avis titre="Choisir un moule">Les doses s'afficheront dès qu'un moule sera enregistré et sélectionné. Autre possibilité : doser pour un poids de pâte.</Avis>
        : <Doses c={c} d={d} creation={creation} />}

      {d.moule && <Coefficient key={cleReglage(c.creation, d.moule.id)} c={c} d={d} creation={creation} maj={maj} />}
      {d.pesees && <Guide c={c} d={d} maj={maj} />}
    </>
  )
}

function Doses({ c, d, creation }) {
  const levain = d.pesees.levain
  const pct = pourcentages(c.creation)
  return (
    <section>
      <h2>Doses</h2>
      {c.mode === 'moule' && <p>{fmtPct(d.volume)} litres × {fmtN(d.reglage.coef)} g/L = <b>{fmtN(d.poids)} g de pâte</b></p>}
      <table>
        <thead><tr><th scope="col">Ingrédient</th><th scope="col">Poids</th><th scope="col">%</th></tr></thead>
        <tbody>
          {Object.entries(d.pesees).map(([k, g]) => (
            <tr key={k}><th scope="row">{INGREDIENTS[k]}</th><td>{fmtN(g)} g</td><td>{fmtPct(pct[k])}</td></tr>
          ))}
        </tbody>
        <tfoot><tr><th scope="row">Pâte</th><td>{fmtN(d.poids)} g</td><td>{fmtPct(Object.values(pct).reduce((a, b) => a + b, 0))}</td></tr></tfoot>
      </table>
      <p className="aide">
        {levain
          ? `Farine totale : ${fmtG(d.totaux.farine)} g, dont ${fmtG(d.totaux.farineLevain)} g dans le levain. Eau totale : ${fmtG(d.totaux.eau)} g, dont ${fmtG(d.totaux.eauLevain)} g dans le levain. `
          : `Farine totale : ${fmtG(d.totaux.farine)} g. `}
        Pourcentages sur la farine totale.{creation.famille === 'brioche' ? ' Un œuf sans coquille pèse environ 50 g.' : ''}
      </p>
    </section>
  )
}

function Coefficient({ c, d, creation, maj }) {
  const { moule, reglage, coefReel } = d
  const k = creation.coef
  const h = hauteurMoule(moule)
  const [obtenue, setObtenue] = useState(h)
  const cle = cleReglage(c.creation, moule.id)
  const regler = (r) => maj({ reglages: { ...c.reglages, [cle]: r } })
  const propose = Math.round(calibrer(coefReel, h, obtenue))
  const differe = Math.abs(obtenue - h) >= 0.05
  return (
    <section>
      <h2>Coefficient de remplissage</h2>
      <Nombre label="Pâte par litre de moule" unite="g/L" valeur={reglage.coef} min={COEF.min} max={COEF.max} pas={5}
        onChange={(coef) => regler({ coef, origine: 'manuel' })} />
      <p>
        {reglage.origine === 'essai' && <>Issu d'un <b>essai réel</b> : hauteur obtenue de {fmtPct(reglage.hauteur)} cm avec {fmtN(reglage.avant)} g/L.</>}
        {reglage.origine === 'manuel' && 'Réglé à la main pour ce moule.'}
        {reglage.origine === 'repere' && <>Repère de départ. {k.provisoire && <Provisoire />}</>}
      </p>
      <p className="aide">Selon les sources relues : {fmtPlage([k.min, k.max])} g/L. {k.note} Les références divergent : c'est un point de départ, à corriger par un essai.</p>
      {reglage.origine !== 'repere' && (
        <button type="button" className="lien" onClick={() => {
          const { [cle]: _, ...reste } = c.reglages
          maj({ reglages: reste })
        }}>Revenir au repère de {fmtN(k.defaut)} g/L</button>
      )}
      <details>
        <summary>Corriger après un essai</summary>
        <div className="contenu">
          <Nombre label="Hauteur obtenue dans le moule" unite="cm" valeur={obtenue} min={1} max={COTE.max * 2} pas={0.5} onChange={setObtenue}
            aide={`Hauteur intérieure du moule : ${fmtPct(h)} cm`} />
          {differe ? (
            <>
              <p>{fmtN(coefReel)} × {fmtPct(h)} ÷ {fmtPct(obtenue)} = <b>{fmtN(propose)} g/L proposés</b></p>
              {propose >= COEF.min && propose <= COEF.max ? (
                <div className="actions">
                  <button type="button" className="bouton" onClick={() => {
                    regler({ coef: propose, origine: 'essai', hauteur: obtenue, avant: coefReel })
                    setObtenue(h)
                  }}>Accepter</button>
                  <button type="button" className="lien" onClick={() => setObtenue(h)}>Refuser</button>
                </div>
              ) : <p className="aide">Valeur hors limites : vérifier la hauteur saisie.</p>}
            </>
          ) : <p className="aide">Hauteur égale à celle du moule : rien à corriger.</p>}
          <p className="aide">Calcul fait pour une fournée à {fmtN(coefReel)} g/L. Rien ne change sans accord.</p>
        </div>
      </details>
    </section>
  )
}

function Guide({ c, d, maj }) {
  const etapes = construireGuide(c.creation, d, c.temperature)
  const faits = c.etapes[c.creation] ?? []
  const noter = (liste) => maj({ etapes: { ...c.etapes, [c.creation]: liste } })
  const nb = etapes.filter((e) => faits.includes(e.id)).length
  return (
    <section>
      <h2>Guide d'assemblage</h2>
      <Nombre label="Température de pousse" unite="°C" valeur={c.temperature} min={TEMP.min} max={TEMP.max} onChange={(temperature) => maj({ temperature })}
        aide="Les fourchettes de temps suivent cette température. L'état de la pâte prime." />
      <p className="phrase">{nb} étape{nb > 1 ? 's' : ''} sur {etapes.length} cochée{nb > 1 ? 's' : ''}</p>
      <ol className="jours">
        {etapes.map((e, i) => {
          const fait = faits.includes(e.id)
          return (
            <li key={e.id} className={fait ? 'fait' : undefined}>
              <label>
                <input type="checkbox" checked={fait} onChange={() => noter(fait ? faits.filter((x) => x !== e.id) : [...faits, e.id])} />
                <span><b>{i + 1}. {e.titre}</b>{e.duree && <small>{e.duree}</small>}</span>
              </label>
              <p>{e.texte}</p>
              {(e.provisoire || e.note) && <p className="aide">{e.provisoire && <Provisoire />} {e.note}</p>}
            </li>
          )
        })}
      </ol>
      {nb > 0 && <button type="button" className="lien" onClick={() => window.confirm('Décocher toutes les étapes de cette création ?') && noter([])}>Recommencer le guide</button>}
    </section>
  )
}

function FormMoule({ moule, mesure, enregistrer, annuler }) {
  const [m, setM] = useState(moule)
  const maj = (v) => setM((x) => ({ ...x, ...v }))
  const champ = (cle, label) => <Nombre key={cle} label={label} unite="cm" valeur={m[cle]} min={COTE.min} max={COTE.max} pas={0.5} onChange={(x) => maj({ [cle]: x })} />
  const noms = { longueur: m.forme === 'cube' ? 'Côté' : 'Longueur', largeur: 'Largeur', hauteur: 'Hauteur', diametre: 'Diamètre' }
  const nom = m.nom.trim()
  return (
    <section>
      <h2>{moule.nom ? `Modifier « ${moule.nom} »` : 'Nouveau moule'}</h2>
      <div className="champ">
        <label htmlFor="nom-moule">Nom</label>
        <input id="nom-moule" type="text" maxLength={60} autoComplete="off" value={m.nom} onChange={(e) => maj({ nom: e.target.value })} />
      </div>
      <Choix legende="Forme" options={formes} valeur={m.forme} onChange={(forme) => maj({ forme })} />
      <p className="aide">Dimensions intérieures, mesurées sans l'épaisseur du moule.</p>
      <div className="grille">{FORMES_MOULE[m.forme].champs.map((k) => champ(k, noms[k]))}</div>
      <Choix legende="Couvercle" options={[{ id: 'oui', nom: 'Oui' }, { id: 'non', nom: 'Non' }]} valeur={m.couvercle ? 'oui' : 'non'} onChange={(x) => maj({ couvercle: x === 'oui' })} />
      <p className="phrase">Volume intérieur : <b>{fmtPct(volumeMoule(m))} litres</b></p>
      {mesure && <p className="aide">Changer les dimensions effacera les coefficients enregistrés pour ce moule.</p>}
      <div className="actions">
        <button type="button" className="bouton" disabled={!nom} onClick={() => enregistrer({ ...m, nom })}>Enregistrer</button>
        <button type="button" className="lien" onClick={annuler}>Annuler</button>
      </div>
      {!nom && <p className="aide">Donner un nom pour enregistrer.</p>}
    </section>
  )
}
