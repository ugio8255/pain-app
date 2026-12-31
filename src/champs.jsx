import { useId, useState } from 'react'
import { lireNombre } from './lib/format.js'

// Une décimale à partir de 10, deux en dessous : tient dans les petits champs.
const arrondir = (n) => { const k = n >= 10 ? 10 : 100; return Math.round(n * k) / k }
const affiche = (n) => String(arrondir(n)).replace('.', ',')

/** Champ numérique : virgule acceptée, valeur bornée à la sortie. facultatif : vide = 0 = inconnu. */
export function Nombre({ label, unite, valeur, onChange, min, max, pas = 1, aide, facultatif = false }) {
  const id = useId()
  const [brouillon, setBrouillon] = useState(null)
  const inconnu = facultatif && !valeur
  const borner = (n) => Math.min(max, Math.max(min, n))
  const taper = (texte) => {
    setBrouillon(texte)
    if (facultatif && !texte.trim()) return onChange(0)
    const n = lireNombre(texte)
    if (n !== null && n >= min && n <= max) onChange(n)
  }
  const quitter = () => {
    const n = brouillon === null ? null : lireNombre(brouillon)
    if (n !== null && n !== borner(n)) onChange(borner(n))
    setBrouillon(null)
  }
  const bouger = (sens) => {
    setBrouillon(null)
    onChange(borner(Math.round((arrondir(valeur) + sens * pas) * 100) / 100))
  }
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
      <div className="nombre">
        <button type="button" onClick={() => bouger(-1)} disabled={inconnu || valeur <= min} aria-label={`Diminuer : ${label}`}>−</button>
        <span className="saisie">
          <input
            id={id} type="text" inputMode="decimal" autoComplete="off"
            value={brouillon ?? (inconnu ? '' : affiche(valeur))} placeholder={facultatif ? 'inconnu' : undefined}
            onFocus={(e) => e.target.select()}
            onChange={(e) => taper(e.target.value)}
            onBlur={quitter}
            onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
          />
          <span className="unite">{unite}</span>
        </span>
        <button type="button" onClick={() => bouger(1)} disabled={inconnu || valeur >= max} aria-label={`Augmenter : ${label}`}>+</button>
      </div>
      {aide && <p className="aide">{aide}</p>}
    </div>
  )
}

export function Choix({ legende, options, valeur, onChange, cache = false }) {
  const nom = useId()
  return (
    <fieldset className="choix">
      <legend className={cache ? 'sr' : undefined}>{legende}</legend>
      <div className="options">
        {options.map((o) => (
          <label key={o.id} className={o.id === valeur ? 'actif' : undefined}>
            <input type="radio" name={nom} checked={o.id === valeur} onChange={() => onChange(o.id)} />
            <span>{o.nom}</span>
            {o.detail && <small>{o.detail}</small>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Avis({ niveau = 'info', titre, children }) {
  return (
    <div className={`avis ${niveau}`}>
      <strong>{titre}</strong>
      <div>{children}</div>
    </div>
  )
}
