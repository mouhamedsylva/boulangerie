import { activiteComptage } from './activite'
import { livresParProduit } from './livraisons'
import { aDeuxCars, ajouterVenteCar, carsDe } from './cars'

// Caisse : ventes au comptoir enregistrées ticket par ticket.
// Chaque ticket alimente la saisie du jour (saisies[date][produit].vendu),
// donc l'inventaire, le tableau de bord et le PDF restent cohérents.
//
// Ticket : { id, numero, date, le (ISO), lignes: [{ produitId, nom, quantite, prix }],
//            total, mode: 'especes' | 'wave' | 'orange-money', recu, annule,
//            car: 'matin' | 'soir' }  (car : ventes des produits à deux cars)

export const MODES_PAIEMENT = [
  { id: 'especes', libelle: 'Espèces' },
  { id: 'wave', libelle: 'Wave' },
  { id: 'orange-money', libelle: 'Orange Money' },
]

export const libelleMode = (id) => MODES_PAIEMENT.find((m) => m.id === id)?.libelle || id

// Prix appliqué : celui figé à la première vente du jour, sinon le prix du catalogue
export function prixDuJour(donnees, date, produit) {
  return donnees.saisies[date]?.[produit.id]?.prixVente ?? produit.prix
}

// Stock disponible au comptoir (null si la production du jour n'est pas saisie).
// Produit à deux cars : stock du car choisi.
export function stockDisponible(donnees, date, produitId, car = 'matin') {
  const s = donnees.saisies[date]?.[produitId]
  const liv = livresParProduit(donnees, date, date).get(produitId)
  if (aDeuxCars(donnees.produits.find((p) => p.id === produitId))) {
    const v = carsDe(s)[car]
    if (!v.fabrique) return null
    return v.fabrique - (v.vendu || 0) - (liv?.parCar[car].boutique || 0)
  }
  if (!s?.fabrique) return null
  return s.fabrique - (s.vendu || 0) - (liv?.boutique || 0)
}

export function numeroTicket(donnees, date) {
  const prefixe = `T-${date.replaceAll('-', '')}-`
  const n = (donnees.ventes || []).filter((t) => t.numero.startsWith(prefixe)).length
  return prefixe + String(n + 1).padStart(3, '0')
}

// Ajoute (sens = 1) ou retire (sens = -1) les quantités d'un ticket dans la saisie du jour
// produits : catalogue (produits à deux cars : la vente va sur le car du ticket)
function reporter(saisies, date, lignes, sens, produits = [], car = 'matin') {
  const jour = { ...(saisies[date] || {}) }
  for (const x of lignes) {
    let s = { ...(jour[x.produitId] || {}) }
    if (aDeuxCars(produits.find((p) => p.id === x.produitId))) s = ajouterVenteCar(s, car, sens * x.quantite)
    else s.vendu = Math.max(0, (s.vendu || 0) + sens * x.quantite)
    if (sens > 0 && s.prixVente == null) s.prixVente = x.prix
    jour[x.produitId] = s
  }
  return { ...saisies, [date]: jour }
}

export function enregistrerTicket(d, ticket) {
  return { ...d, saisies: reporter(d.saisies, ticket.date, ticket.lignes, 1, d.produits, ticket.car), ventes: [...(d.ventes || []), ticket] }
}

export function annulerTicket(d, id) {
  const t = (d.ventes || []).find((x) => x.id === id)
  if (!t || t.annule) return d
  return {
    ...d,
    saisies: reporter(d.saisies, t.date, t.lignes, -1, d.produits, t.car),
    ventes: d.ventes.map((x) => (x.id === id ? { ...x, annule: true } : x)),
  }
}

export const heureTicket = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// Total en caisse sur une période : dernier comptage de chaque jour et de chaque
// activité (boulangerie, pâtisserie : caisses séparées), additionnés
export function totalEnCaisse(donnees, debut, fin) {
  const parJour = new Map()
  for (const c of donnees.comptages || []) {
    if (c.date < debut || c.date > fin) continue
    const cle = `${c.date}|${activiteComptage(c)}`
    const p = parJour.get(cle)
    if (!p || c.le > p.le) parJour.set(cle, c)
  }
  const derniers = [...parJour.values()]
  return {
    montant: derniers.reduce((t, c) => t + c.montant, 0),
    jours: new Set(derniers.map((c) => c.date)).size,
    dernier: derniers.sort((a, b) => b.le.localeCompare(a.le))[0] || null,
  }
}
