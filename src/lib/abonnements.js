import { ajouterJours, aujourdhui, ecartJours } from './format'

// Un abonnement : { id, nom, montant, debut, produitId, produitNom, prixPain, prises, periodes, report, depuis, renouvellements, archive }
// Il se compte en PAINS, pas en jours : l'abonné peut sauter des jours, rien n'est perdu.
// L'abonnement se termine quand tous les pains payés ont été pris.
// (`duree`, `unite` et `fin` sont encore enregistrés car l'API les exige, mais ne servent plus au calcul.)

export const SEUIL_BIENTOT = 3 // pains restants

export const STATUTS = {
  actif: { libelle: 'En cours', ton: 'succes' },
  bientot: { libelle: 'Bientôt terminé', ton: 'avertissement' },
  'a-venir': { libelle: 'À venir', ton: 'neutre' },
  termine: { libelle: 'Terminé', ton: 'danger' },
  archive: { libelle: 'Archivé', ton: 'neutre' },
}

// Champs de durée exigés par l'API pour un nouvel abonnement (sans effet)
export const dureeSansEffet = (debut) => ({ duree: 1, unite: 'jours', fin: ajouterJours(debut, 1) })

// Nombre de pains couverts par une somme. Ex. : 1 500 FCFA à 150 FCFA le pain → 10 pains.
export function nombrePains(montant, prix) {
  const m = Math.max(0, Math.round(Number(montant) || 0))
  const p = Math.round(Number(prix) || 0)
  if (p <= 0) return null
  return { nombre: Math.floor(m / p), reste: m % p }
}

// Type de pain de l'abonnement. Le prix est gardé tel qu'il était à la création :
// un changement de prix du produit ne modifie pas le nombre de pains payés.
// Anciens abonnements sans type choisi : si tous les pains pris sont du même type, c'est celui-là.
export function typePain(a) {
  if (a.produitId && a.prixPain) return { produitId: a.produitId, nom: a.produitNom || 'pains', prix: a.prixPain }
  const lignes = (a.prises || []).flatMap((p) => p.lignes || [])
  const l = lignes.at(-1)
  if (!l || !(l.prix > 0) || lignes.some((x) => x.produitId !== l.produitId)) return null
  return { produitId: l.produitId, nom: l.nom, prix: l.prix }
}

// ---------- Pains pris avec l'abonnement (simple suivi, sans effet sur le stock ni la caisse) ----------
// a.prises : [{ id, date, le, lignes: [{ produitId, nom, quantite, prix }] }]
export const totalPrise = (p) => (p.lignes || []).reduce((t, l) => t + l.quantite * l.prix, 0)
export const painsPrise = (p) => (p.lignes || []).reduce((t, l) => t + l.quantite, 0)

// Prises du compte en cours, la plus récente en premier.
// a.depuis : moment du dernier renouvellement fait après la fin (le compte est reparti de zéro).
export function prisesEnCours(a) {
  return (a.prises || [])
    .filter((p) => (a.depuis ? p.le > a.depuis : p.date >= a.debut))
    .sort((x, y) => y.date.localeCompare(x.date) || y.le.localeCompare(x.le))
}

// Somme et pains : payés, pris, restants. `jusquau` : situation à la fin de ce jour-là.
// Un autre pain que celui de l'abonnement compte pour sa valeur.
export function soldeAbonnement(a, jusquau) {
  const budget = a.montant * (a.periodes || 1) + (a.report || 0)
  const prises = prisesEnCours(a).filter((p) => !jusquau || p.date <= jusquau)
  const utilise = prises.reduce((t, p) => t + totalPrise(p), 0)
  const reste = budget - utilise
  const type = typePain(a)
  return {
    budget,
    utilise,
    reste,
    prises,
    type,
    pains: prises.reduce((t, p) => t + painsPrise(p), 0),
    painsPayes: type ? nombrePains(budget, type.prix).nombre : null,
    painsRestants: type ? nombrePains(reste, type.prix).nombre : null,
  }
}

export function etatAbonnement(a, jour = aujourdhui()) {
  const solde = soldeAbonnement(a)
  const { painsRestants, reste, prises } = solde
  const dernierePrise = prises[0]?.date || null
  const epuise = painsRestants === null ? reste <= 0 : painsRestants === 0
  let statut = 'actif'
  if (a.archive) statut = 'archive'
  else if (epuise) statut = 'termine'
  else if (jour < a.debut) statut = 'a-venir'
  else if (painsRestants !== null && painsRestants <= SEUIL_BIENTOT && prises.length > 0) statut = 'bientot'
  return {
    statut,
    solde,
    epuise,
    dernierePrise,
    joursDepuisPrise: dernierePrise ? Math.max(0, ecartJours(dernierePrise, jour)) : null,
  }
}

// Renouvellement : une nouvelle somme est payée.
// Encore en cours : elle s'ajoute à ce qui reste. Terminé : le compte repart de zéro aujourd'hui
// (la petite somme restante, inférieure à un pain, est gardée).
export function renouveler(a, jour = aujourdhui(), maintenant = new Date().toISOString()) {
  const { epuise, solde } = etatAbonnement(a, jour)
  const commun = { ...a, renouvellements: (a.renouvellements || 0) + 1, archive: false }
  if (!epuise) return { ...commun, periodes: (a.periodes || 1) + 1 }
  return { ...commun, debut: jour, depuis: maintenant, periodes: 1, report: Math.max(0, solde.reste) }
}

// « 10 pris sur 20 Pains Longs », ou la somme si le type de pain n'est pas connu
export function resumePains({ type, pains, painsPayes }) {
  const pris = pains.toLocaleString('fr-FR')
  return type ? `${pris} pris sur ${painsPayes.toLocaleString('fr-FR')} ${type.nom}` : `${pris} pain${pains > 1 ? 's' : ''} pris`
}

// Abonnements en cours pendant la période [debut, fin] (dates incluses), situation au dernier jour.
// Un abonnement couvre du premier jour à la prise du dernier pain.
export function abonnementsPeriode(donnees, debut, fin) {
  return (donnees.abonnements || [])
    .filter((a) => {
      const { epuise, dernierePrise } = etatAbonnement(a)
      const dernierJour = epuise || a.archive ? dernierePrise || a.debut : null
      return a.debut <= fin && (!dernierJour || dernierJour >= debut)
    })
    .map((a) => ({
      id: a.id,
      nom: a.nom,
      pains: resumePains(soldeAbonnement(a, fin)),
      debut: a.debut,
      montant: a.montant,
    }))
    .sort((x, y) => x.nom.localeCompare(y.nom, 'fr'))
}
