// Dépenses : achats de matières premières et charges de la boulangerie
// Une dépense : { id, date (AAAA-MM-JJ), article, quantite (texte libre, facultatif), montant (FCFA) }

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

export function totalDepenses(liste) {
  return liste.reduce((t, d) => t + d.montant, 0)
}

// Regroupe par article (sans tenir compte des majuscules), du plus coûteux au moins coûteux
export function repartitionParArticle(liste) {
  const groupes = new Map()
  for (const d of liste) {
    const cle = d.article.toLowerCase()
    const g = groupes.get(cle) || { article: d.article, montant: 0, achats: 0 }
    g.montant += d.montant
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
