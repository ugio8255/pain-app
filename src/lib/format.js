const nf = (max) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: max })
const n0 = nf(0), n1 = nf(1), n2 = nf(2), n3 = nf(3)

/** Grammes : deux décimales sous 10 g (levure), une au-delà. */
export const fmtG = (g) => (Math.abs(g) < 10 ? n2 : n1).format(g)
export const fmtPct = (p) => (Math.abs(p) < 10 ? n2 : n1).format(p)
export const fmtN = (n) => n0.format(n)
export const fmtTemp = (t) => n1.format(t)
export const fmtPart = (k) => n3.format(k)

export function fmtDuree(min) {
  const m = Math.round(min)
  const h = Math.floor(m / 60)
  const reste = m % 60
  if (!h) return `${reste} min`
  return reste ? `${h} h ${String(reste).padStart(2, '0')}` : `${h} h`
}

/** Fourchettes : « 68-72 », « 6 h - 7 h ». Une seule valeur si les bornes sont égales. */
export const fmtPlage = ([a, b]) => (n2.format(a) === n2.format(b) ? n2.format(a) : `${n2.format(a)}-${n2.format(b)}`)
export const fmtFourchette = ([a, b]) => (a === b ? fmtDuree(a) : `${fmtDuree(a)} - ${fmtDuree(b)}`)

const p2 = (n) => String(n).padStart(2, '0')
export const fmtHeure = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`

const jourFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
export const fmtJour = (d) => {
  const s = jourFmt.format(d)
  return s[0].toUpperCase() + s.slice(1)
}

/** Format local attendu par <input type="datetime-local"> et <input type="date">. */
export const versChampDate = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const versChamp = (d) => `${versChampDate(d)}T${fmtHeure(d)}`

/** Lit un nombre tapé à la française (virgule acceptée) ; null si invalide. */
export function lireNombre(texte) {
  const s = String(texte).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? Number(s) : null
}
