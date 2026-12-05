// Paiements reçus par Wave : un total par jour, commun aux deux activités.
// donnees.wave = [{ id: 'AAAA-MM-JJ', date, montant }] : une ligne par jour, facultative.
// Argent encaissé = espèces comptées dans la caisse + Wave, comparé aux ventes.

// Montant Wave du jour, ou null s'il n'est pas saisi
export function waveDuJour(donnees, date) {
  const w = (donnees.wave || []).find((x) => x.date === date)
  return w ? w.montant : null
}

// valeur undefined = effacée (la ligne du jour disparaît)
export function avecWave(d, date, valeur) {
  const autres = (d.wave || []).filter((x) => x.date !== date)
  if (valeur === undefined) return { ...d, wave: autres }
  const actuel = (d.wave || []).find((x) => x.date === date) || { id: date, date }
  return { ...d, wave: [...autres, { ...actuel, montant: valeur }].sort((a, b) => a.date.localeCompare(b.date)) }
}

// Total de la période
export function wavePeriode(donnees, debut, fin) {
  const jours = (donnees.wave || []).filter((x) => x.date >= debut && x.date <= fin)
  return { total: jours.reduce((t, x) => t + (x.montant || 0), 0), jours: jours.length }
}
