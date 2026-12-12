import { formatNombre } from './format'

// Couleurs des parts des graphiques : ordre fixe, palette vérifiée pour le daltonisme
// (écart suffisant entre voisines). Valeurs toujours écrites à côté (légende, survol).
export const COULEURS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17']
export const GRIS_AUTRES = '#a8a29e'
// Couleur fixe de chaque activité (mêmes que l'inventaire, les dépenses et le tableau de bord)
export const COULEURS_ACTIVITE = { boulangerie: '#b46220', patisserie: '#a3375f', commune: '#a8a29e' }

// 12 500 -> « 12,5 k » ; 1 250 000 -> « 1,25 M » (axes seulement)
export function formatCourt(n) {
  const a = Math.abs(n)
  if (a >= 1e6) return `${String(Math.round(n / 1e4) / 100).replace('.', ',')} M`
  if (a >= 1e4) return `${String(Math.round(n / 100) / 10).replace('.', ',')} k`
  return formatNombre(n)
}
