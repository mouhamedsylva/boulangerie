// Sommes versées par le propriétaire dans la caisse (monnaie, fond de caisse) :
// un total par jour, commun aux deux activités.
// donnees.versements = [{ id: 'AAAA-MM-JJ', date, montant }] : une ligne par jour, facultative.
// Ce ne sont pas des ventes (le chiffre d'affaires ne change pas), mais cet argent est
// dans la caisse : argent attendu = ventes + versements.

// Montant versé le jour, ou null s'il n'est pas saisi
export function versementDuJour(donnees, date) {
  const v = (donnees.versements || []).find((x) => x.date === date)
  return v ? v.montant : null
}

// valeur undefined = effacée (la ligne du jour disparaît)
export function avecVersement(d, date, valeur) {
  const autres = (d.versements || []).filter((x) => x.date !== date)
  if (valeur === undefined) return { ...d, versements: autres }
  const actuel = (d.versements || []).find((x) => x.date === date) || { id: date, date }
  return { ...d, versements: [...autres, { ...actuel, montant: valeur }].sort((a, b) => a.date.localeCompare(b.date)) }
}

// Total de la période
export function versementsPeriode(donnees, debut, fin) {
  const jours = (donnees.versements || []).filter((x) => x.date >= debut && x.date <= fin)
  return { total: jours.reduce((t, x) => t + (x.montant || 0), 0), jours: jours.length }
}
