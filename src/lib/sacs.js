// Sacs de pains invendus (50 kg) vendus : un suivi par jour, à part.
// donnees.sacs = [{ id: 'AAAA-MM-JJ', date, sacs, prix }] (prix = prix d'un sac, 1 200 FCFA par défaut)
// Cet argent n'entre ni dans les ventes (chiffre d'affaires) ni dans la caisse.
export const PRIX_SAC = 1200
export const POIDS_SAC = 50 // kg

// Sacs vendus le jour, ou null
export function sacsDuJour(donnees, date) {
  return (donnees.sacs || []).find((x) => x.date === date) || null
}

// champs : { sacs?, prix? } ; sacs vide (undefined) = la ligne du jour disparaît
export function avecSacs(d, date, champs) {
  const autres = (d.sacs || []).filter((x) => x.date !== date)
  const actuel = (d.sacs || []).find((x) => x.date === date) || { id: date, date, sacs: 0, prix: PRIX_SAC }
  const suivant = { ...actuel, ...champs }
  if (suivant.sacs === undefined) return { ...d, sacs: autres }
  if (suivant.prix === undefined) suivant.prix = PRIX_SAC
  return { ...d, sacs: [...autres, suivant].sort((a, b) => a.date.localeCompare(b.date)) }
}

// Sacs vendus pendant [debut, fin]
export function sacsPeriode(donnees, debut, fin) {
  const liste = (donnees.sacs || [])
    .filter((x) => x.date >= debut && x.date <= fin && x.sacs > 0)
    .map((x) => ({ ...x, montant: x.sacs * x.prix }))
    .sort((a, b) => b.date.localeCompare(a.date))
  return {
    liste,
    sacs: liste.reduce((t, x) => t + x.sacs, 0),
    montant: liste.reduce((t, x) => t + x.montant, 0),
  }
}
