// Farine du jour, en kilos.
// donnees.farine = [{ id: 'AAAA-MM-JJ', date: 'AAAA-MM-JJ', kg?, restant? }] : une ligne par jour.
//   kg      = farine utilisée dans la journée
//   restant = farine restant en stock (fin de journée)

export const KG_PAR_SAC = 50

export function farineDuJour(donnees, date) {
  return (donnees.farine || []).find((f) => f.date === date) || {}
}

// champ : 'kg' ou 'restant' ; valeur undefined = champ effacé.
// La ligne du jour disparaît quand les deux champs sont vides.
export function avecFarine(d, date, champ, valeur) {
  const actuel = (d.farine || []).find((f) => f.date === date) || { id: date, date }
  const suivant = { ...actuel, [champ]: valeur }
  if (valeur === undefined) delete suivant[champ]
  const autres = (d.farine || []).filter((f) => f.date !== date)
  if (suivant.kg === undefined && suivant.restant === undefined) return { ...d, farine: autres }
  return { ...d, farine: [...autres, suivant].sort((a, b) => a.date.localeCompare(b.date)) }
}

// Utilisée : somme de la période ; restante : stock au dernier jour renseigné
export function farinePeriode(donnees, debut, fin) {
  const jours = (donnees.farine || []).filter((f) => f.date >= debut && f.date <= fin).sort((a, b) => a.date.localeCompare(b.date))
  const utilises = jours.filter((f) => f.kg != null)
  const stock = [...jours].reverse().find((f) => f.restant != null)
  return {
    kg: Math.round(utilises.reduce((t, f) => t + (Number(f.kg) || 0), 0) * 100) / 100,
    jours: utilises.length,
    restant: stock?.restant ?? null,
    dateRestant: stock?.date ?? null,
  }
}

// 12.5 -> « 12,5 » ; 1250 -> « 1 250 »
export function formatKg(kg) {
  const n = Math.round((Number(kg) || 0) * 100) / 100
  const [ent, dec] = String(n).split('.')
  return ent.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (dec ? `,${dec}` : '')
}

export const formatSacs = (kg) => formatKg(Math.round(((Number(kg) || 0) / KG_PAR_SAC) * 100) / 100)
export const libelleSacs = (kg) => `${formatSacs(kg)} sac${kg >= 2 * KG_PAR_SAC ? 's' : ''} de ${KG_PAR_SAC} kg`

const jourMois = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7)

// « Reste : 215,5 kg » ; date ajoutée si le stock date d'avant la fin de période
export function libelleRestant(farine, fin) {
  if (farine?.restant == null) return ''
  return `Reste${farine.dateRestant !== fin ? ` au ${jourMois(farine.dateRestant)}` : ''} : ${formatKg(farine.restant)} kg`
}

// Sous-titre de la carte « Farine restante »
export function detailRestant(farine, fin) {
  if (farine?.restant == null) return 'Non saisie'
  return farine.dateRestant !== fin ? `Stock au ${jourMois(farine.dateRestant)}` : libelleSacs(farine.restant)
}
