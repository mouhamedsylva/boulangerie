import { ajouterJours, ajouterMois, aujourdhui, ecartJours } from './format'

// Un abonnement : { id, nom, montant, duree, unite, debut, fin, renouvellements, archive }
// `fin` est exclusive : premier jour qui n'est plus couvert.
// Jours restants = fin − aujourd'hui : le compteur diminue chaque jour.

export const UNITES = [
  ['jours', 'jour', 'jours'],
  ['semaines', 'semaine', 'semaines'],
  ['mois', 'mois', 'mois'],
]

export const SEUIL_BIENTOT = 3 // jours

export function ajouterDuree(iso, duree, unite) {
  if (unite === 'mois') return ajouterMois(iso, duree)
  if (unite === 'semaines') return ajouterJours(iso, duree * 7)
  return ajouterJours(iso, duree)
}

export function libelleDuree({ duree, unite }) {
  const [, un, plusieurs] = UNITES.find(([u]) => u === unite) || UNITES[0]
  return `${duree} ${duree > 1 ? plusieurs : un}`
}

export function etatAbonnement(a, jour = aujourdhui()) {
  const total = Math.max(1, ecartJours(a.debut, a.fin))
  const restants = Math.max(0, ecartJours(jour, a.fin))
  const commence = jour >= a.debut
  let statut = 'actif'
  if (a.archive) statut = 'archive'
  else if (restants === 0) statut = 'termine'
  else if (!commence) statut = 'a-venir'
  else if (restants <= SEUIL_BIENTOT) statut = 'bientot'
  return {
    statut,
    joursRestants: commence ? restants : total,
    total,
    progression: commence ? Math.min(1, 1 - restants / total) : 0,
    dernierJour: ajouterJours(a.fin, -1),
    joursDepuisFin: restants === 0 ? ecartJours(a.fin, jour) : 0,
  }
}

export const STATUTS = {
  actif: { libelle: 'En cours', ton: 'succes' },
  bientot: { libelle: 'Bientôt terminé', ton: 'avertissement' },
  'a-venir': { libelle: 'À venir', ton: 'neutre' },
  termine: { libelle: 'Terminé', ton: 'danger' },
  archive: { libelle: 'Archivé', ton: 'neutre' },
}

// Renouvellement : la nouvelle période démarre à la fin de l'actuelle,
// ou aujourd'hui si l'abonnement est déjà terminé.
// periodes : nombre de paiements qui couvrent la période en cours [debut, fin)
// (un renouvellement avant la fin s'ajoute à la période ; après la fin, on repart de 1).
export function renouveler(a, jour = aujourdhui()) {
  const termine = a.fin <= jour
  const depart = termine ? jour : a.fin
  return {
    ...a,
    debut: termine ? jour : a.debut,
    fin: ajouterDuree(depart, a.duree, a.unite),
    renouvellements: (a.renouvellements || 0) + 1,
    periodes: termine ? 1 : (a.periodes || 1) + 1,
    archive: false,
  }
}

// ---------- Pains pris avec l'abonnement (simple suivi, sans effet sur le stock ni la caisse) ----------
// a.prises : [{ id, date, le, lignes: [{ produitId, nom, quantite, prix }] }]
// Valeur d'un pain = prix du produit au moment de la prise.
export const totalPrise = (p) => (p.lignes || []).reduce((t, l) => t + l.quantite * l.prix, 0)
export const painsPrise = (p) => (p.lignes || []).reduce((t, l) => t + l.quantite, 0)

// Prises de la période en cours (les périodes précédentes ne comptent plus)
export function prisesEnCours(a) {
  return (a.prises || []).filter((p) => p.date >= a.debut && p.date < a.fin).sort((x, y) => y.le.localeCompare(x.le))
}

// Somme payée pour la période en cours, utilisée, restante
export function soldeAbonnement(a) {
  const budget = a.montant * (a.periodes || 1)
  const prises = prisesEnCours(a)
  const utilise = prises.reduce((t, p) => t + totalPrise(p), 0)
  const pains = prises.reduce((t, p) => t + painsPrise(p), 0)
  return { budget, utilise, reste: budget - utilise, pains, prises }
}

// Abonnements actifs pendant la période [debut, fin] (dates incluses),
// y compris ceux archivés depuis : ils couvraient bien ces jours-là.
export function abonnementsPeriode(donnees, debut, fin) {
  return (donnees.abonnements || [])
    .filter((a) => a.debut <= fin && a.fin > debut)
    .map((a) => ({
      id: a.id,
      nom: a.nom,
      duree: libelleDuree(a),
      debut: a.debut,
      dernierJour: ajouterJours(a.fin, -1),
      montant: a.montant,
    }))
    .sort((x, y) => x.nom.localeCompare(y.nom, 'fr'))
}

// Type de pain choisi à la création : nombre de pains couverts par la somme payée.
// Le prix est gardé tel qu'il était à la création (a.prixPain) : un changement de prix
// du produit ne modifie pas les abonnements déjà faits.
// Ex. : 1 500 FCFA de Pains Longs à 150 FCFA → 10 pains.
export function nombrePains(montant, prix) {
  const m = Math.max(0, Math.round(Number(montant) || 0))
  const p = Math.round(Number(prix) || 0)
  if (p <= 0) return null
  return { nombre: Math.floor(m / p), reste: m % p }
}

export function painsAbonnement(a) {
  if (!a.produitId || !a.prixPain) return null
  const r = nombrePains(a.montant * (a.periodes || 1), a.prixPain)
  return r && { ...r, nom: a.produitNom || 'pains', prix: a.prixPain }
}
