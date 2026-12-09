// Paiements reçus par Wave : un total par jour et par caisse.
// donnees.wave = [{ id: 'AAAA-MM-JJ', date, montant, patisserie? }] : une ligne par jour, facultative.
// « montant » = caisse Boulangerie, « patisserie » = caisse Pâtisserie (voir montantCaisse).
// Argent encaissé = espèces comptées dans la caisse + Wave, comparé aux ventes.
import { montantCaisse } from './activite'

// Montant Wave du jour (une caisse, ou les deux additionnées), ou null s'il n'est pas saisi
export function waveDuJour(donnees, date, activite = 'tout') {
  return montantCaisse((donnees.wave || []).find((x) => x.date === date), activite)
}

// valeur undefined = effacée pour cette caisse (la ligne disparaît si les deux sont vides)
export function avecWave(d, date, valeur, activite = 'boulangerie') {
  return { ...d, wave: avecMontantCaisse(d.wave, date, valeur, activite) }
}

// Total de la période (toutes les caisses présentes dans ces données)
export function wavePeriode(donnees, debut, fin) {
  const jours = (donnees.wave || []).filter((x) => x.date >= debut && x.date <= fin && montantCaisse(x, 'tout') !== null)
  return { total: jours.reduce((t, x) => t + (montantCaisse(x, 'tout') || 0), 0), jours: jours.length }
}

// Écrit le montant d'une caisse dans la ligne du jour (partagé avec les versements)
export function avecMontantCaisse(liste, date, valeur, activite) {
  const champ = activite === 'patisserie' ? 'patisserie' : 'montant'
  const autres = (liste || []).filter((x) => x.date !== date)
  const actuel = { ...((liste || []).find((x) => x.date === date) || { id: date, date }) }
  if (valeur === undefined) delete actuel[champ]
  else actuel[champ] = valeur
  // Plus rien de saisi pour ce jour : la ligne disparaît
  if (actuel.montant == null && actuel.patisserie == null) return autres
  // Le serveur attend toujours « montant » : 0 quand seule la pâtisserie est saisie
  if (actuel.montant == null) actuel.montant = 0
  return [...autres, actuel].sort((a, b) => a.date.localeCompare(b.date))
}
