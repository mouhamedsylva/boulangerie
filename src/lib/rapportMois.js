// Rapport mensuel : chiffres du mois rassemblés une seule fois, puis présentés
// en document (aperçu à l'écran), en PDF et en message WhatsApp.
import { PREMIER_JOUR, PREMIER_MOIS, ajouterJours, ajouterMois, aujourdhui, bornesPeriode, formatMois } from './format'
import { calculerInventaire } from './inventaire'
import { depensesPeriode, repartitionParArticle, totalDepenses, totalPrevu } from './depenses'
import { farinePeriode } from './farine'
import { bilanInvendus } from './invendus'
import { totalEnCaisse } from './caisse'
import { estPayee, livraisonsPeriode, montantLivraison } from './livraisons'
import { repasPeriode } from './repas'
import { wavePeriode } from './wave'
import { versementsPeriode } from './versements'
import { retraitsPeriode } from './fondCaisse'
import { ACTIVITES, avecPatisserie, motArticle, vueActivite } from './activite'

export const referenceRapport = (mois) => `RAP-${mois.slice(0, 7).replace('-', '')}`
export const nomFichierRapport = (mois) => `rapport_${mois.slice(0, 7)}.pdf`

// Ventes, dépenses et résultat d'un mois (pour la comparaison avec le mois précédent)
function essentiel(donnees, debut, fin) {
  const ventes = calculerInventaire(donnees, debut, fin).total.montant
  const depenses = totalDepenses(depensesPeriode(donnees, debut, fin))
  return { ventes, depenses, resultat: ventes - depenses }
}

// mois : n'importe quelle date du mois (AAAA-MM-JJ)
export function donneesRapportMois(donnees, mois) {
  const { debut, fin } = bornesPeriode('mois', mois)
  const { lignes, total: t } = calculerInventaire(donnees, debut, fin)
  const listeDepenses = depensesPeriode(donnees, debut, fin)
  const depenses = totalDepenses(listeDepenses)
  const prevu = totalPrevu(listeDepenses)
  const repas = repasPeriode(donnees, debut, fin)
  const wave = wavePeriode(donnees, debut, fin)
  const versements = versementsPeriode(donnees, debut, fin)
  const caisse = totalEnCaisse(donnees, debut, fin)
  const retraits = retraitsPeriode(donnees, debut, fin)
  const farine = farinePeriode(donnees, debut, fin)
  const invendus = bilanInvendus(donnees, debut, fin, lignes)
  const joursSaisis = Object.keys(donnees.saisies || {}).filter((d) => d >= debut && d <= fin).sort()
  const clotures = (donnees.clotures || []).filter((c) => c.date >= debut && c.date <= fin).length

  // Jour par jour : du premier jour d'activité (ou du 1er) à la fin du mois (ou aujourd'hui)
  const premier = debut < PREMIER_JOUR ? PREMIER_JOUR : debut
  const dernier = fin > aujourdhui() ? aujourdhui() : fin
  const parJour = []
  for (let d = premier; d <= dernier; d = ajouterJours(d, 1)) {
    parJour.push({
      date: d,
      ventes: calculerInventaire(donnees, d, d).total.montant,
      depenses: totalDepenses(depensesPeriode(donnees, d, d)),
    })
  }
  const actifs = parJour.filter((j) => j.ventes > 0)
  const meilleur = actifs.reduce((m, j) => (!m || j.ventes > m.ventes ? j : m), null)

  // Livraisons du mois non encore payées (paiement en fin de mois)
  const livrees = livraisonsPeriode(donnees, debut, fin).filter((l) => l.statut === 'livree')
  const aEncaisser = livrees.filter((l) => !estPayee(l)).reduce((s, l) => s + montantLivraison(l), 0)

  // Comparaison avec le mois précédent (s'il existe dans l'application)
  const debutPrecedent = ajouterMois(debut, -1)
  const precedent = debut > PREMIER_MOIS ? { mois: debutPrecedent, ...essentiel(donnees, debutPrecedent, bornesPeriode('mois', debutPrecedent).fin) } : null

  const boutique = t.montantBrut - t.montantLivre - t.montantRevente - t.montantSacs
  const resultat = t.montant - depenses

  const r = {
    nomBoulangerie: donnees.parametres.nomBoulangerie,
    adresse: donnees.parametres.adresse,
    telephone: donnees.parametres.telephone,
    mois: debut,
    debut,
    fin,
    libelleMois: formatMois(debut),
    reference: referenceRapport(debut),
    jours: joursSaisis.length,
    clotures,
    moisEnCours: fin >= aujourdhui(),
    ventes: {
      boutique,
      livraisons: t.montantLivre,
      revente: t.montantRevente,
      sacs: t.montantSacs,
      wave: wave.total,
      repas: repas.total,
      total: t.montant,
      moyenne: actifs.length ? Math.round(t.montant / actifs.length) : 0,
    },
    mot: motArticle(donnees, 'tout'),
    pains: { fabrique: t.fabrique, vendu: t.vendu, livre: t.livre, revendu: t.revendu, sacs: t.sacs, restant: t.restant, ecoulement: t.fabrique ? Math.min(1, (t.vendu + t.livreBoutique) / t.fabrique) : 0 },
    parActivite: avecPatisserie(donnees)
      ? ACTIVITES.map((a) => ({ libelle: a.libelle, montant: calculerInventaire(vueActivite(donnees, a.id), debut, fin).total.montant }))
      : null,
    produits: lignes
      .filter((l) => l.fabrique || l.vendu || l.livre)
      .map((l) => ({ nom: l.nom, fabrique: l.fabrique, vendu: l.vendu, livre: l.livre, restant: l.restant, montant: l.montant }))
      .sort((a, b) => b.montant - a.montant),
    parJour,
    meilleur,
    depenses: {
      total: depenses,
      prevu,
      resteAAcheter: prevu - depenses,
      nombre: listeDepenses.length,
      postes: repartitionParArticle(listeDepenses),
    },
    caisse: {
      especes: caisse.jours ? caisse.montant : null,
      joursComptes: caisse.jours,
      wave: wave.total,
      versements: versements.total,
      encaisse: (caisse.jours ? caisse.montant : 0) + wave.total,
      // Fermetures de caisse : laissé dans la caisse / emporté
      fermetures: retraits.liste.length,
      laisse: retraits.laisse,
      emporte: retraits.emporte,
    },
    farine: { kg: farine.jours ? farine.kg : null, boulangerie: farine.boulangerie, patisserie: farine.patisserie, jours: farine.jours, restant: farine.restant ?? null },
    invendus,
    livraisons: { nombre: livrees.length, aEncaisser },
    resultat,
    // Part des dépenses couverte par les ventes (ventes ÷ dépenses)
    couverture: depenses ? t.montant / depenses : null,
    precedent,
  }
  r.observations = observationsRapport(r)
  return r
}

