// Prévision de production : combien fabriquer de chaque produit pour un jour donné.
//
// 1. Ventes attendues en boutique : moyenne pondérée des ventes des mêmes jours de la semaine
//    (4 dernières semaines, les plus récentes comptent plus). Moins de 2 jours connus :
//    moyenne des 7 derniers jours avec des ventes.
//    Un jour en rupture (tout vendu) cache une demande plus forte : sa vente compte pour +15 %.
// 2. + marge de sécurité (au choix).
// 3. + pains des livraisons du jour pris dans le stock de la boutique (bons existants,
//    et livraisons habituelles pas encore saisies).
// Les livraisons « produits à part » sont fabriquées en plus : elles sont indiquées à part.
// Farine nécessaire (sans recette) : kilos par pain observés ces 4 dernières semaines (boulangerie)
// × pains prévus, + farine moyenne d'un jour de pâtisserie ; comparée au stock de farine.
import { ajouterJours, aujourdhui } from './format'
import { depuisBoutique, sortieStock } from './livraisons'
import { livraisonsManquantes } from './habitudes'
import { calculateurStock, depuisKg } from './stock'
import { activiteProduit } from './activite'

export const JOURS_FARINE = 28

export const BONUS_RUPTURE = 0.15
const POIDS = [4, 3, 2, 1]

const n = (v) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

// Ventes boutique et rupture d'un produit un jour (null = pas d'activité ce jour)
function jourProduit(donnees, date, pid) {
  const s = donnees.saisies?.[date]?.[pid]
  if (!s || (!n(s.fabrique) && !n(s.vendu))) return null
  const fabrique = n(s.fabrique)
  const vendu = n(s.vendu)
  // Pains sortis du stock boutique pour des livraisons ce jour-là
  let livresStock = 0
  for (const l of donnees.livraisons || []) {
    if (l.date !== date || l.statut !== 'livree' || !depuisBoutique(l)) continue
    for (const x of l.lignes || []) {
      const so = sortieStock(x)
      if (so.produitId === pid) livresStock += n(so.quantite)
    }
  }
  const restant = fabrique - vendu - livresStock
  return { date, fabrique, vendu, restant, rupture: fabrique > 0 && restant <= 0 }
}

function historique(donnees, date, pid) {
  const memes = [7, 14, 21, 28].map((k) => jourProduit(donnees, ajouterJours(date, -k), pid)).filter(Boolean)
  if (memes.length >= 2) return { jours: memes, methode: 'memes-jours' }
  const recents = []
  for (let k = 1; k <= 14 && recents.length < 7; k++) {
    const j = jourProduit(donnees, ajouterJours(date, -k), pid)
    if (j) recents.push(j)
  }
  return { jours: recents, methode: 'derniers-jours' }
}

// Livraisons prévues ce jour : pains pris dans le stock boutique et pains « à part », par produit
function livraisonsDuJour(donnees, date) {
  const stock = new Map()
  const aPart = new Map()
  const ajouter = (m, pid, q) => m.set(pid, (m.get(pid) || 0) + q)
  const detail = []
  for (const l of donnees.livraisons || []) {
    if (l.date !== date || l.statut === 'annulee') continue
    detail.push({ client: l.client, numero: l.numero, saisie: true })
    for (const x of l.lignes || []) {
      if (depuisBoutique(l)) { const so = sortieStock(x); ajouter(stock, so.produitId, n(so.quantite)) } else ajouter(aPart, x.produitId, n(x.quantite))
    }
  }
  // Clients habituels sans bon pour ce jour : on prévoit leur quantité habituelle
  for (const m of livraisonsManquantes(donnees, date, { jours: 1 })) {
    if (!m.modele) continue
    detail.push({ client: m.client, saisie: false })
    for (const x of m.modele.lignes || []) {
      if (depuisBoutique(m.modele)) { const so = sortieStock(x); ajouter(stock, so.produitId, n(so.quantite)) } else ajouter(aPart, x.produitId, n(x.quantite))
    }
  }
  return { stock, aPart, detail }
}

