// Invendus et pertes : ce que deviennent les pains restants d'une journée.
// donnees.invendus = [{ id: 'AAAA-MM-JJ_produitId', date, produitId, jete, donne, revendu, transforme, prixRevente? }]
//   date        = jour de fabrication des pains restants
//   jete        = jetés (perte)
//   donne       = donnés (perte)
//   revendu     = mis dans les sacs de 50 kg (en pains, sans montant : les sacs vendus sont suivis
//                 à part, voir lib/sacs.js). Ancien usage : revendus le lendemain à prixRevente.
//   transforme  = transformés (chapelure, pain perdu…)
import { ajouterJours } from './format'
import { sacsPeriode } from './sacs'

export const DESTINATIONS = [
  { id: 'jete', libelle: 'Jetés', court: 'jetés' },
  { id: 'donne', libelle: 'Donnés', court: 'donnés' },
  { id: 'revendu', libelle: 'Mis en sac', court: 'mis en sac' },
  { id: 'transforme', libelle: 'Transformés', court: 'transformés' },
]

export const idInvendu = (date, produitId) => `${date}_${produitId}`

// Invendus d'un jour, par produit
export function invendusDuJour(donnees, date) {
  return new Map((donnees.invendus || []).filter((x) => x.date === date).map((x) => [x.produitId, x]))
}

// Modifie un champ (jete, donne, revendu, transforme, prixRevente) ; valeur undefined = effacé.
// La ligne disparaît quand tout est vide.
export function avecInvendu(d, date, produitId, champ, valeur) {
  const id = idInvendu(date, produitId)
  const liste = d.invendus || []
  const actuel = liste.find((x) => x.id === id) || { id, date, produitId }
  const suivant = { ...actuel, [champ]: valeur }
  if (valeur === undefined) delete suivant[champ]
  const autres = liste.filter((x) => x.id !== id)
  const vide = DESTINATIONS.every((x) => !suivant[x.id]) && suivant.prixRevente == null
  return { ...d, invendus: vide ? autres : [...autres, suivant] }
}

const quantiteRenseignee = (x) => DESTINATIONS.reduce((t, k) => t + (x?.[k.id] || 0), 0)

// Pains revendus pendant [debut, fin] : invendus de la veille de chaque jour.
// Seulement les anciennes saisies avec un prix de revente : les pains mis en sac ne rapportent rien ici.
export function reventeParProduit(donnees, debut, fin) {
  const de = ajouterJours(debut, -1)
  const a = ajouterJours(fin, -1)
  const parProduit = new Map()
  for (const x of donnees.invendus || []) {
    if (x.date < de || x.date > a || !x.revendu || x.prixRevente == null) continue
    const produit = donnees.produits.find((p) => p.id === x.produitId)
    if (!produit) continue
    const r = parProduit.get(x.produitId) || { quantite: 0, montant: 0 }
    r.quantite += x.revendu
    r.montant += x.revendu * x.prixRevente
    parProduit.set(x.produitId, r)
  }
  return parProduit
}

// Bilan des invendus d'une période (jour de fabrication), à partir des lignes d'inventaire
// lignes : calculerInventaire(...).lignes (restant = fabriqué − vendu)
export function bilanInvendus(donnees, debut, fin, lignes) {
  const t = { restant: 0, jete: 0, donne: 0, revendu: 0, transforme: 0, renseigne: 0, nonRenseigne: 0, valeurPerdue: 0, reventePrevue: 0 }
  const prix = new Map(donnees.produits.map((p) => [p.id, p.prix]))
  for (const l of lignes) t.restant += Math.max(0, l.restant)
  for (const x of donnees.invendus || []) {
    if (x.date < debut || x.date > fin) continue
    const p = prix.get(x.produitId) ?? 0
    for (const k of DESTINATIONS) t[k.id] += x[k.id] || 0
    t.valeurPerdue += ((x.jete || 0) + (x.donne || 0)) * p
    t.reventePrevue += x.prixRevente != null ? (x.revendu || 0) * x.prixRevente : 0
  }
  t.renseigne = quantiteRenseignee(t)
  t.nonRenseigne = Math.max(0, t.restant - t.renseigne)
  return t
}

// « jetés 2 · donnés 3 · revendus 8 » (seulement les destinations non nulles)
export function resumeDestinations(t) {
  return DESTINATIONS.filter((k) => t[k.id]).map((k) => `${k.court} ${t[k.id]}`).join(' · ')
}

export { quantiteRenseignee }

// Invendus de la période par produit (jour de fabrication) : pour l'inventaire et le PDF
export function invendusParProduit(donnees, debut, fin) {
  const parProduit = new Map()
  for (const x of donnees.invendus || []) {
    if (x.date < debut || x.date > fin) continue
    const produit = donnees.produits.find((p) => p.id === x.produitId)
    if (!produit) continue
    const r = parProduit.get(x.produitId) || { nom: produit.nom, jete: 0, donne: 0, revendu: 0, transforme: 0, total: 0, pertes: 0 }
    for (const k of DESTINATIONS) r[k.id] += x[k.id] || 0
    r.total += quantiteRenseignee(x)
    r.pertes += ((x.jete || 0) + (x.donne || 0)) * produit.prix
    parProduit.set(x.produitId, r)
  }
  const lignes = [...parProduit.values()].filter((r) => quantiteRenseignee(r) > 0).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  const total = lignes.reduce(
    (t, r) => ({ jete: t.jete + r.jete, donne: t.donne + r.donne, revendu: t.revendu + r.revendu, transforme: t.transforme + r.transforme, total: t.total + r.total, pertes: t.pertes + r.pertes }),
    { jete: 0, donne: 0, revendu: 0, transforme: 0, total: 0, pertes: 0 },
  )
  // Sacs de 50 kg vendus sur la période (suivi à part, hors ventes et caisse)
  return { lignes, total, sacs: sacsPeriode(donnees, debut, fin) }
}
