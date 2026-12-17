import { formatNombre } from './format'
import { carLivraison } from './cars'
// Livraisons de pains aux clients, avec traçabilité
// Une livraison :
// { id, numero, date, heure, client, telephone, lieu, livreur, note,
//   car: 'matin' | 'soir',                          // car (fournée) d'où partent les pains
//   lignes: [{ produitId, nom, quantite, prix, retour }],   // nom et prix figés à la saisie
//   // retour = pains rapportés par le client : déduits du bon (non payés), ils reviennent
//   // dans le restant du produit et comptent comme invendus (pertes ou sacs).
//   statut: 'a-livrer' | 'livree' | 'annulee', paye: boolean,
//   historique: [{ le: date-heure ISO, action }] }
//
// Seules les livraisons « livrée » sortent du stock et comptent dans le chiffre d'affaires.

export const STATUTS_LIVRAISON = {
  'a-livrer': { libelle: 'À livrer', ton: 'avertissement' },
  livree: { libelle: 'Livrée', ton: 'succes' },
  annulee: { libelle: 'Annulée', ton: 'neutre' },
}

// Pains retournés d'une ligne, et pains gardés par le client (quantité livrée − retours)
export const retourLigne = (x) => Math.max(0, Math.min(x.retour || 0, x.quantite || 0))
export const qteNette = (x) => (x.quantite || 0) - retourLigne(x)

export function montantLivraison(l) {
  return l.lignes.reduce((t, x) => t + qteNette(x) * x.prix, 0)
}

export function retoursLivraison(l) {
  return l.lignes.reduce((t, x) => t + retourLigne(x), 0)
}

// Une livraison dont le montant est indiqué est payée à la livraison (comptée directement) ;
// sans montant (0 FCFA), elle reste à régler en fin de mois, ou marquée payée à la main.
export function estPayee(l) {
  return !!l.paye || montantLivraison(l) > 0
}

export function quantiteLivraison(l) {
  return l.lignes.reduce((t, x) => t + qteNette(x), 0)
}

export function evenement(action) {
  return { le: new Date().toISOString(), action }
}

export function formatHorodatage(iso) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
}

// Numéro de bon : LIV-AAAAMMJJ-001, séquence par jour
export function numeroLivraison(donnees, date) {
  const prefixe = `LIV-${date.replaceAll('-', '')}-`
  const existants = (donnees.livraisons || [])
    .filter((l) => l.numero?.startsWith(prefixe))
    .map((l) => parseInt(l.numero.slice(prefixe.length), 10) || 0)
  return prefixe + String(Math.max(0, ...existants) + 1).padStart(3, '0')
}

export function livraisonsPeriode(donnees, debut, fin, { inclureAnnulees = false } = {}) {
  return (donnees.livraisons || [])
    .filter((l) => l.date >= debut && l.date <= fin && (inclureAnnulees || l.statut !== 'annulee'))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.heure || '').localeCompare(b.heure || '') || a.numero.localeCompare(b.numero))
}

// Origine des pains livrés : pris dans le stock de la boutique (true) ou produits à part.
// Absent = produits à part (anciennes livraisons).
export const depuisBoutique = (l) => l?.depuisBoutique === true
export const ORIGINES_LIVRAISON = [
  { id: true, libelle: 'Stock de la boutique', aide: 'Les pains livrés sont retirés du restant de la boutique' },
  { id: false, libelle: 'Produits à part', aide: 'Pains fabriqués en plus pour ce client : le restant ne bouge pas' },
]

const fmtN = formatNombre

// Regroupe les livraisons d'un produit par client, prix et origine (période de plusieurs jours)
function regrouper(details) {
  const groupes = new Map()
  for (const d of details) {
    const cle = `${d.client}|${d.prix}|${d.boutique}`
    const g = groupes.get(cle) || { ...d, quantite: 0, retour: 0 }
    g.quantite += d.quantite
    g.retour += d.retour || 0
    groupes.set(cle, g)
  }
  return [...groupes.values()]
}

