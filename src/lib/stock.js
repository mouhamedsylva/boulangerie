// Stock des matières premières.
//
// donnees.mouvements = [{ id, date, matiereId, type, quantite, prix?, note?, depenseId?, le }]
//   achat      : entrée en stock (prix = prix d'une unité payé)
//   inventaire : quantité COMPTÉE en fin de journée (point de départ du stock)
//   perte      : sortie hors production (casse, périmé, vol…)
// La matière « liée à la farine » est UN SEUL stock pour la boulangerie et la pâtisserie :
//   on achète des sacs (entrée en kg), puis chaque jour on retire les kilos utilisés par la
//   boulangerie ET par la pâtisserie (Saisie journalière). Le stock de départ est le poids total
//   entré une fois (inventaire) ; les anciennes « farines restantes » notées à la main valent inventaire. Les autres matières (levure, sel…) : achats − pertes, recalés par inventaire.
//
// Stock estimé à une date = dernier inventaire + achats − pertes − consommation depuis.
// Sans inventaire : on part de 0 au premier mouvement (faites un inventaire de départ).
import { ajouterJours, aujourdhui } from './format'

// Poids d'un sac de farine (kg)
export const KG_PAR_SAC = 50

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

// Outil de calcul réutilisable (une seule passe sur les données)
export function calculateurStock(donnees) {
  const farineJour = new Map((donnees.farine || []).map((f) => [f.date, f]))
  const matiereFarine = (donnees.matieres || []).find((m) => m.lieeFarine && depuisKg(1, m.unite) !== null)
  // « Farine restante » notée le soir = inventaire de la farine (mouvement calculé, non modifiable ici)
  const inventairesFarine = matiereFarine
    ? (donnees.farine || []).filter((f) => f.restant != null).map((f) => ({
        id: `farine-${f.date}`, date: f.date, matiereId: matiereFarine.id, type: 'inventaire',
        quantite: depuisKg(n(f.restant), matiereFarine.unite), le: `${f.date}T23:59:59.999Z`, auto: true, note: 'Farine restante (Saisie journalière)',
      }))
    : []
  const mouvements = [...(donnees.mouvements || []), ...inventairesFarine].sort((a, b) => a.date.localeCompare(b.date) || (a.le || '').localeCompare(b.le || ''))

  // Consommation d'une matière un jour : pour la farine, kilos notés par la boulangerie + par la pâtisserie.
  // Les autres matières n'ont pas de consommation calculée (l'inventaire recale le stock).
  function consommation(matiere, date) {
    const f = farineJour.get(date)
    if (matiere.lieeFarine && f && depuisKg(1, matiere.unite) !== null) {
      const boulangerie = depuisKg(n(f.kg), matiere.unite)
      const patisserie = depuisKg(n(f.kgPatisserie), matiere.unite)
      return { quantite: boulangerie + patisserie, boulangerie, patisserie }
    }
    return { quantite: 0 }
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

// La matière « farine » (stock commun), si elle existe
export const matiereFarine = (donnees) => (donnees.matieres || []).find((m) => m.lieeFarine && depuisKg(1, m.unite) !== null) || null

// Farine en stock (kg) en fin de journée `date` ; null = stock inconnu (poids jamais entré)
export function stockFarineA(donnees, date, calc = null) {
  const m = matiereFarine(donnees)
  if (!m) return null
  const s = (calc || calculateurStock(donnees)).stockA(m, date).stock
  return s === null ? null : Math.round((s / depuisKg(1, m.unite)) * 100) / 100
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
