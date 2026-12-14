// Factures des dépenses : traçabilité des achats.
// donnees.factures = [{ id, reference, numero?, fournisseur, date, montant, depenses: [id], photos: [{ id, le, taille }] }]
//   reference : numéro de classement donné par l'application (F-2026-001), à recopier sur le papier
//   numero    : numéro écrit sur la facture par le fournisseur (facultatif)
//   depenses  : dépenses couvertes. Le lien est rangé ici, pas dans la dépense : on peut donc
//               ajouter la facture d'une ancienne dépense sans rouvrir une journée clôturée.
// Les images sont sur le serveur, lues à la demande (pas dans les données ni dans les exports).
import { api } from './api'
import { articlesDe, statutDepense } from './depenses'
import { formatDateFr, formatFCFA } from './format'
import { avecJournal, entreeJournal } from './journal'
import { redimensionnerImage } from './produits'
import { activiteDepense } from './activite'

export const PHOTOS_MAX = 6

const cle = (t) => String(t || '').trim().replace(/\s+/g, ' ').toLowerCase()
const sansAccents = (t) => cle(t).normalize('NFD').replace(/[̀-ͯ]/g, '')

// F-2026-001 : numéro suivant de l'année. Le journal est lu aussi : le numéro d'une
// facture supprimée n'est jamais redonné (il peut être écrit sur un papier).
export function referenceSuivante(donnees, date) {
  const prefixe = `F-${date.slice(0, 4)}-`
  const toutes = [
    ...(donnees.factures || []).map((f) => f.reference),
    ...(donnees.journal || []).filter((e) => e.action === 'facture').map((e) => e.details?.reference),
  ]
  const max = toutes.reduce((m, r) => (r?.startsWith(prefixe) ? Math.max(m, parseInt(r.slice(prefixe.length), 10) || 0) : m), 0)
  return `${prefixe}${String(max + 1).padStart(3, '0')}`
}

// Facture de chaque dépense : Map(id de dépense → facture)
export function facturesParDepense(donnees) {
  const m = new Map()
  for (const f of donnees.factures || []) for (const id of f.depenses || []) m.set(id, f)
  return m
}

// Une dépense « à acheter » n'a pas encore de facture
export const attendFacture = (d) => statutDepense(d) !== 'a-acheter'

// Dépenses couvertes et comparaison avec le montant écrit sur la facture.
// ecart = facture − achats ; null tant qu'aucune dépense n'est reliée.
export function controleFacture(donnees, f) {
  const tout = (donnees.complet || donnees).depenses || []
  const ids = new Set(f.depenses || [])
  const depenses = tout.filter((d) => ids.has(d.id)).sort((a, b) => b.date.localeCompare(a.date))
  const total = depenses.reduce((t, d) => t + d.montant, 0)
  return { depenses, total, ecart: depenses.length ? f.montant - total : null, supprimees: ids.size - depenses.length }
}

// Même fournisseur et même numéro : probablement la même facture saisie deux fois
export function doublonFacture(donnees, { id, fournisseur, numero }) {
  if (!cle(numero) || !cle(fournisseur)) return null
  return (donnees.factures || []).find((f) => f.id !== id && sansAccents(f.numero) === sansAccents(numero) && sansAccents(f.fournisseur) === sansAccents(fournisseur)) || null
}

// Fournisseurs déjà saisis, le plus récent d'abord
export function fournisseursConnus(donnees) {
  const vus = new Map()
  for (const f of [...(donnees.factures || [])].sort((a, b) => b.date.localeCompare(a.date))) if (!vus.has(cle(f.fournisseur))) vus.set(cle(f.fournisseur), f.fournisseur)
  return [...vus.values()]
}