export function prevoir(donnees, date, { securite = 0.05 } = {}) {
  const liv = livraisonsDuJour(donnees, date)
  const produits = (donnees.produits || []).filter((p) => p.actif).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  const lignes = produits.map((p) => {
    const h = historique(donnees, date, p.id)
    let somme = 0
    let poids = 0
    h.jours.forEach((j, i) => {
      const w = h.methode === 'memes-jours' ? POIDS[i] ?? 1 : 1
      somme += w * (j.rupture ? j.vendu * (1 + BONUS_RUPTURE) : j.vendu)
      poids += w
    })
    const ventes = poids ? somme / poids : null
    const ruptures = h.jours.filter((j) => j.rupture).length
    const invendus = h.jours.reduce((t, j) => t + Math.max(0, j.restant), 0)
    const fabriques = h.jours.reduce((t, j) => t + j.fabrique, 0)
    const livStock = liv.stock.get(p.id) || 0
    const aPart = liv.aPart.get(p.id) || 0
    const boutique = ventes === null ? null : Math.ceil(ventes * (1 + securite))
    return {
      produit: p, ventes, ruptures, jours: h.jours, methode: h.methode,
      tauxInvendus: fabriques > 0 ? invendus / fabriques : null,
      livStock, aPart,
      conseil: boutique === null ? null : boutique + livStock,
      total: boutique === null ? null : boutique + livStock + aPart,
      sansHistorique: ventes === null,
    }
  })

  const farine = farineNecessaire(donnees, date, lignes)
  return { date, lignes, farine, livraisons: liv.detail, securite }
}

// Pains de boulangerie produits un jour (boutique + livraisons « à part »)
function painsBoulangerie(complet, date, ids) {
  let total = 0
  for (const [pid, x] of Object.entries(complet.saisies?.[date] || {})) if (ids.has(pid)) total += n(x.fabrique)
  for (const l of complet.livraisons || []) {
    if (l.date !== date || l.statut !== 'livree' || depuisBoutique(l)) continue
    for (const x of l.lignes || []) if (ids.has(x.produitId)) total += n(x.quantite)
  }
  return total
}

// Farine nécessaire pour le plan, d'après l'historique (kg)
function farineNecessaire(donnees, date, lignes) {
  const complet = donnees.complet || donnees
  const vue = donnees.activite || 'tout'
  const ids = new Set((complet.produits || []).filter((p) => activiteProduit(p) === 'boulangerie').map((p) => p.id))
  let kg = 0, pains = 0, kgPat = 0, joursPat = 0
  for (let k = 1; k <= JOURS_FARINE; k++) {
    const d = ajouterJours(date, -k)
    const f = (complet.farine || []).find((x) => x.date === d)
    if (f?.kg != null) {
      const p = painsBoulangerie(complet, d, ids)
      if (p > 0) { kg += n(f.kg); pains += p }
    }
    if (f?.kgPatisserie != null) { kgPat += n(f.kgPatisserie); joursPat++ }
  }
  const parPain = pains > 0 ? kg / pains : null
  const painsPrevus = lignes.filter((l) => ids.has(l.produit.id)).reduce((t, l) => t + (l.total || 0), 0)
  const boulangerie = vue !== 'patisserie' && parPain !== null ? painsPrevus * parPain : null
  const patisserie = vue !== 'boulangerie' && joursPat > 0 ? kgPat / joursPat : null
  if (boulangerie === null && patisserie === null) return null
  const besoin = (boulangerie || 0) + (patisserie || 0)
  // Stock de farine (page Stock matières) la veille
  const m = (complet.matieres || []).find((x) => x.lieeFarine && depuisKg(1, x.unite) !== null)
  const veille = ajouterJours(date, -1) < aujourdhui() ? ajouterJours(date, -1) : aujourdhui()
  const enUnite = m ? calculateurStock(complet).stockA(m, veille).stock : null
  const stock = enUnite === null || !m ? null : enUnite / depuisKg(1, m.unite)
  return { besoin, boulangerie, patisserie, parPain, painsPrevus, joursPat, stock, manque: stock === null ? null : Math.max(0, besoin - stock), matiere: m || null }
}

// Texte du plan de production (WhatsApp au boulanger)
export function textePlan(nomBoulangerie, plan, formatDate) {
  const L = [`*${nomBoulangerie}* : production conseillée pour ${formatDate(plan.date)}`, '']
  for (const l of plan.lignes) {
    if (!l.total) continue
    L.push(`• ${l.produit.nom} : *${l.total}*${l.aPart ? ` (dont ${l.aPart} pour les livraisons à part)` : ''}`)
  }
  if (plan.livraisons.length) L.push('', `Livraisons prévues : ${plan.livraisons.map((x) => x.client).join(', ')}`)
  return L.join('\n')
}
