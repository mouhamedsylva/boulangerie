// Clôture de la journée : récapitulatif validé puis journée verrouillée.
// donnees.clotures = [{ id: 'AAAA-MM-JJ', date, le (ISO), recap, note? }]
import { calculerInventaire } from './inventaire'
import { depensesPayees, depensesPeriode, totalDepenses } from './depenses'
import { estPayee, livraisonsEncaissees, livraisonsPeriode, montantLivraison, quantiteLivraison } from './livraisons'
import { farineDuJour, kgActivite } from './farine'
import { stockFarineA } from './stock'
import { bilanInvendus } from './invendus'
import { formatDateFr } from './format'
import { repasDuJour } from './repas'
import { waveDuJour } from './wave'
import { versementDuJour, versementsPeriode } from './versements'
import { ACTIVITES, activiteComptage, activiteDepense, activiteProduit, avecPatisserie, motArticle, vueActivite } from './activite'
import { fondVeille, retraitDuJour } from './fondCaisse'
import { livraisonsManquantes } from './habitudes'
import { avecJournal, chiffresRecap, differences, entreeJournal, reouvertureEnCours } from './journal'

export const clotureDu = (donnees, date) => (donnees.clotures || []).find((c) => c.date === date) || null
export const estCloture = (donnees, date) => clotureDu(donnees, date) !== null

// Dernier comptage du jour pour chaque activité (caisses séparées)
function derniersComptages(donnees, date) {
  const parActivite = new Map()
  for (const c of donnees.comptages || []) {
    if (c.date !== date) continue
    const a = activiteComptage(c)
    const p = parActivite.get(a)
    if (!p || c.le > p.le) parActivite.set(a, c)
  }
  return parActivite
}

// Chiffres d'une activité pour un jour (ventes, argent attendu et compté)
export function chiffresActivite(donnees, date, activite) {
  const vue = vueActivite(donnees, activite)
  const { total: t } = calculerInventaire(vue, date, date)
  const boutique = t.montantBrut - t.montantLivre - t.montantRevente - t.montantSacs
  const attendu = boutique + t.montantRevente + t.montantSacs - t.repas
  // (le Wave est déjà dans les pains vendus : il n'est pas ajouté à l'attendu, mais à l'encaissé)
  // + versements du propriétaire dans cette caisse
  // + monnaie laissée dans la caisse de cette activité le jour précédent
  const fond = fondVeille(donnees, date, activite).montant
  // + livraisons payées à la livraison ce jour (argent mis dans la caisse)
  const attenduTotal = attendu + versementsPeriode(vue, date, date).total + fond + livraisonsEncaissees(vue, date).montant
  const c = derniersComptages(donnees, date).get(activite)
  const retrait = retraitDuJour(donnees, date, activite)
  const compte = c ? c.montant : null
  // Wave de cette caisse : s'ajoute aux espèces comptées
  const wave = waveDuJour(vue, date)
  const encaisse = compte === null ? null : compte + (wave || 0)
  // Dépenses de l'activité (hors dépenses communes)
  const depenses = totalDepenses(depensesPeriode(vue, date, date))
  return {
    id: activite,
    libelle: ACTIVITES.find((a) => a.id === activite)?.libelle,
    fabrique: t.fabrique,
    vendu: t.vendu,
    boutique,
    ventes: t.montant,
    attendu: attenduTotal,
    fondVeille: fond,
    laisse: retrait ? retrait.laisse : null,
    emporte: retrait ? retrait.emporte : null,
    emportePar: retrait?.emportePar || null,
    compte,
    wave,
    encaisse,
    ecart: encaisse === null ? null : encaisse - attenduTotal,
    depenses,
    resultat: t.montant - depenses,
  }
}

