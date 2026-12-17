import { activiteProduit } from './activite'

// Production en deux cars (fournées) : car du matin et car du soir.
// Un produit « à deux cars » (produit.deuxCars) a, chaque jour, une production et des ventes
// par car : saisies[date][produitId].cars = { matin: { fabrique, vendu }, soir: { fabrique, vendu } }.
// fabrique et vendu de la saisie restent la SOMME des deux cars : l'inventaire, les statistiques,
// la clôture et le serveur continuent de lire ces totaux sans changement.
// Les autres produits (Pains Riches, Petits Pains…) ont une seule production par jour.
// Les cars ne concernent que la boulangerie : la pâtisserie a toujours une seule production.
// Une livraison indique son car (livraison.car, « matin » par défaut pour les anciens bons).

export const CARS = [
  { id: 'matin', libelle: 'Car du matin', court: 'Matin' },
  { id: 'soir', libelle: 'Car du soir', court: 'Soir' },
]
export const libelleCar = (id) => CARS.find((c) => c.id === id)?.libelle || 'Car du matin'

export const aDeuxCars = (produit) => produit?.deuxCars === true && activiteProduit(produit) === 'boulangerie'
export const carLivraison = (l) => (l?.car === 'soir' ? 'soir' : 'matin')
// Car proposé par défaut à la caisse : le matin jusqu'à 15 h
export const carParDefaut = (heure = new Date().getHours()) => (heure < 15 ? 'matin' : 'soir')

const propre = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v != null))

// Chiffres de chaque car d'une saisie. Ancienne saisie (sans détail) : tout est sur le car du matin.
export function carsDe(s) {
  if (s?.cars) return { matin: propre(s.cars.matin), soir: propre(s.cars.soir) }
  return { matin: propre({ fabrique: s?.fabrique, vendu: s?.vendu }), soir: {} }
}

const somme = (cars, champ) => {
  const v = CARS.map((c) => cars[c.id][champ]).filter((x) => x != null)
  return v.length ? v.reduce((a, b) => a + b, 0) : undefined
}

// Saisie dont un champ d'un car change (n = undefined : champ vidé) ; les totaux sont recalculés
export function avecCar(s, car, champ, n) {
  const cars = carsDe(s)
  cars[car] = propre({ ...cars[car], [champ]: n })
  const suivant = { ...(s || {}), cars }
  for (const c of ['fabrique', 'vendu']) {
    const v = somme(cars, c)
    if (v === undefined) delete suivant[c]
    else suivant[c] = v
  }
  return suivant
}

// Ajoute (ou retire) des ventes sur un car (tickets de caisse)
export function ajouterVenteCar(s, car, quantite) {
  const cars = carsDe(s)
  return avecCar(s, car, 'vendu', Math.max(0, (cars[car].vendu || 0) + quantite))
}
