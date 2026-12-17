// Farine du jour, en kilos.
// donnees.farine = [{ id: 'AAAA-MM-JJ', date: 'AAAA-MM-JJ', kg?, kgPatisserie?, restant? }] : une ligne par jour.
//   kg           = farine utilisée par la boulangerie dans la journée
//   kgPatisserie = farine utilisée par la pâtisserie (même stock de farine)
//   restant      = farine restant en stock (fin de journée), commune aux deux activités
//   kgCars       = { matin?, soir? } : farine de la boulangerie par car ; kg = leur somme

import { KG_PAR_SAC, stockFarineA } from './stock'
import { aujourdhui } from './format'
export { KG_PAR_SAC }

// Kilos utilisés un jour pour une activité ('boulangerie', 'patisserie' ou 'tout' = les deux) ; null = non saisi
export function kgActivite(f, activite = 'tout') {
  if (!f) return null
  if (activite === 'boulangerie') return f.kg ?? null
  if (activite === 'patisserie') return f.kgPatisserie ?? null
  if (f.kg == null && f.kgPatisserie == null) return null
  return Math.round(((Number(f.kg) || 0) + (Number(f.kgPatisserie) || 0)) * 100) / 100
}

export function farineDuJour(donnees, date) {
  return (donnees.farine || []).find((f) => f.date === date) || {}
}

// champ : 'kg', 'kgPatisserie' ou 'restant' ; valeur undefined = champ effacé.
// La ligne du jour disparaît quand les deux champs sont vides.
export function avecFarine(d, date, champ, valeur) {
  const actuel = (d.farine || []).find((f) => f.date === date) || { id: date, date }
  const suivant = { ...actuel, [champ]: valeur }
  if (valeur === undefined) delete suivant[champ]
  const autres = (d.farine || []).filter((f) => f.date !== date)
  if (suivant.kg === undefined && suivant.kgPatisserie === undefined && suivant.restant === undefined) return { ...d, farine: autres }
  return { ...d, farine: [...autres, suivant].sort((a, b) => a.date.localeCompare(b.date)) }
}

// Farine de la boulangerie par car. Ancienne saisie (kg sans détail) : comptée sur le car du matin.
export function farineCars(f) {
  if (f?.kgCars) return { matin: f.kgCars.matin ?? null, soir: f.kgCars.soir ?? null }
  return { matin: f?.kg ?? null, soir: null }
}

// Farine utilisée par un car (valeur undefined = effacée) ; kg = somme des deux cars
export function avecFarineCar(d, date, car, valeur) {
  const actuel = (d.farine || []).find((f) => f.date === date) || {}
  const cars = { ...farineCars(actuel), [car]: valeur ?? null }
  const kgCars = Object.fromEntries(Object.entries(cars).filter(([, v]) => v != null))
  const vide = Object.keys(kgCars).length === 0
  const total = vide ? undefined : Math.round(Object.values(kgCars).reduce((t, v) => t + v, 0) * 100) / 100
  const suite = avecFarine(d, date, 'kg', total)
  return {
    ...suite,
    farine: (suite.farine || []).map((f) => {
      if (f.date !== date) return f
      const reste = { ...f }
      delete reste.kgCars
      return vide ? reste : { ...reste, kgCars }
    }),
  }
}

// Utilisée : somme de la période (pour l'activité de la vue, ou les deux).
// Restante : stock calculé (poids entré − farine utilisée) en fin de période ; sinon, ancienne saisie manuelle.
export function farinePeriode(donnees, debut, fin, activite = donnees.activite || 'tout') {
  const jours = (donnees.farine || []).filter((f) => f.date >= debut && f.date <= fin).sort((a, b) => a.date.localeCompare(b.date))
  const somme = (act) => Math.round(jours.reduce((t, f) => t + (Number(kgActivite(f, act)) || 0), 0) * 100) / 100
  const utilises = jours.filter((f) => kgActivite(f, activite) != null)
  const jusqua = fin < aujourdhui() ? fin : aujourdhui()
  const calcule = stockFarineA(donnees.complet || donnees, jusqua)
  const stock = calcule !== null ? { restant: calcule, date: jusqua } : [...jours].reverse().find((f) => f.restant != null)
  return {
    kg: somme(activite),
    // détail par activité : seulement pour les deux activités ensemble
    ...(activite === 'tout' ? { boulangerie: somme('boulangerie'), patisserie: somme('patisserie') } : {}),
    jours: utilises.length,
    restant: stock?.restant ?? null,
    dateRestant: stock?.date ?? null,
  }
}

// « 52 kg » ou, si la pâtisserie a utilisé de la farine, « 52 kg (boulangerie 50 · pâtisserie 2) »
// f = { kg, boulangerie, patisserie } (kg = total)
export function texteFarineUtilisee(f, vide = 'Non saisie') {
  if (f?.kg == null) return vide
  const total = `${formatKg(f.kg)} kg`
  return Number(f.patisserie) > 0 ? `${total} (boulangerie ${formatKg(f.boulangerie || 0)} · pâtisserie ${formatKg(f.patisserie)})` : total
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