// Factures de la vue (Boulangerie, Pâtisserie ou Tout), les plus récentes d'abord.
// Une facture sans dépense reliée est montrée partout : il faut la compléter.
export function facturesVue(donnees) {
  const { activite } = donnees
  return (donnees.factures || [])
    .filter((f) => {
      if (!activite || activite === 'tout') return true
      const { depenses } = controleFacture(donnees, f)
      return !depenses.length || depenses.some((d) => activiteDepense(d) === activite)
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.reference.localeCompare(a.reference, 'fr', { numeric: true }))
}

// Recherche : fournisseur, numéro, référence ou article acheté
export function correspond(donnees, f, texte) {
  const q = sansAccents(texte)
  if (!q) return true
  return [f.fournisseur, f.numero, f.reference, ...controleFacture(donnees, f).depenses.flatMap((d) => [d.article, ...(articlesDe(d) || []).map((a) => a.nom)])].some((x) => sansAccents(x).includes(q))
}

// ---------- Écriture, avec une trace dans le journal ----------
const CHAMPS = [
  ['fournisseur', 'Fournisseur', (v) => v || 'aucun'],
  ['numero', 'Numéro', (v) => v || 'aucun'],
  ['date', 'Date', (v) => formatDateFr(v)],
  ['montant', 'Montant', (v) => formatFCFA(v)],
]

function changements(donnees, avant, apres) {
  const liste = []
  for (const [c, libelle, texte] of CHAMPS) {
    if ((avant[c] ?? '') !== (apres[c] ?? '')) liste.push({ libelle, avant: texte(avant[c]), apres: texte(apres[c]), type: 'texte' })
  }
  const articles = (f) => controleFacture(donnees, f).depenses.map((d) => d.article).join(', ') || 'aucun'
  if (JSON.stringify([...(avant.depenses || [])].sort()) !== JSON.stringify([...(apres.depenses || [])].sort())) {
    liste.push({ libelle: 'Achats reliés', avant: articles(avant), apres: articles(apres), type: 'texte' })
  }
  if (JSON.stringify((avant.photos || []).map((p) => p.id)) !== JSON.stringify((apres.photos || []).map((p) => p.id))) {
    liste.push({ libelle: 'Photos', avant: (avant.photos || []).length, apres: (apres.photos || []).length, type: 'n' })
  }
  return liste
}

const trace = (f, operation, plus = {}) =>
  entreeJournal('facture', f.date, { operation, factureId: f.id, reference: f.reference, fournisseur: f.fournisseur, montant: f.montant, ...(f.numero ? { numero: f.numero } : {}), ...plus })

export function avecFacture(d, f) {
  const avant = (d.factures || []).find((x) => x.id === f.id)
  if (!avant) return avecJournal({ ...d, factures: [...(d.factures || []), f] }, trace(f, 'ajout'))
  const modifications = changements(d, avant, f)
  if (!modifications.length) return d
  return avecJournal({ ...d, factures: d.factures.map((x) => (x.id === f.id ? f : x)) }, trace(f, 'modification', { modifications }))
}

export function sansFacture(d, f) {
  return avecJournal({ ...d, factures: (d.factures || []).filter((x) => x.id !== f.id) }, trace(f, 'suppression'))
}

export const historiqueFacture = (donnees, id) =>
  (donnees.journal || []).filter((e) => e.action === 'facture' && e.details?.factureId === id).sort((a, b) => b.le.localeCompare(a.le))

// ---------- Photos ----------
// Assez grande pour lire les petits caractères d'un ticket, environ 0,4 Mo
export const preparerPhoto = (fichier) => redimensionnerImage(fichier, 1800)

const cache = new Map() // images déjà lues pendant cette visite

export async function envoyerPhoto(factureId, photo) {
  const r = await api.post(`/factures/${encodeURIComponent(factureId)}/photos`, { id: photo.id, image: photo.image })
  cache.set(photo.id, photo.image)
  return { id: r.id, le: r.le, taille: r.taille }
}

export async function lirePhoto(factureId, id) {
  if (!cache.has(id)) cache.set(id, (await api.get(`/factures/${encodeURIComponent(factureId)}/photos/${encodeURIComponent(id)}`)).image)
  return cache.get(id)
}
