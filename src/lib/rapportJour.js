// Rapport journalier : chiffres de la journée rassemblés une seule fois, puis présentés
// en document (aperçu à l'écran), en PDF et en message WhatsApp.
// Journée clôturée : on part du récapitulatif figé à la clôture.
import { PREMIER_JOUR, ajouterJours, formatDateLongue, formatFCFA, formatNombre } from './format'
import { formatKg, texteFarineUtilisee } from './farine'
import { resumeDestinations } from './invendus'
import { evolution } from './rapportMois'
import { calculerInventaire } from './inventaire'
import { clotureDu, recapJournee } from './cloture'
import { depuisBoutique, estPayee, livraisonsPeriode, montantLivraison, quantiteLivraison } from './livraisons'

export const referenceRapportJour = (date) => `RJ-${date.replaceAll('-', '')}`
export const nomFichierRapportJour = (date) => `rapport_jour_${date}.pdf`

export function donneesRapportJour(donnees, date) {
  const cloture = clotureDu(donnees, date)
  // Récapitulatif figé (journée clôturée) complété par le calcul actuel si un champ manque
  const r = cloture?.recap ? { ...recapJournee(donnees, date), ...cloture.recap } : recapJournee(donnees, date)
  const veille = ajouterJours(date, -1)
  const ventesVeille = veille >= PREMIER_JOUR ? (clotureDu(donnees, veille)?.recap?.ventes ?? calculerInventaire(donnees, veille, veille).total.montant) : null

  const livraisons = livraisonsPeriode(donnees, date, date)
    .filter((l) => l.statut === 'livree')
    .map((l) => ({ id: l.id, numero: l.numero, client: l.client, pains: quantiteLivraison(l), montant: montantLivraison(l), paye: estPayee(l), boutique: depuisBoutique(l) }))
    .sort((a, b) => b.montant - a.montant)

  const fabrique = r.production.fabrique
  const vendu = r.boutique.vendu
  return {
    ...r,
    nomBoulangerie: donnees.parametres.nomBoulangerie,
    adresse: donnees.parametres.adresse,
    telephone: donnees.parametres.telephone,
    libelleDate: formatDateLongue(date),
    reference: referenceRapportJour(date),
    cloture: cloture ? { le: cloture.le, note: cloture.note || null } : null,
    veille: ventesVeille == null ? null : { date: veille, ventes: ventesVeille },
    // vendus + livrés depuis la boutique, sur les pains mis en boutique
    ecoulement: fabrique ? Math.min(1, (vendu + calculerInventaire(donnees, date, date).total.livreBoutique) / fabrique) : 0,
    listeLivraisons: livraisons,
    produits: [...(r.produits || [])].sort((a, b) => b.montant - a.montant),
    depensesLignes: [...(r.depenses.lignes || [])].sort((a, b) => b.montant - a.montant),
    couverture: r.depenses.total ? r.ventes / r.depenses.total : null,
    observations: observationsJour(r, cloture),
  }
}

const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

// Points d'attention de la journée : alertes du récapitulatif + lecture du résultat
function observationsJour(r, cloture) {
  const o = []
  if (r.ventes === 0 && r.depenses.total === 0 && r.production.fabrique === 0) return ['Aucune activité enregistrée ce jour-là.']
  if (r.depenses.total > 0) {
    o.push(r.resultat >= 0
      ? `Journée bénéficiaire : les ventes couvrent les dépenses du jour avec ${fmt(r.resultat)} FCFA d’excédent.`
      : `Les dépenses du jour dépassent les ventes de ${fmt(-r.resultat)} FCFA.`)
  }
  if (r.caisse.ecart != null && r.caisse.ecart !== 0) {
    o.push(r.caisse.ecart < 0 ? `Il manque ${fmt(-r.caisse.ecart)} FCFA en caisse par rapport à l’attendu.` : `Excédent de caisse de ${fmt(r.caisse.ecart)} FCFA par rapport à l’attendu.`)
  } else if (r.caisse.ecart === 0) {
    o.push('Caisse juste : l’argent encaissé correspond exactement à l’attendu.')
  }
  if (r.livraisons.nonPayees > 0) o.push(`Livraisons à encaisser (fin de mois) : ${fmt(r.livraisons.nonPayees)} FCFA.`)
  if (!cloture) o.push('Journée non clôturée : chiffres provisoires.')
  o.push(...r.alertes.map((a) => `${a}.`))
  return o
}

const pluriel = (n, mot) => `${formatNombre(n)} ${mot}${n > 1 ? 's' : ''}`

