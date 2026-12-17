import { livresParProduit } from './livraisons'
import { reventeParProduit } from './invendus'
import { repasPeriode } from './repas'
import { wavePeriode } from './wave'
import { sacsPeriode } from './sacs'

// Calcule l'inventaire par produit sur une période [debut, fin] (dates AAAA-MM-JJ)
// Stock restant = fabriqué − vendu − livraisons prises dans le stock de la boutique
//                 + pains retournés par les clients (ils reviennent comme invendus).
// livreBoutique = pains de la boutique partis en livraison, retours déduits.
// Les livraisons « produits à part » (commandées la veille) ne sortent pas de ce stock.
// Montant = ventes boutique (prix enregistré au moment de la vente)
//         + livraisons effectuées (prix figé sur le bon de livraison)
//         + revente des invendus de la veille (prix réduit)
//         + sacs de pains invendus (50 kg) vendus pendant la période (total.montantSacs, hors lignes)
// total.montant est NET : ventes − repas du personnel (total.montantBrut = avant déduction,
// égal à la somme des lignes ; total.repas = sommes prises pour les repas).
export function calculerInventaire(donnees, debut, fin) {
  const lignes = new Map()
  const ligne = (produit) => {
    if (!lignes.has(produit.id)) {
      lignes.set(produit.id, { produit, fabrique: 0, vendu: 0, livre: 0, livreBoutique: 0, retour: 0, detailsLivraisons: [], sortiesLivraisons: [], montant: 0, montantLivre: 0, revendu: 0, montantRevente: 0, prix: new Set() })
    }
    return lignes.get(produit.id)
  }

  for (const [date, parProduit] of Object.entries(donnees.saisies)) {
    if (date < debut || date > fin) continue
    for (const [produitId, s] of Object.entries(parProduit)) {
      const produit = donnees.produits.find((p) => p.id === produitId)
      if (!produit) continue
      const l = ligne(produit)
      const vendu = s.vendu || 0
      const prix = s.prixVente ?? produit.prix
      l.fabrique += s.fabrique || 0
      l.vendu += vendu
      l.montant += vendu * prix
      if (vendu > 0) l.prix.add(prix)
    }
  }

  for (const [produitId, liv] of livresParProduit(donnees, debut, fin)) {
    const produit = donnees.produits.find((p) => p.id === produitId)
    if (!produit) continue
    const l = ligne(produit)
    l.livre += liv.quantite
    l.livreBoutique += liv.boutique - liv.retour
    l.retour += liv.retour
    l.detailsLivraisons.push(...liv.details)
    l.sortiesLivraisons.push(...liv.sorties)
    l.montantLivre += liv.montant
    l.montant += liv.montant
  }

  // Invendus de la veille revendus à prix réduit : comptés le jour de la revente
  for (const [produitId, rv] of reventeParProduit(donnees, debut, fin)) {
    const produit = donnees.produits.find((p) => p.id === produitId)
    if (!produit) continue
    const l = ligne(produit)
    l.revendu += rv.quantite
    l.montantRevente += rv.montant
    l.montant += rv.montant
  }

  // Les produits actifs apparaissent même sans saisie
  for (const p of donnees.produits) if (p.actif) ligne(p)

  const resultat = [...lignes.values()]
    .map((l) => ({
      id: l.produit.id,
      nom: l.produit.nom,
      // Prix affiché : prix boutique enregistré (ou « variable » s'il a changé sur la période)
      prix: l.prix.size === 1 ? [...l.prix][0] : l.prix.size === 0 ? l.produit.prix : null,
      fabrique: l.fabrique,
      vendu: l.vendu,
      livre: l.livre,
      sortis: l.vendu + l.livre,
      livreBoutique: l.livreBoutique,
      retour: l.retour,
      detailsLivraisons: l.detailsLivraisons,
      sortiesLivraisons: l.sortiesLivraisons,
      restant: l.fabrique - l.vendu - l.livreBoutique,
      montant: l.montant,
      montantLivre: l.montantLivre,
      revendu: l.revendu,
      montantRevente: l.montantRevente,
    }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  const total = resultat.reduce(
    (t, l) => ({
      fabrique: t.fabrique + l.fabrique,
      vendu: t.vendu + l.vendu,
      livre: t.livre + l.livre,
      livreBoutique: t.livreBoutique + l.livreBoutique,
      retour: t.retour + l.retour,
      sortis: t.sortis + l.sortis,
      restant: t.restant + l.restant,
      montant: t.montant + l.montant,
      montantLivre: t.montantLivre + l.montantLivre,
      revendu: t.revendu + l.revendu,
      montantRevente: t.montantRevente + l.montantRevente,
    }),
    { fabrique: 0, vendu: 0, livre: 0, livreBoutique: 0, retour: 0, sortis: 0, restant: 0, montant: 0, montantLivre: 0, revendu: 0, montantRevente: 0 },
  )

  // Sacs de pains invendus vendus : comptés dans les ventes (et la caisse), pas dans les lignes produits
  const sacs = sacsPeriode(donnees, debut, fin)
  total.sacs = sacs.sacs
  total.montantSacs = sacs.montant
  total.montant += sacs.montant

  total.montantBrut = total.montant
  total.repas = repasPeriode(donnees, debut, fin).total
  // Wave : moyen de paiement. Les pains payés par Wave sont déjà dans « Vendu » :
  // le montant est seulement indiqué (« dont … par Wave »), pas ajouté aux ventes.
  total.wave = wavePeriode(donnees, debut, fin).total
  total.montant = total.montantBrut - total.repas

  return { lignes: resultat, total }
}
