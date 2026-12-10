// Coût de revient et marge brute par produit.
//
// donnees.matieres = [{ id, nom, unite, prix }]   prix = FCFA pour une unité (1 kg, 1 L, 1 sachet…)
// produit.recette  = { rendement, ingredients: [{ matiereId, quantite }], autresFrais }
//   rendement   : nombre de pièces obtenues avec ces quantités (une fournée, un pétrin…)
//   autresFrais : FCFA pour la fournée, hors matières (gaz, électricité, main-d'œuvre…)
// Coût unitaire = (Σ quantité × prix de la matière + autres frais) ÷ rendement
//
// Marge brute d'une période = ventes du produit − coût des pains PRODUITS
// (fabriqués pour la boutique + livraisons « produits à part »). Les invendus sont donc une
// perte incluse dans le coût. Le coût utilise les prix ACTUELS des matières.
import { calculerInventaire } from './inventaire'
import { formatFCFA } from './format'
import { depuisBoutique, livraisonsPeriode } from './livraisons'

export const UNITES_MATIERE = ['kg', 'g', 'L', 'cl', 'unité', 'sachet', 'sac', 'paquet']

const nombre = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

// Détail du coût d'une recette
export function coutRecette(recette, matieres = []) {
  if (!recette) return null
  const parId = new Map(matieres.map((m) => [m.id, m]))
  const lignes = (recette.ingredients || []).map((x) => {
    const matiere = parId.get(x.matiereId) || null
    const quantite = nombre(x.quantite)
    return { matiereId: x.matiereId, matiere, quantite, cout: matiere ? quantite * nombre(matiere.prix) : 0 }
  })
  const autresFrais = nombre(recette.autresFrais)
  const rendement = nombre(recette.rendement)
  const total = lignes.reduce((t, l) => t + l.cout, 0) + autresFrais
  return {
    lignes,
    autresFrais,
    rendement,
    total,
    unitaire: rendement > 0 ? total / rendement : null,
    // Ingrédients dont la matière a été supprimée
    manquantes: lignes.filter((l) => !l.matiere).length,
  }
}

export const coutUnitaire = (produit, matieres) => coutRecette(produit?.recette, matieres)?.unitaire ?? null

// Marge d'une pièce au prix de vente actuel
export function margeUnitaire(produit, matieres) {
  const cout = coutUnitaire(produit, matieres)
  if (cout === null) return null
  const marge = produit.prix - cout
  return { cout, marge, taux: produit.prix > 0 ? marge / produit.prix : null }
}

// Pièces produites à part pour des livraisons (hors stock de la boutique), par produit
function produitsAPart(donnees, debut, fin) {
  const parProduit = new Map()
  for (const l of livraisonsPeriode(donnees, debut, fin)) {
    if (l.statut !== 'livree' || depuisBoutique(l)) continue
    for (const x of l.lignes) parProduit.set(x.produitId, (parProduit.get(x.produitId) || 0) + (x.quantite || 0))
  }
  return parProduit
}

// Ventes, coût de production et marge brute par produit sur une période
export function margesPeriode(donnees, debut, fin) {
  const { lignes } = calculerInventaire(donnees, debut, fin)
  const aPart = produitsAPart(donnees, debut, fin)
  const matieres = donnees.matieres || []
  const resultat = lignes.map((l) => {
    const produit = donnees.produits.find((p) => p.id === l.id)
    const unitaire = coutUnitaire(produit, matieres)
    const produits = l.fabrique + (aPart.get(l.id) || 0)
    const cout = unitaire === null ? null : produits * unitaire
    const marge = cout === null ? null : l.montant - cout
    return {
      id: l.id, nom: l.nom, produit, prix: produit?.prix ?? l.prix, unitaire,
      produits, ventes: l.montant, cout, marge,
      taux: marge === null || l.montant <= 0 ? null : marge / l.montant,
    }
  })
  const avecRecette = resultat.filter((r) => r.unitaire !== null)
  const sansRecette = resultat.filter((r) => r.unitaire === null)
  const ventes = avecRecette.reduce((t, r) => t + r.ventes, 0)
  const cout = avecRecette.reduce((t, r) => t + r.cout, 0)
  return {
    lignes: resultat,
    total: { ventes, cout, marge: ventes - cout, taux: ventes > 0 ? (ventes - cout) / ventes : null },
    sansRecette: { nombre: sansRecette.length, ventes: sansRecette.reduce((t, r) => t + r.ventes, 0), noms: sansRecette.filter((r) => r.produit?.actif !== false).map((r) => r.nom) },
  }
}

// Produits dont la recette utilise une matière (avant de la supprimer)
export const produitsUtilisant = (donnees, matiereId) =>
  donnees.produits.filter((p) => (p.recette?.ingredients || []).some((x) => x.matiereId === matiereId))

// Format d'un coût : arrondi au FCFA, avec une décimale sous 10 FCFA
export function formatCout(v) {
  if (v === null || v === undefined) return '—'
  if (Math.abs(v) < 10 && Math.round(v) !== v) return `${(Math.round(v * 10) / 10).toString().replace('.', ',')} FCFA`
  return formatFCFA(v)
}