// Livraisons regroupées par client (tous produits) : [{ client, quantite, montant }]
export function livraisonsParClient(details) {
  const groupes = new Map()
  for (const d of details) {
    const g = groupes.get(d.client) || { client: d.client, quantite: 0, montant: 0, retour: 0 }
    g.quantite += d.quantite
    g.retour += d.retour || 0
    g.montant += d.quantite * d.prix
    groupes.set(d.client, g)
  }
  return [...groupes.values()].sort((a, b) => b.montant - a.montant || a.client.localeCompare(b.client))
}

// Pains réellement sortis du stock pour une ligne de livraison.
// Par défaut : le même produit, la même quantité. Une ligne peut préciser un autre produit
// (ex. 5 Pains Longs faits avec 15 Petits Pains : stockProduitId = Petits Pains, stockQuantite = 15).
export function sortieStock(x) {
  const autre = !!x.stockProduitId && x.stockProduitId !== x.produitId
  return { produitId: autre ? x.stockProduitId : x.produitId, quantite: autre ? (x.stockQuantite ?? x.quantite) : x.quantite, autre }
}

// Texte du calcul du restant d'une ligne : « 20 en boutique − 9 vendus − 10 livrés (Mame Berthé) = 1 »
// sorties : pains retirés du stock de ce produit pour les livraisons (livresParProduit)
export function calculRestant({ fabrique, vendu, sorties = [], retour = 0, restant }) {
  const fmt = fmtN
  const livres = sorties.map((d) => `− ${fmt(d.quantite)} ${d.pour ? `pour ${d.pour}` : `livré${d.quantite > 1 ? 's' : ''}`} (${d.client})`)
  const retours = retour > 0 ? [`+ ${fmt(retour)} retourné${retour > 1 ? 's' : ''} par les clients`] : []
  return [`${fmt(fabrique || 0)} en boutique`, `− ${fmt(vendu || 0)} vendu${vendu > 1 ? 's' : ''}`, ...livres, ...retours].join(' ') + ` = ${fmt(restant)}`
}

// Montant d'une ligne de produit = ventes de la boutique (et revente des invendus).
// Les livraisons n'y sont pas : elles ont leur propre ligne, sous le total du tableau.
export const montantBoutique = (l) => l.montant - l.montantLivre

// Texte du calcul du montant d'une ligne : « 32 vendus × 150 = 4 800 FCFA »
export function calculMontant({ vendu, prix, montant, montantLivre = 0, montantRevente = 0 }) {
  const ventes = montant - montantLivre - montantRevente
  const detail = prix != null && vendu ? `${fmtN(vendu)} vendu${vendu > 1 ? 's' : ''} × ${fmtN(prix)} = ${fmtN(ventes)}` : fmtN(ventes)
  return montantRevente ? `${detail} + revente ${fmtN(montantRevente)} = ${fmtN(montant - montantLivre)} FCFA` : `${detail} FCFA`
}

// Texte des livraisons d'une ligne : « 70 × 110 Aliou, 10 × 130 Mame Berthé [boutique] = 9 000 FCFA »
export function calculLivraisons({ montantLivre = 0, details = [] }) {
  const det = regrouper(details).map((d) => `${fmtN(d.quantite)} × ${fmtN(d.prix)} ${d.client}${d.retour ? ` (${fmtN(d.retour)} retourné${d.retour > 1 ? 's' : ''})` : ''}${d.boutique ? ' [boutique]' : ''}`).join(', ')
  return `${det} = ${fmtN(montantLivre)} FCFA`
}