// Lignes « Composition des ventes » (partagées avec le PDF)
export function compositionJour(r) {
  return [
    ['Ventes boutique', `${pluriel(r.boutique.vendu, r.mot || 'pain')}${r.caisse.wave > 0 ? ' · en espèces' : ''}`, r.boutique.montant - (r.caisse.wave > 0 ? r.caisse.wave : 0)],
    ...(r.livraisons.nombre || r.livraisons.montant ? [['Livraisons aux clients', `${r.livraisons.nombre} livraison${r.livraisons.nombre > 1 ? 's' : ''} · ${pluriel(r.livraisons.pains, r.mot || 'pain')}`, r.livraisons.montant]] : []),
    ...(r.revente.montant ? [['Revente des invendus d’hier', pluriel(r.revente.pains, r.mot || 'pain'), r.revente.montant]] : []),
    ...(r.sacs?.montant ? [['Sacs de pains invendus', pluriel(r.sacs.sacs, 'sac'), r.sacs.montant]] : []),
    ...(r.caisse.wave > 0 ? [['Payé par Wave', `${r.mot || 'pain'}s vendus payés par Wave`, r.caisse.wave]] : []),
    ...(r.repas?.total ? [['Repas du personnel', [r.repas.petitDejeuner ? `petit-déj. ${formatNombre(r.repas.petitDejeuner)}` : '', r.repas.dejeuner ? `déjeuner ${formatNombre(r.repas.dejeuner)}` : ''].filter(Boolean).join(' · ') || 'retiré des ventes', -r.repas.total]] : []),
  ]
}

// Lignes « Caisse et production » : [libellé, valeur, style]
export function caisseJour(r, moins = '−') {
  const signe = (n) => (n > 0 ? '+ ' : n < 0 ? `${moins} ` : '') + formatFCFA(Math.abs(n))
  const c = r.caisse
  const ecart = c.ecart == null ? null : c.ecart
  return [
    ['Espèces comptées', c.compte == null ? 'Non comptées' : formatFCFA(c.compte)],
    ...(c.wave != null ? [['Reçu par Wave', formatFCFA(c.wave)]] : [['Reçu par Wave', 'Non saisi']]),
    ...(c.versement > 0 ? [['Versé par le propriétaire', formatFCFA(c.versement)]] : []),
    ...(c.fondVeille > 0 ? [['Fond laissé la veille', formatFCFA(c.fondVeille)]] : []),
    ...(c.livraisonsPayees > 0 ? [['Livraisons payées ce jour', formatFCFA(c.livraisonsPayees)]] : []),
    ['Total encaissé', c.encaisse == null ? '—' : formatFCFA(c.encaisse), 'fort'],
    ['Attendu', formatFCFA(c.attendu)],
    ['Écart de caisse', ecart == null ? '—' : signe(ecart), ecart == null ? null : ecart < 0 ? 'danger' : 'succes'],
    ...(c.laisse != null ? [['Laissé dans la caisse', formatFCFA(c.laisse)], [`Emporté${c.emportePar ? ` par ${c.emportePar}` : ''}`, formatFCFA(c.emporte), 'fort']] : []),
    ['Farine utilisée', `${texteFarineUtilisee(r.farine)}${r.farine.restant != null ? ` · reste ${formatKg(r.farine.restant)} kg` : ''}`],
    ['Invendus', `${pluriel(r.invendus.restant, r.mot || 'pain')}${resumeDestinations(r.invendus) ? ` · ${resumeDestinations(r.invendus)}` : ''}`],
    ...(r.invendus.valeurPerdue > 0 ? [['Pertes (jetés + donnés)', formatFCFA(r.invendus.valeurPerdue), 'danger']] : []),
  ]
}

export function kpisJour(r, moins = '−') {
  const evo = r.veille ? evolution(r.ventes, r.veille.ventes) : null
  const c = r.caisse
  return [
    ['Ventes du jour', formatNombre(r.ventes), 'FCFA', evo != null ? `${evo > 0 ? '+' : ''}${evo} % vs la veille` : 'Chiffre d’affaires du jour'],
    ['Encaissé', c.encaisse == null ? '—' : formatNombre(c.encaisse), c.encaisse == null ? '' : 'FCFA', c.encaisse == null ? 'Caisse non comptée' : c.ecart === 0 ? 'Caisse juste' : `Écart ${c.ecart > 0 ? '+' : '-'}${formatNombre(Math.abs(c.ecart))} FCFA`, c.ecart < 0 ? 'danger' : null],
    ['Dépenses payées', formatNombre(r.depenses.total), 'FCFA', r.depenses.nombre ? `${r.depenses.nombre} achat${r.depenses.nombre > 1 ? 's' : ''}` : 'Aucun achat'],
    ['Résultat du jour', (r.resultat > 0 ? '+' : r.resultat < 0 ? '-' : '') + formatNombre(Math.abs(r.resultat)), 'FCFA', `Ventes ${moins} dépenses`, r.resultat < 0 ? 'danger' : 'succes'],
  ]
}
