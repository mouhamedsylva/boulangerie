// Sommes versées par le propriétaire dans la caisse (monnaie, fond de caisse) :
// un total par jour et par caisse (« montant » = Boulangerie, « patisserie » = Pâtisserie).
// donnees.versements = [{ id: 'AAAA-MM-JJ', date, montant, patisserie? }] : une ligne par jour, facultative.
// Ce ne sont pas des ventes (le chiffre d'affaires ne change pas), mais cet argent est
// dans la caisse : argent attendu = ventes + versements.
import { montantCaisse } from './activite'
import { avecMontantCaisse } from './wave'

// Montant versé le jour (une caisse, ou les deux additionnées), ou null s'il n'est pas saisi
export function versementDuJour(donnees, date, activite = 'tout') {
  return montantCaisse((donnees.versements || []).find((x) => x.date === date), activite)
}

// valeur undefined = effacée pour cette caisse
export function avecVersement(d, date, valeur, activite = 'boulangerie') {
  return { ...d, versements: avecMontantCaisse(d.versements, date, valeur, activite) }
}

// Total de la période
export function versementsPeriode(donnees, debut, fin) {
  const jours = (donnees.versements || []).filter((x) => x.date >= debut && x.date <= fin && montantCaisse(x, 'tout') !== null)
  return { total: jours.reduce((t, x) => t + (montantCaisse(x, 'tout') || 0), 0), jours: jours.length }
}