// Livraisons effectuées : quantités et montants par produit (pour l'inventaire)
// quantite, montant = pains gardés par les clients (retours déduits)
// boutique = quantité prise dans le stock de la boutique (retirée du restant)
// retour = pains rapportés par les clients : ils reviennent dans le restant du produit livré
// parCar = { matin: { quantite, montant, boutique, retour }, soir: { … } } : la même chose, car par car
// details = [{ client, numero, date, quantite, prix, boutique }] de chaque livraison (ventes du produit)
// sorties = [{ client, numero, quantite, pour }] : pains retirés du stock de CE produit. Une ligne
// peut être prise dans le stock d'un autre produit (pour = « 5 Pains Longs »).
export function livresParProduit(donnees, debut, fin) {
  const parProduit = new Map()
  const entree = (id) => {
    if (!parProduit.has(id)) parProduit.set(id, { quantite: 0, montant: 0, boutique: 0, retour: 0, details: [], sorties: [], parCar: { matin: { quantite: 0, montant: 0, boutique: 0, retour: 0 }, soir: { quantite: 0, montant: 0, boutique: 0, retour: 0 } } })
    return parProduit.get(id)
  }
  for (const l of livraisonsPeriode(donnees, debut, fin)) {
    if (l.statut !== 'livree') continue
    const car = carLivraison(l)
    for (const x of l.lignes) {
      const p = entree(x.produitId)
      const net = qteNette(x)
      const retour = retourLigne(x)
      p.quantite += net
      p.montant += net * x.prix
      p.retour += retour
      p.parCar[car].retour += retour
      p.parCar[car].quantite += net
      p.parCar[car].montant += net * x.prix
      if (x.quantite > 0) p.details.push({ client: l.client, numero: l.numero, date: l.date, quantite: net, retour, prix: x.prix, boutique: depuisBoutique(l), car })
      if (!depuisBoutique(l)) continue
      const so = sortieStock(x)
      if (!(so.quantite > 0)) continue
      const st = entree(so.produitId)
      st.boutique += so.quantite
      st.parCar[car].boutique += so.quantite
      st.sorties.push({ client: l.client, numero: l.numero, quantite: so.quantite, pour: so.autre ? `${fmtN(x.quantite)} ${x.nom}` : null })
    }
  }
  return parProduit
}

// Clients déjà livrés : pour pré-remplir téléphone et lieu
export function clientsConnus(donnees) {
  const clients = new Map()
  for (const l of [...(donnees.livraisons || [])].sort((a, b) => a.date.localeCompare(b.date))) {
    clients.set(l.client.toLowerCase(), { client: l.client, telephone: l.telephone, lieu: l.lieu })
  }
  return [...clients.values()].sort((a, b) => a.client.localeCompare(b.client, 'fr'))
}

export function enRetard(l, jour) {
  return l.statut === 'a-livrer' && l.date < jour
}

export function resumeLignes(l) {
  return l.lignes.map((x) => `${x.quantite} ${x.nom}${retourLigne(x) ? ` (${retourLigne(x)} retourné${retourLigne(x) > 1 ? 's' : ''})` : ''}`).join(', ')
}

// « 15 Petits Pains pour 5 Pains Longs » : lignes prises dans le stock d'un autre produit
export function resumeSorties(l, produits) {
  return l.lignes
    .map((x) => ({ x, so: sortieStock(x) }))
    .filter(({ so }) => so.autre)
    .map(({ x, so }) => `${fmtN(so.quantite)} ${produits.find((p) => p.id === so.produitId)?.nom || 'pains'} pour ${fmtN(x.quantite)} ${x.nom}`)
    .join(', ')
}

// ---------- Paiement mensuel ----------
// Les clients livrés paient à la fin du mois : un relevé par client et par mois
// regroupe les livraisons effectuées (statut « livrée ») de ce mois.

const cleClient = (nom) => nom.trim().toLowerCase()

// mois : 'AAAA-MM-JJ' (n'importe quel jour du mois)
export function relevesMois(donnees, mois) {
  const prefixe = mois.slice(0, 7)
  const parClient = new Map()
  for (const l of donnees.livraisons || []) {
    if (l.statut !== 'livree' || !l.date.startsWith(prefixe)) continue
    const cle = cleClient(l.client)
    const r = parClient.get(cle) || { cle, client: l.client, telephone: '', lieu: '', livraisons: [], pains: 0, montant: 0, regle: 0 }
    r.livraisons.push(l)
    r.pains += quantiteLivraison(l)
    r.montant += montantLivraison(l)
    if (estPayee(l)) r.regle += montantLivraison(l)
    if (l.telephone) r.telephone = l.telephone
    if (l.lieu) r.lieu = l.lieu
    parClient.set(cle, r)
  }
  return [...parClient.values()]
    .map((r) => ({
      ...r,
      // du plus récent au plus ancien
      livraisons: r.livraisons.sort((a, b) => b.date.localeCompare(a.date) || b.numero.localeCompare(a.numero)),
      reste: r.montant - r.regle,
      statut: r.regle === 0 ? 'a-encaisser' : r.regle === r.montant ? 'regle' : 'partiel',
    }))
    .sort((a, b) => b.reste - a.reste || a.client.localeCompare(b.client, 'fr'))
}

