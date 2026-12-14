// Journal des modifications (trace d'audit) : on y ajoute des entrées, on ne les modifie
// ni ne les supprime jamais (le serveur refuse aussi toute suppression).
// donnees.journal = [{ id, date (jour concerné), le (date-heure ISO), action, details }]
//   action 'cloture'           : journée clôturée ; details = { chiffres, modifications? (après réouverture), note? }
//   action 'reouverture'       : journée rouverte ; details = { motif, avant (chiffres au moment de la clôture), clotureLe }
//   action 'livraison-absente' : pas de livraison ce jour pour un client habituel ; details = { client, cle, motif? }
//   action 'facture'           : facture ajoutée, modifiée ou supprimée ; details = { operation, factureId, reference, fournisseur, montant, numero?, modifications? }
import { formatFCFA, formatNombre } from './format'

const nouvelIdJournal = () => `j${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const ACTIONS_JOURNAL = {
  cloture: { libelle: 'Journée clôturée', ton: 'succes' },
  reouverture: { libelle: 'Journée rouverte', ton: 'avertissement' },
  'livraison-absente': { libelle: 'Pas de livraison', ton: 'neutre' },
  facture: { libelle: 'Facture', ton: 'neutre' },
}

export function entreeJournal(action, date, details = {}) {
  return { id: nouvelIdJournal(), date, le: new Date().toISOString(), action, details }
}

export const avecJournal = (d, ...entrees) => ({ ...d, journal: [...(d.journal || []), ...entrees] })

// Entrées d'un jour (les plus anciennes d'abord) ; tout le journal, les plus récentes d'abord
export const journalDuJour = (donnees, date) =>
  (donnees.journal || []).filter((e) => e.date === date).sort((a, b) => a.le.localeCompare(b.le))
export const journalTrie = (donnees) => [...(donnees.journal || [])].sort((a, b) => b.le.localeCompare(a.le))

export const nombreReouvertures = (donnees, date) => journalDuJour(donnees, date).filter((e) => e.action === 'reouverture').length

// Chiffres clés d'un récapitulatif de clôture (gardés dans le journal pour comparer)
export function chiffresRecap(r) {
  if (!r) return null
  const produits = {}
  for (const p of r.produits || []) produits[p.nom] = { fabrique: p.fabrique || 0, vendu: p.vendu || 0, livre: p.livre || 0 }
  return {
    ventes: r.ventes ?? 0,
    fabrique: r.production?.fabrique ?? 0,
    vendu: r.boutique?.vendu ?? 0,
    livraisonsPains: r.livraisons?.pains ?? 0,
    livraisonsMontant: r.livraisons?.montant ?? 0,
    depenses: r.depenses?.total ?? 0,
    especes: r.caisse?.compte ?? null,
    wave: r.caisse?.wave ?? null,
    ecart: r.caisse?.ecart ?? null,
    produits,
  }
}

const CHAMPS = [
  ['ventes', 'Ventes', 'fcfa'],
  ['fabrique', 'Pains fabriqués', 'n'],
  ['vendu', 'Pains vendus en boutique', 'n'],
  ['livraisonsPains', 'Pains livrés', 'n'],
  ['livraisonsMontant', 'Montant des livraisons', 'fcfa'],
  ['depenses', 'Dépenses', 'fcfa'],
  ['especes', 'Espèces comptées', 'fcfa'],
  ['wave', 'Wave', 'fcfa'],
  ['ecart', 'Différence de caisse', 'fcfa'],
]
const CHAMPS_PRODUIT = [['fabrique', 'fabriqués'], ['vendu', 'vendus'], ['livre', 'livrés']]

// Différences entre les chiffres avant la réouverture et ceux de la nouvelle clôture
export function differences(avant, apres) {
  if (!avant || !apres) return []
  const liste = []
  for (const [cle, libelle, type] of CHAMPS) {
    if (avant[cle] !== apres[cle]) liste.push({ libelle, avant: avant[cle], apres: apres[cle], type })
  }
  const noms = [...new Set([...Object.keys(avant.produits || {}), ...Object.keys(apres.produits || {})])].sort((a, b) => a.localeCompare(b, 'fr'))
  for (const nom of noms) {
    const a = avant.produits?.[nom] || {}
    const b = apres.produits?.[nom] || {}
    for (const [cle, mot] of CHAMPS_PRODUIT) {
      if ((a[cle] || 0) !== (b[cle] || 0)) liste.push({ libelle: `${nom} : ${mot}`, avant: a[cle] || 0, apres: b[cle] || 0, type: 'n' })
    }
  }
  return liste
}

export function formatValeur(v, type) {
  if (v === null || v === undefined) return 'non saisi'
  if (type === 'texte') return v
  return type === 'fcfa' ? formatFCFA(v) : formatNombre(v)
}

// Dernière réouverture d'un jour, si elle n'a pas encore été suivie d'une clôture
export function reouvertureEnCours(donnees, date) {
  const entrees = journalDuJour(donnees, date).filter((e) => e.action === 'cloture' || e.action === 'reouverture')
  const derniere = entrees[entrees.length - 1]
  return derniere?.action === 'reouverture' ? derniere : null
}

// Texte court d'une entrée (liste du journal)
export function resumeEntree(e) {
  const d = e.details || {}
  if (e.action === 'reouverture') return `Motif : ${d.motif || 'non indiqué'}`
  if (e.action === 'facture') {
    const mot = { ajout: 'ajoutée', modification: 'modifiée', suppression: 'supprimée' }[d.operation] || ''
    return `${d.reference} ${mot} · ${d.fournisseur} · ${formatFCFA(d.montant)}`
  }
  if (e.action === 'livraison-absente') return `${d.client}${d.motif ? ` · ${d.motif}` : ''}`
  if (e.action === 'cloture') {
    const parts = []
    if (d.chiffres) parts.push(`Ventes ${formatFCFA(d.chiffres.ventes)}`)
    if (d.chiffres?.ecart != null) parts.push(`différence de caisse ${d.chiffres.ecart > 0 ? '+' : ''}${formatFCFA(d.chiffres.ecart)}`)
    if (d.modifications) parts.push(d.modifications.length ? `${d.modifications.length} changement${d.modifications.length > 1 ? 's' : ''} après réouverture` : 'aucun changement après réouverture')
    return parts.join(' · ')
  }
  return ''
}