const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

// Points d'attention du mois, en phrases courtes
function observationsRapport(r) {
  const o = []
  if (r.ventes.total === 0 && r.depenses.total === 0) return ['Aucune activité enregistrée ce mois-ci.']
  o.push(
    r.resultat >= 0
      ? `Mois bénéficiaire : les ventes couvrent les dépenses avec ${fmt(r.resultat)} FCFA d’excédent.`
      : `Mois déficitaire : les dépenses dépassent les ventes de ${fmt(-r.resultat)} FCFA${r.jours <= 7 ? ' (mois de démarrage, achats d’installation compris)' : ''}.`,
  )
  if (r.depenses.postes.length && r.depenses.total) {
    const p = r.depenses.postes[0]
    o.push(`Premier poste de dépense : ${p.article} (${Math.round((p.montant / r.depenses.total) * 100)} % des dépenses).`)
  }
  if (r.moisEnCours) o.push('Mois en cours : chiffres arrêtés à la date du rapport.')
  if (r.jours && r.clotures < r.jours) {
    o.push(r.clotures === 0
      ? `Aucune des ${r.jours} journées n’est clôturée : clôturez chaque journée pour figer ses chiffres.`
      : `${r.clotures} journée${r.clotures > 1 ? 's' : ''} clôturée${r.clotures > 1 ? 's' : ''} sur ${r.jours} : clôturez les autres pour figer leurs chiffres.`)
  }
  if (r.depenses.resteAAcheter > 0) o.push(`Achats prévus non réglés : ${fmt(r.depenses.resteAAcheter)} FCFA.`)
  if (r.livraisons.aEncaisser > 0) o.push(`Livraisons à encaisser auprès des clients : ${fmt(r.livraisons.aEncaisser)} FCFA.`)
  if (r.invendus.nonRenseigne > 0) o.push(`${r.invendus.nonRenseigne} ${r.mot || 'pain'}${r.invendus.nonRenseigne > 1 ? 's' : ''} invendu${r.invendus.nonRenseigne > 1 ? 's' : ''} sans destination renseignée.`)
  if (r.invendus.valeurPerdue > 0) o.push(`Pertes (${r.mot || 'pain'}s jetés ou donnés) : ${fmt(r.invendus.valeurPerdue)} FCFA.`)
  return o
}

// Évolution par rapport au mois précédent : « +12 % » (null si pas de comparaison possible)
export function evolution(actuel, precedent) {
  if (!precedent) return null
  return Math.round(((actuel - precedent) / Math.abs(precedent)) * 100)
}