export const STATUTS_RELEVE = {
  'a-encaisser': { libelle: 'À encaisser', ton: 'avertissement' },
  partiel: { libelle: 'Partiellement réglé', ton: 'avertissement' },
  regle: { libelle: 'Réglé', ton: 'succes' },
}

// Relevés non réglés des mois passés (avant le mois de « jour »)
export function relevesEnAttente(donnees, jour) {
  const moisCourant = jour.slice(0, 7)
  const mois = new Set(
    (donnees.livraisons || [])
      .filter((l) => l.statut === 'livree' && !estPayee(l) && l.date.slice(0, 7) < moisCourant)
      .map((l) => l.date.slice(0, 7) + '-01'),
  )
  return [...mois].sort().flatMap((m) => relevesMois(donnees, m).filter((r) => r.reste > 0).map((r) => ({ ...r, mois: m })))
}

// Livraisons concernées par l'encaissement d'un relevé
export function estDansReleve(l, cle, mois) {
  return l.statut === 'livree' && !estPayee(l) && cleClient(l.client) === cle && l.date.startsWith(mois.slice(0, 7))
}

// Numéro WhatsApp : 9 chiffres = numéro sénégalais, préfixe 221 ajouté
export function numeroWhatsApp(tel) {
  const chiffres = (tel || '').replace(/\D/g, '').replace(/^00/, '')
  if (!chiffres) return ''
  return chiffres.length === 9 ? '221' + chiffres : chiffres
}

// Argent des livraisons encaissé le jour même (payées à la livraison : montant indiqué).
// Cet argent entre dans la caisse : il fait partie de l'attendu.
// Seuls les produits présents dans donnees.produits comptent (vue Boulangerie / Pâtisserie).
// Renvoie { montant, liste: [{ client, numero, montant }] }
export function livraisonsEncaissees(donnees, date) {
  const produits = new Set((donnees.produits || []).map((p) => p.id))
  const liste = []
  for (const l of livraisonsPeriode(donnees, date, date)) {
    if (l.statut !== 'livree' || !estPayee(l)) continue
    const montant = l.lignes.filter((x) => produits.has(x.produitId)).reduce((t, x) => t + qteNette(x) * x.prix, 0)
    if (montant > 0) liste.push({ client: l.client, numero: l.numero, montant })
  }
  return { montant: liste.reduce((t, x) => t + x.montant, 0), liste }
}

// ---------- Livraisons aux écoles ----------
const sansAccents = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const estEcole = (l) => /\becole\b/.test(sansAccents(l.client))
// Prix d'un pain pour les écoles : sert à estimer le montant du mois (bons saisis à 0 FCFA, réglés en fin de mois)
export const PRIX_PAIN_ECOLE = 130

// Pains livrés aux écoles : pour le mois de `jour` et depuis le début, par école et par produit
export function livraisonsEcoles(donnees, jour) {
  const prefixe = jour.slice(0, 7)
  const ecoles = new Map()
  for (const l of donnees.livraisons || []) {
    if (l.statut !== 'livree' || !estEcole(l)) continue
    const cle = sansAccents(l.client).trim().replace(/\s+/g, ' ')
    const e = ecoles.get(cle) || { cle, client: l.client.trim(), mois: { pains: 0, montant: 0, livraisons: 0, jours: new Set(), produits: new Map() }, total: 0, jourPains: 0, derniere: null }
    const q = quantiteLivraison(l)
    e.total += q
    if (l.date === jour) e.jourPains += q
    if (!e.derniere || l.date > e.derniere) e.derniere = l.date
    if (l.date.startsWith(prefixe)) {
      e.mois.pains += q
      e.mois.montant += montantLivraison(l)
      e.mois.livraisons += 1
      e.mois.jours.add(l.date)
      for (const x of l.lignes || []) e.mois.produits.set(x.nom, (e.mois.produits.get(x.nom) || 0) + qteNette(x))
    }
    ecoles.set(cle, e)
  }
  return [...ecoles.values()]
    .map((e) => ({ ...e, mois: { ...e.mois, jours: e.mois.jours.size, produits: [...e.mois.produits].sort((a, b) => b[1] - a[1]) } }))
    .sort((a, b) => b.mois.pains - a.mois.pains)
}
