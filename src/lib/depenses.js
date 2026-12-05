// Dépenses : achats de matières premières et charges de la boulangerie
// Une dépense : { id, date (AAAA-MM-JJ), article, quantite (texte libre, facultatif), montant (FCFA),
//   statut ('a-acheter' | 'partiel' | 'achete' ; absent = achete), paye (FCFA déjà payés, si partiel) }
// montant = somme prévue. Les totaux (dépenses, résultat, rapports) comptent ce qui est PAYÉ :
// achetée = montant ; partiellement = paye ; à acheter = 0.

export const STATUTS_DEPENSE = [
  { id: 'a-acheter', libelle: 'À acheter', ton: 'neutre' },
  { id: 'partiel', libelle: 'Acheté(e) partiellement', ton: 'avertissement' },
  { id: 'achete', libelle: 'Acheté(e)', ton: 'succes' },
]
export const statutDepense = (d) => (d.statut === 'a-acheter' || d.statut === 'partiel' ? d.statut : 'achete')
export const libelleStatut = (d) => STATUTS_DEPENSE.find((s) => s.id === statutDepense(d)).libelle

// Somme réellement payée
export function montantPaye(d) {
  const s = statutDepense(d)
  if (s === 'achete') return d.montant
  if (s === 'partiel') return Math.min(d.montant, Math.max(0, d.paye || 0))
  return 0
}
export const resteAAcheter = (d) => d.montant - montantPaye(d)

// Somme prévue de toutes les dépenses (achetées ou non)
export const totalPrevu = (liste) => liste.reduce((t, d) => t + d.montant, 0)

// Dépenses payées (même partiellement), avec montant = somme payée : pour les documents et la clôture
export function depensesPayees(liste) {
  return liste.filter((d) => montantPaye(d) > 0).map((d) => ({ ...d, prevu: d.montant, montant: montantPaye(d) }))
}

export const ARTICLES_COURANTS = [
  'Farine',
  'Améliorant',
  'Sel',
  'Sucre',
  'Levure',
  'Huile',
  'Beurre / margarine',
  'Gaz',
  'Bois',
  'Électricité',
  'Eau',
  'Emballages',
  'Transport',
  'Salaires',
  'Entretien',
]

export function normaliserArticle(texte) {
  const t = texte.trim().replace(/\s+/g, ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function depensesPeriode(donnees, debut, fin) {
  return (donnees.depenses || []).filter((d) => d.date >= debut && d.date <= fin)
}

// Total PAYÉ (à acheter = 0, partiellement = somme déjà payée)
export function totalDepenses(liste) {
  return liste.reduce((t, d) => t + montantPaye(d), 0)
}

// Regroupe par jour (du plus récent au plus ancien) : dépenses, somme payée et somme prévue du jour
export function depensesParJour(liste) {
  const jours = new Map()
  for (const d of liste) {
    const j = jours.get(d.date) || { date: d.date, depenses: [], paye: 0, prevu: 0 }
    j.depenses.push(d)
    j.paye += montantPaye(d)
    j.prevu += d.montant
    jours.set(d.date, j)
  }
  return [...jours.values()].sort((a, b) => b.date.localeCompare(a.date))
}

// Regroupe par article (sans tenir compte des majuscules), du plus coûteux au moins coûteux (sommes payées)
export function repartitionParArticle(liste) {
  const groupes = new Map()
  for (const d of liste) {
    const paye = montantPaye(d)
    if (paye <= 0) continue
    const cle = d.article.toLowerCase()
    const g = groupes.get(cle) || { article: d.article, montant: 0, achats: 0 }
    g.montant += paye
    g.achats += 1
    groupes.set(cle, g)
  }
  return [...groupes.values()].sort((a, b) => b.montant - a.montant)
}

// Suggestions : articles déjà utilisés puis articles courants
export function suggestionsArticles(donnees) {
  const vus = new Map()
  for (const d of donnees.depenses || []) vus.set(d.article.toLowerCase(), d.article)
  for (const a of ARTICLES_COURANTS) if (!vus.has(a.toLowerCase())) vus.set(a.toLowerCase(), a)
  return [...vus.values()]
}