// Récapitulatif d'une journée (enregistré tel quel dans la clôture)
export function recapJournee(donnees, date) {
  const { lignes, total: t } = calculerInventaire(donnees, date, date)
  const livrees = livraisonsPeriode(donnees, date, date).filter((l) => l.statut === 'livree')
  const aLivrer = (donnees.livraisons || []).filter((l) => l.date === date && l.statut === 'a-livrer')
  const derniers = [...derniersComptages(donnees, date).values()].sort((a, b) => b.le.localeCompare(a.le))
  const depenses = depensesPeriode(donnees, date, date)
  const farine = farineDuJour(donnees, date)
  const invendus = bilanInvendus(donnees, date, date, lignes)
  const boutique = t.montantBrut - t.montantLivre - t.montantRevente - t.montantSacs
  const repas = repasDuJour(donnees, date)
  // Argent attendu (espèces + Wave) : ventes boutique (espèces et Wave) + revente des invendus de la veille − repas du personnel
  // + sommes versées par le propriétaire dans la caisse (pas des ventes)
  const versement = versementDuJour(donnees, date)
  // + monnaie laissée dans la caisse le jour précédent (fond de caisse)
  const fond = fondVeille(donnees, date).montant
  // + livraisons payées à la livraison ce jour (argent mis dans la caisse)
  const livraisonsPayees = livraisonsEncaissees(donnees, date).montant
  // + sacs de pains invendus vendus ce jour (argent mis dans la caisse)
  const attendu = boutique + t.montantRevente + t.montantSacs - t.repas + (versement || 0) + fond + livraisonsPayees
  // Fin de journée : somme laissée dans la caisse et somme emportée (chaque caisse)
  const retraits = ACTIVITES.map((a) => retraitDuJour(donnees, date, a.id)).filter(Boolean)
  const laisse = retraits.length ? retraits.reduce((s, x) => s + x.laisse, 0) : null
  const emporte = retraits.length ? retraits.reduce((s, x) => s + x.emporte, 0) : null
  const emportePar = [...new Set(retraits.map((x) => x.emportePar).filter(Boolean))].join(', ') || null
  const compte = derniers.length ? derniers.reduce((s, c) => s + c.montant, 0) : null
  // Wave (les deux caisses) : s'ajoute aux espèces pour comparer aux ventes
  const wave = waveDuJour(donnees, date)
  const encaisse = compte === null ? null : compte + (wave || 0)
  const totalDep = totalDepenses(depenses)

  const alertes = []
  if (t.fabrique === 0) alertes.push('Aucune production saisie')
  const depassements = lignes.filter((l) => l.restant < 0)
  if (depassements.length) alertes.push(`Ventes supérieures au stock : ${depassements.map((l) => l.nom).join(', ')}`)
  if (invendus.nonRenseigne > 0) alertes.push(`${invendus.nonRenseigne} pain${invendus.nonRenseigne > 1 ? 's' : ''} restant${invendus.nonRenseigne > 1 ? 's' : ''} sans destination (invendus)`)
  if (invendus.renseigne > invendus.restant) alertes.push(`Invendus déclarés (${invendus.renseigne}) supérieurs au stock restant (${invendus.restant})`)
  // Farine : une saisie par activité (même stock) ; la pâtisserie seulement si elle a produit ce jour
  const patisserie = new Set(donnees.produits.filter((p) => activiteProduit(p) === 'patisserie').map((p) => p.id))
  const prodPatisserie = lignes.some((l) => patisserie.has(l.id) && l.fabrique > 0)
  if (farine.kg == null) alertes.push(prodPatisserie ? 'Farine utilisée (boulangerie) non saisie' : 'Farine utilisée non saisie')
  if (prodPatisserie && farine.kgPatisserie == null) alertes.push('Farine utilisée (pâtisserie) non saisie')
  const farineStock = stockFarineA(donnees.complet || donnees, date) ?? farine.restant ?? null
  if (farineStock === null) alertes.push('Stock de farine inconnu : entrez le poids en stock (Saisie journalière)')
  const sansComptage = avecPatisserie(donnees) ? ACTIVITES.filter((a) => !derniersComptages(donnees, date).has(a.id)).map((a) => a.libelle) : []
  if (compte === null) alertes.push('Aucun comptage de caisse')
  else if (sansComptage.length) alertes.push(`Caisse non comptée : ${sansComptage.join(', ')}`)
  if (wave === null) alertes.push('Paiements Wave non saisis (mettez 0 s’il n’y en a pas)')
  const oubliees = livraisonsManquantes(donnees, date, { jours: 1 })
  if (oubliees.length) alertes.push(`Livraison habituelle non saisie : ${oubliees.map((m) => m.client).join(', ')}`)
  if (aLivrer.length) alertes.push(`${aLivrer.length} livraison${aLivrer.length > 1 ? 's' : ''} encore « à livrer »`)
  const sansPrix = livrees.filter((l) => montantLivraison(l) === 0)
  if (sansPrix.length) alertes.push(`${sansPrix.length} livraison${sansPrix.length > 1 ? 's' : ''} à 0 FCFA (prix manquant)`)

  return {
    date,
    // « pain », ou « produit » quand la journée compte aussi la pâtisserie
    mot: motArticle(donnees, 'tout'),
    production: { fabrique: t.fabrique },
    boutique: { vendu: t.vendu, montant: boutique },
    livraisons: {
      nombre: livrees.length,
      pains: livrees.reduce((s, l) => s + quantiteLivraison(l), 0),
      montant: t.montantLivre,
      aLivrer: aLivrer.length,
      nonPayees: livrees.filter((l) => !estPayee(l)).reduce((s, l) => s + montantLivraison(l), 0),
    },
    revente: { pains: t.revendu, montant: t.montantRevente },
    sacs: { sacs: t.sacs, montant: t.montantSacs },
    repas: { petitDejeuner: repas.petitDejeuner ?? null, dejeuner: repas.dejeuner ?? null, total: t.repas },
    ventes: t.montant,
    invendus,
    farine: { kg: kgActivite(farine), boulangerie: farine.kg ?? null, patisserie: farine.kgPatisserie ?? null, restant: farineStock },
    // compte = espèces ; encaisse = espèces + Wave ; écart = encaissé − attendu
    caisse: { compte, wave, versement, fondVeille: fond, livraisonsPayees, laisse, emporte, emportePar, encaisse, le: derniers[0]?.le ?? null, attendu, ecart: encaisse === null ? null : encaisse - attendu },
    // Sommes payées (une dépense « à acheter » ne compte pas)
    depenses: { total: totalDep, nombre: depensesPayees(depenses).length, lignes: depensesPayees(depenses).map((d) => ({ article: d.article, montant: d.montant })) },
    resultat: t.montant - totalDep,
    // Boulangerie et Pâtisserie séparées (seulement s'il existe des produits de pâtisserie)
    activites: avecPatisserie(donnees) ? ACTIVITES.map((a) => chiffresActivite(donnees, date, a.id)) : null,
    // Dépenses communes aux deux activités (loyer, électricité…)
    depensesCommunes: totalDepenses(depenses.filter((d) => activiteDepense(d) === 'commune')),
    produits: lignes
      .filter((l) => l.fabrique || l.vendu || l.livre || l.revendu)
      .map((l) => ({ nom: l.nom, fabrique: l.fabrique, vendu: l.vendu, livre: l.livre, restant: l.restant, montant: l.montant })),
    alertes,
  }
}

