// Stock des matières premières.
//
// donnees.mouvements = [{ id, date, matiereId, type, quantite, prix?, note?, depenseId?, le }]
//   achat      : entrée en stock (prix = prix d'une unité payé)
//   inventaire : quantité COMPTÉE en fin de journée (point de départ du stock)
//   perte      : sortie hors production (casse, périmé, vol…)
// La consommation de la production est calculée chaque jour avec les recettes :
//   pièces produites (fabriqué boutique + livraisons « produits à part ») × quantité par pièce.
// Une matière « liée à la farine » utilise plutôt les kilos de farine saisis dans la journée (réel).
//
// Stock estimé à une date = dernier inventaire + achats − pertes − consommation depuis.
// Sans inventaire : on part de 0 au premier mouvement (faites un inventaire de départ).
import { ajouterJours, aujourdhui } from './format'
import { KG_PAR_SAC } from './farine'
import { depuisBoutique } from './livraisons'

export const TYPES_MOUVEMENT = {
  achat: { libelle: 'Achat', ton: 'succes' },
  inventaire: { libelle: 'Inventaire', ton: 'neutre' },
  perte: { libelle: 'Perte', ton: 'danger' },
}
export const JOURS_MOYENNE = 14

const n = (v) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

// Kilos de farine -> unité de la matière (kg, g, sac…). null si l'unité ne s'y prête pas.
export function depuisKg(kg, unite) {
  if (unite === 'kg') return kg
  if (unite === 'g') return kg * 1000
  if (unite === 'sac') return kg / KG_PAR_SAC
  return null
}

// Pièces produites par jour et par produit
function productionParJour(donnees) {
  const parJour = new Map()
  const ajouter = (date, pid, q) => {
    if (!q) return
    const j = parJour.get(date) || new Map()
    j.set(pid, (j.get(pid) || 0) + q)
    parJour.set(date, j)
  }
  for (const [date, parProduit] of Object.entries(donnees.saisies || {})) {
    for (const [pid, s] of Object.entries(parProduit)) ajouter(date, pid, n(s.fabrique))
  }
  for (const l of donnees.livraisons || []) {
    if (l.statut !== 'livree' || depuisBoutique(l)) continue
    for (const x of l.lignes || []) ajouter(l.date, x.produitId, n(x.quantite))
  }
  return parJour
}

// Consommation théorique (recettes) : Map date -> Map matiereId -> quantité
export function consommationsTheoriques(donnees) {
  const recettes = new Map()
  for (const p of donnees.produits || []) {
    const r = p.recette
    if (!r || !(n(r.rendement) > 0)) continue
    recettes.set(p.id, (r.ingredients || []).map((x) => ({ matiereId: x.matiereId, parPiece: n(x.quantite) / n(r.rendement) })))
  }
  const resultat = new Map()
  for (const [date, parProduit] of productionParJour(donnees)) {
    const j = new Map()
    for (const [pid, q] of parProduit) {
      for (const ing of recettes.get(pid) || []) j.set(ing.matiereId, (j.get(ing.matiereId) || 0) + q * ing.parPiece)
    }
    if (j.size) resultat.set(date, j)
  }
  return resultat
}

