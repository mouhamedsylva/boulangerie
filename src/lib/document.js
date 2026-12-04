import { formatNombre, formatPourcent, parseISODate } from './format'
import { estPayee } from './livraisons'
import { detailRestant, formatKg, libelleSacs } from './farine'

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
  'Stock restant = boutique - vendu (table de vente) ; les livraisons, commandées la veille, sont comptées à part. Montants calculés au prix en vigueur au moment de chaque vente ou livraison.'

// Sections complémentaires de l'inventaire (affichées seulement si non vides)
// livraisons : livraisons effectuées (statut « livrée ») de la période
export function sectionsComplementaires(abonnements = [], depenses = [], livraisons = []) {
  const totalAbonnements = abonnements.reduce((t, a) => t + a.montant, 0)
  const totalDepenses = depenses.reduce((t, d) => t + d.montant, 0)
  const montant = (l) => l.lignes.reduce((t, x) => t + x.quantite * x.prix, 0)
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
export function indicateurs(total, caisse, unJour, farine, fin) {
  const liste = [
    ['Pains en boutique', formatNombre(total.fabrique), 'Mis en vente'],
    ['Pains vendus', formatNombre(total.vendu), total.livre > 0 ? `+ ${formatNombre(total.livre)} livrés` : `Sur ${formatNombre(total.fabrique)} en boutique`],
    ['Stock restant', formatNombre(total.restant), 'Pains invendus', total.restant < 0],
    ['Écoulement', formatPourcent(taux(total.vendu, total.fabrique)), 'Part vendue'],
  ]
  if (farine) {
    liste.push([
      'Farine utilisée',
      farine.jours ? formatKg(farine.kg) : '-',
      !farine.jours ? 'Non saisie' : unJour ? libelleSacs(farine.kg) : `Sur ${farine.jours} jour${farine.jours > 1 ? 's' : ''}`,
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
  if (caisse) {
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
