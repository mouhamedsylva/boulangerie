// Repas du personnel : sommes prises (dans la caisse) pour le petit-déjeuner et le déjeuner.
// donnees.repas = [{ id: 'AAAA-MM-JJ', date, petitDejeuner?, dejeuner? }] : une ligne par jour, facultative.
// Le total est retiré de la vente totale de pain (et de l'argent attendu en caisse).

export const REPAS = [
  { id: 'petitDejeuner', libelle: 'Petit-déjeuner' },
  { id: 'dejeuner', libelle: 'Déjeuner' },
]

export function repasDuJour(donnees, date) {
  return (donnees.repas || []).find((r) => r.date === date) || {}
}

export const totalRepas = (r) => (r?.petitDejeuner || 0) + (r?.dejeuner || 0)

// champ : 'petitDejeuner' ou 'dejeuner' ; valeur undefined = effacée.
// La ligne du jour disparaît quand les deux sommes sont vides.
export function avecRepas(d, date, champ, valeur) {
  const liste = d.repas || []
  const actuel = liste.find((r) => r.date === date) || { id: date, date }
  const suivant = { ...actuel, [champ]: valeur }
  if (valeur === undefined) delete suivant[champ]
  const autres = liste.filter((r) => r.date !== date)
  if (suivant.petitDejeuner === undefined && suivant.dejeuner === undefined) return { ...d, repas: autres }
  return { ...d, repas: [...autres, suivant].sort((a, b) => a.date.localeCompare(b.date)) }
}

// Sommes de la période
export function repasPeriode(donnees, debut, fin) {
  const jours = (donnees.repas || []).filter((r) => r.date >= debut && r.date <= fin)
  const petitDejeuner = jours.reduce((t, r) => t + (r.petitDejeuner || 0), 0)
  const dejeuner = jours.reduce((t, r) => t + (r.dejeuner || 0), 0)
  return { petitDejeuner, dejeuner, total: petitDejeuner + dejeuner, jours: jours.length }
}
