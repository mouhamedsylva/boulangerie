// Matières premières (farine, levure, sel…) : unités et affichage des prix.
// donnees.matieres = [{ id, nom, unite, prix, seuil?, lieeFarine? }]   prix = FCFA pour une unité
import { formatFCFA } from './format'

export const UNITES_MATIERE = ['kg', 'g', 'L', 'cl', 'unité', 'sachet', 'sac', 'paquet']

// Prix d'une unité : une décimale sous 10 FCFA (ex. « 2,5 FCFA » le gramme)
export function formatCout(v) {
  if (v === null || v === undefined) return '—'
  if (Math.abs(v) < 10 && Math.round(v) !== v) return `${(Math.round(v * 10) / 10).toString().replace('.', ',')} FCFA`
  return formatFCFA(v)
}
