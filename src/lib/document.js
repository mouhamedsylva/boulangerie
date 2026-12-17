import { calculLivraisons, calculMontant, calculRestant } from './livraisons'
import { bornesPeriode, formatMois, formatNombre, formatPourcent, parseISODate } from './format'
import { depensesPayees, depensesPeriode } from './depenses'
import { estPayee, montantLivraison } from './livraisons'
import { detailRestant, formatKg, libelleSacs } from './farine'
import { Mots } from './activite'

// Éléments communs au PDF et à son aperçu à l'écran

export function initiales(nom) {
  const mots = nom.split(/[\s&\-']+/).filter(Boolean)
  return mots.slice(0, 2).map((m) => m[0].toUpperCase()).join('') || 'B'
}

export function reference(debut, fin) {
  const c = (d) => d.replaceAll('-', '')
  return debut === fin ? `INV-${c(debut)}` : `INV-${c(debut)}-${c(fin)}`
}

export function nbJours(debut, fin) {
  return Math.round((parseISODate(fin) - parseISODate(debut)) / 86400000) + 1
}

export function capitaliser(s) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function taux(part, totalValeur) {
  return totalValeur ? part / totalValeur : 0
}

export function coordonnees({ adresse, telephone }) {
  return [adresse?.trim(), telephone?.trim() && `Tél. ${telephone.trim()}`].filter(Boolean)
}

export function observations(lignes) {
  const depassements = lignes.filter((l) => l.restant < 0)
  if (depassements.length === 0) return 'Aucune anomalie de stock sur la période.'
  return `Ventes supérieures au stock disponible : ${depassements
    .map((l) => `${l.nom} (${l.restant})`)
    .join(', ')}. Vérifier les quantités saisies.`
}

export const RAPPEL_CALCUL =
  'Stock restant = boutique - vendu - livraisons prises dans le stock de la boutique ; les livraisons « produits à part » ne touchent pas ce stock ; les pains retournés par les clients y reviennent (invendus) et sont déduits des livraisons. Le montant d’un produit = ventes de la boutique ; les livraisons sont ajoutées sous le total. Montants calculés au prix en vigueur au moment de chaque vente ou livraison.'

// Détail du calcul des lignes ayant des livraisons (restant et montant)
export function calculsLivraisons(lignes) {
  return lignes
    .filter((l) => l.livre > 0 || l.retour > 0)
    .map((l) => ({
      id: l.id,
      nom: l.nom,
      restant: calculRestant({ fabrique: l.fabrique, vendu: l.vendu, sorties: l.sortiesLivraisons, retour: l.retour, restant: l.restant }),
      montant: calculMontant({ vendu: l.vendu, prix: l.prix, montant: l.montant, montantLivre: l.montantLivre, montantRevente: l.montantRevente }),
      livraisons: calculLivraisons({ montantLivre: l.montantLivre, details: l.detailsLivraisons }),
    }))
}

// Dépenses du (des) mois couvert(s) par la période : toujours listées dans l'inventaire.
// Sommes payées seulement. memeQuePeriode : la période est exactement ce(s) mois.
export function depensesDuMois(donnees, debut, fin) {
  const de = bornesPeriode('mois', debut).debut
  const a = bornesPeriode('mois', fin).fin
  const liste = depensesPayees(depensesPeriode(donnees, de, a)).sort((x, y) => y.date.localeCompare(x.date))
  const unMois = de.slice(0, 7) === a.slice(0, 7)
  return {
    debut: de,
    fin: a,
    liste,
    total: liste.reduce((t, d) => t + d.montant, 0),
    titre: unMois ? `Dépenses du mois · ${formatMois(de)}` : `Dépenses de ${formatMois(de)} à ${formatMois(a)}`,
    memeQuePeriode: de === debut && a === fin,
  }
}

// Sections complémentaires de l'inventaire (affichées seulement si non vides)
// livraisons : livraisons effectuées (statut « livrée ») de la période
export function sectionsComplementaires(abonnements = [], depenses = [], livraisons = []) {
  const totalAbonnements = abonnements.reduce((t, a) => t + a.montant, 0)
  const totalDepenses = depenses.reduce((t, d) => t + d.montant, 0)
  const montant = montantLivraison
  return {
    abonnements,
    depenses,
    livraisons,
    totalAbonnements,
    totalDepenses,
    totalLivraisons: livraisons.reduce((t, l) => t + montant(l), 0),
    resteAEncaisser: livraisons.filter((l) => !estPayee(l)).reduce((t, l) => t + montant(l), 0),
    avecAbonnements: abonnements.length > 0,
    avecDepenses: depenses.length > 0,
    avecLivraisons: livraisons.length > 0,
  }
}

const heureCourte = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// Indicateurs du haut du document : [libellé, valeur, sous-texte, alerte, ton, unité]
// caisse : résultat de totalEnCaisse (lib/caisse.js), facultatif
export function indicateurs(total, caisse, unJour, farine, fin, mot = 'pain') {
  const Mot = Mots(mot)
  const liste = [
    [`${Mot} en boutique`, formatNombre(total.fabrique), 'Mis en vente'],
    [`${Mot} vendus`, formatNombre(total.vendu), total.livre > 0 ? `+ ${formatNombre(total.livre)} livrés` : `Sur ${formatNombre(total.fabrique)} en boutique`],
    ['Stock restant', formatNombre(total.restant), `${Mot} invendus`, total.restant < 0],
    ['Écoulement', formatPourcent(Math.min(1, taux(total.vendu + (total.livreBoutique || 0), total.fabrique))), 'Vendus + livrés (boutique)'],
  ]
  if (farine) {
    liste.push([
      'Farine utilisée',
      farine.jours ? formatKg(farine.kg) : '-',
      !farine.jours ? 'Non saisie' : farine.patisserie > 0 ? `Boul. ${formatKg(farine.boulangerie)} · pât. ${formatKg(farine.patisserie)}` : unJour ? libelleSacs(farine.kg) : `Sur ${farine.jours} jour${farine.jours > 1 ? 's' : ''}`,
      false,
      undefined,
      farine.jours ? 'kg' : '',
    ])
    liste.push([
      'Farine restante',
      farine.restant != null ? formatKg(farine.restant) : '-',
      detailRestant(farine, fin),
      false,
      undefined,
      farine.restant != null ? 'kg' : '',
    ])
  }
  if (caisse?.waveJours) {
    // Espèces comptées + paiements Wave
    liste.push([
      'Total encaissé par Wave',
      formatNombre(caisse.wave),
      caisse.jours ? `+ espèces ${formatNombre(caisse.montant)} · total ${formatNombre(caisse.montant + caisse.wave)}` : 'Espèces non comptées',
      false,
      'bleu',
      'FCFA',
    ])
  } else if (caisse) {
    liste.push([
      'Total en caisse',
      caisse.jours ? formatNombre(caisse.montant) : '-',
      !caisse.jours
        ? 'Aucun comptage'
        : unJour
          ? `Compté à ${heureCourte(caisse.dernier.le)}`
          : `${caisse.jours} jour${caisse.jours > 1 ? 's' : ''} compté${caisse.jours > 1 ? 's' : ''}`,
      false,
      'bleu',
      caisse.jours ? 'FCFA' : '',
    ])
  }
  return liste
}
