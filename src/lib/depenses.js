// Dépenses : achats de matières premières et charges de la boulangerie
// Une dépense : { id, date (AAAA-MM-JJ), article, quantite (texte libre, facultatif), montant (FCFA),
//   statut ('a-acheter' | 'partiel' | 'achete' ; absent = achete), paye (FCFA déjà payés, si partiel) }
// Achat de plusieurs articles : articles = [{ id, nom, montant, achete }]. montant, statut et paye
// sont alors déduits des articles cochés (avecArticles) : tous les calculs restent les mêmes.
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

// ---------- Achat de plusieurs articles ----------
export const articlesDe = (d) => (Array.isArray(d.articles) && d.articles.length ? d.articles : null)
export const sommeArticles = (articles) => articles.reduce((t, a) => t + (a.montant || 0), 0)

// Dépense avec ces articles : somme, statut et somme payée recalculés d'après les cases cochées
export function avecArticles(d, articles) {
  const coches = articles.filter((a) => a.achete)
  const suite = { ...d, articles, montant: sommeArticles(articles) }
  suite.statut = coches.length === articles.length ? 'achete' : coches.length ? 'partiel' : 'a-acheter'
  if (suite.statut === 'partiel') suite.paye = sommeArticles(coches)
  else delete suite.paye
  return suite
}
export const cocherArticle = (d, id, achete) => avecArticles(d, d.articles.map((a) => (a.id === id ? { ...a, achete } : a)))
export const toutCocher = (d) => avecArticles(d, d.articles.map((a) => ({ ...a, achete: true })))

// « Courses (Sucre, Huile) » : articles achetés, pour les documents
function libellePaye(d) {
  const noms = articlesDe(d)?.filter((a) => a.achete).map((a) => a.nom)
  return noms?.length ? `${d.article} (${noms.join(', ')})` : d.article
}

// Somme prévue de toutes les dépenses (achetées ou non)
export const totalPrevu = (liste) => liste.reduce((t, d) => t + d.montant, 0)

// Dépenses payées (même partiellement), avec montant = somme payée : pour les documents et la clôture
export function depensesPayees(liste) {
  return liste.filter((d) => montantPaye(d) > 0).map((d) => ({ ...d, article: libellePaye(d), prevu: d.montant, montant: montantPaye(d) }))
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
    // Achat de plusieurs articles : chaque article acheté compte dans son propre poste
    const lignes = articlesDe(d)?.filter((a) => a.achete).map((a) => [a.nom, a.montant]) || [[d.article, montantPaye(d)]]
    for (const [article, paye] of lignes) {
      if (paye <= 0) continue
      const cle = article.toLowerCase()
      const g = groupes.get(cle) || { article, montant: 0, achats: 0 }
      g.montant += paye
      g.achats += 1
      groupes.set(cle, g)
    }
  }
  return [...groupes.values()].sort((a, b) => b.montant - a.montant)
}

// Suggestions : articles déjà utilisés puis articles courants
export function suggestionsArticles(donnees) {
  const vus = new Map()
  for (const d of donnees.depenses || []) for (const nom of articlesDe(d)?.map((a) => a.nom) || [d.article]) vus.set(nom.toLowerCase(), nom)
  for (const a of ARTICLES_COURANTS) if (!vus.has(a.toLowerCase())) vus.set(a.toLowerCase(), a)
  return [...vus.values()]
}