// ---------- Verrouillage ----------
const egal = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)
const COLLECTIONS_DATEES = ['farine', 'comptages', 'invendus', 'ventes', 'depenses', 'repas', 'wave', 'versements', 'sacs']
// Livraisons d'un jour clôturé : seul le règlement (paye + historique) reste modifiable
const sansReglement = (l) => {
  if (!l) return l
  const reste = { ...l }
  delete reste.paye
  delete reste.historique
  return reste
}

// Facture d'un jour clôturé : on peut l'ajouter, puis la compléter (photo, achat relié),
// mais ni la corriger, ni lui retirer quelque chose, ni la supprimer.
function factureCompletee(a, b) {
  if (!a) return true
  if (!b) return false
  const fixe = (f) => JSON.stringify([f.reference, f.numero ?? null, f.fournisseur, f.date, f.montant])
  const photos = new Set((b.photos || []).map((p) => p.id))
  return fixe(a) === fixe(b) && (a.depenses || []).every((id) => (b.depenses || []).includes(id)) && (a.photos || []).every((p) => photos.has(p.id))
}

// Dates clôturées touchées par le passage de `avant` à `apres` (liste vide = autorisé)
export function joursVerrouillesModifies(avant, apres) {
  const fermes = new Set((avant.clotures || []).map((c) => c.date))
  if (!fermes.size) return []
  const touches = new Set()
  const sa = avant.saisies || {}
  const sb = apres.saisies || {}
  if (sa !== sb) for (const d of fermes) if (!egal(sa[d], sb[d])) touches.add(d)

  const comparer = (col, normaliser = (x) => x, permis = () => false) => {
    const a = avant[col] || []
    const b = apres[col] || []
    if (a === b) return
    const parId = (l) => new Map(l.map((x) => [x.id, x]))
    const ma = parId(a)
    const mb = parId(b)
    for (const id of new Set([...ma.keys(), ...mb.keys()])) {
      const xa = ma.get(id)
      const xb = mb.get(id)
      const dates = [xa?.date, xb?.date].filter((d) => fermes.has(d))
      if (dates.length && !egal(normaliser(xa), normaliser(xb)) && !permis(xa, xb)) dates.forEach((d) => touches.add(d))
    }
  }
  COLLECTIONS_DATEES.forEach((col) => comparer(col))
  comparer('livraisons', sansReglement)
  comparer('factures', undefined, factureCompletee)
  return [...touches].sort()
}

export const messageVerrouillage = (dates) =>
  `${dates.length > 1 ? 'Les journées' : 'La journée'} du ${dates.map(formatDateFr).join(', ')} ${dates.length > 1 ? 'sont clôturées' : 'est clôturée'} : modification refusée.\n\nPour corriger, rouvrez la journée dans « Saisie journalière ».`

// Clôturer / rouvrir
// Chaque clôture est inscrite au journal. Après une réouverture, le journal garde
// les chiffres modifiés (avant → après).
export function avecCloture(d, date, note) {
  const c = { id: date, date, le: new Date().toISOString(), recap: recapJournee(d, date), note: note?.trim() || undefined }
  if (!c.note) delete c.note
  const chiffres = chiffresRecap(c.recap)
  const reouverture = reouvertureEnCours(d, date)
  const details = { chiffres, ...(c.note ? { note: c.note } : {}), ...(reouverture ? { modifications: differences(reouverture.details?.avant, chiffres) } : {}) }
  const suite = { ...d, clotures: [...(d.clotures || []).filter((x) => x.date !== date), c].sort((a, b) => a.date.localeCompare(b.date)) }
  return avecJournal(suite, entreeJournal('cloture', date, details))
}
export const sansCloture = (d, date) => ({ ...d, clotures: (d.clotures || []).filter((x) => x.date !== date) })
// Réouverture : motif obligatoire, chiffres de la clôture gardés pour la comparaison
export function rouvrirJournee(d, date, motif) {
  const c = (d.clotures || []).find((x) => x.date === date)
  if (!c) return d
  return avecJournal(sansCloture(d, date), entreeJournal('reouverture', date, { motif: motif.trim(), avant: chiffresRecap(c.recap), clotureLe: c.le }))
}