// Outil de calcul réutilisable (une seule passe sur les données)
export function calculateurStock(donnees) {
  const theorique = consommationsTheoriques(donnees)
  const farineReelle = new Map((donnees.farine || []).filter((f) => f.kg != null).map((f) => [f.date, n(f.kg)]))
  const mouvements = [...(donnees.mouvements || [])].sort((a, b) => a.date.localeCompare(b.date) || (a.le || '').localeCompare(b.le || ''))

  // Consommation d'une matière un jour : farine réelle si la matière y est liée et la farine saisie, sinon recettes
  function consommation(matiere, date) {
    if (matiere.lieeFarine && farineReelle.has(date)) {
      const v = depuisKg(farineReelle.get(date), matiere.unite)
      if (v !== null) return { quantite: v, reel: true }
    }
    return { quantite: theorique.get(date)?.get(matiere.id) || 0, reel: false }
  }
  function consommationPeriode(matiere, debut, fin) {
    let total = 0
    for (let d = debut; d <= fin; d = ajouterJours(d, 1)) total += consommation(matiere, d).quantite
    return total
  }

  // Stock estimé en fin de journée `jusqua` ; exclure = id d'un mouvement à ignorer (écart d'un inventaire)
  function stockA(matiere, jusqua, exclure = null) {
    const liste = mouvements.filter((m) => m.matiereId === matiere.id && m.date <= jusqua && m.id !== exclure)
    if (!liste.length) return { stock: null, depuis: null, inventaire: null }
    const inv = [...liste].reverse().find((m) => m.type === 'inventaire')
    const depart = inv ? inv.date : liste[0].date
    let stock = inv ? n(inv.quantite) : 0
    for (const m of liste) {
      if (inv && (m.date < inv.date || m === inv || (m.date === inv.date && (m.le || '') <= (inv.le || '')))) continue
      if (m.type === 'achat') stock += n(m.quantite)
      else if (m.type === 'perte') stock -= n(m.quantite)
    }
    // Sans inventaire, la consommation compte dès le jour du premier mouvement ; après un inventaire (fin de journée), dès le lendemain
    const debutConso = inv ? ajouterJours(inv.date, 1) : depart
    if (debutConso <= jusqua) stock -= consommationPeriode(matiere, debutConso, jusqua)
    return { stock, depuis: depart, inventaire: inv || null }
  }

  // État complet d'une matière aujourd'hui
  function etat(matiere, jour = aujourdhui()) {
    const s = stockA(matiere, jour)
    const debutMoy = ajouterJours(jour, -JOURS_MOYENNE)
    const conso = consommationPeriode(matiere, debutMoy, ajouterJours(jour, -1)) / JOURS_MOYENNE
    const seuil = matiere.seuil != null && matiere.seuil !== '' ? n(matiere.seuil) : null
    const stock = s.stock
    const statut = stock === null ? 'inconnu' : stock <= 0 ? 'rupture' : seuil !== null && stock <= seuil ? 'bas' : 'ok'
    return {
      matiere, stock, depuis: s.depuis, inventaire: s.inventaire, seuil,
      consoJour: conso, joursRestants: stock !== null && conso > 0 ? Math.max(0, stock) / conso : null,
      valeur: stock !== null && stock > 0 ? stock * n(matiere.prix) : 0,
      statut,
    }
  }

  // Écart d'un inventaire : compté − stock estimé juste avant (négatif = manque : gaspillage, perte non notée…)
  function ecartInventaire(m) {
    const matiere = (donnees.matieres || []).find((x) => x.id === m.matiereId)
    if (!matiere) return null
    const avant = stockA(matiere, m.date, m.id)
    if (avant.stock === null) return null
    const ecart = n(m.quantite) - avant.stock
    return { estime: avant.stock, ecart, valeur: ecart * n(matiere.prix) }
  }

  return { consommation, consommationPeriode, stockA, etat, ecartInventaire, mouvements }
}

export const STATUTS_STOCK = {
  rupture: { libelle: 'Rupture', ton: 'danger' },
  bas: { libelle: 'Stock bas', ton: 'avertissement' },
  ok: { libelle: 'OK', ton: 'succes' },
  inconnu: { libelle: 'Inventaire à faire', ton: 'neutre' },
}

// Matières en alerte (rupture ou sous le seuil), pour le tableau de bord
export function alertesStock(donnees, jour = aujourdhui()) {
  const c = calculateurStock(donnees)
  return (donnees.matieres || []).map((m) => c.etat(m, jour)).filter((e) => e.statut === 'rupture' || e.statut === 'bas')
}

// 12.5 -> « 12,5 » ; 3 décimales au plus
export function formatQuantite(q) {
  if (q === null || q === undefined) return '—'
  const r = Math.round(q * 1000) / 1000
  const [ent, dec] = String(Math.abs(r)).split('.')
  return (r < 0 ? '−' : '') + ent.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (dec ? `,${dec.slice(0, 2)}` : '')
}
