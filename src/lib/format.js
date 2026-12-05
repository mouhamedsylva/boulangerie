// Montants en FCFA : entiers, séparateur de milliers = espace (ex. 78 850 FCFA)
export function formatNombre(n) {
  return Math.round(Number(n) || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export function formatFCFA(n) {
  return `${formatNombre(n)} FCFA`
}

// Dates au format local AAAA-MM-JJ (sans passer par l'UTC)
export function toISODate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const j = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${j}`
}

export function parseISODate(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function aujourdhui() {
  return toISODate(new Date())
}

export function formatDateFr(s) {
  return parseISODate(s).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

// Bornes d'une période autour d'une date de référence
export function bornesPeriode(type, refISO, debutPerso, finPerso) {
  const ref = parseISODate(refISO)
  if (type === 'jour') return { debut: refISO, fin: refISO }
  if (type === 'semaine') {
    const decalage = (ref.getDay() + 6) % 7 // lundi = 0
    const lundi = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - decalage)
    const dimanche = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + 6)
    return { debut: toISODate(lundi), fin: toISODate(dimanche) }
  }
  if (type === 'mois') {
    const premier = new Date(ref.getFullYear(), ref.getMonth(), 1)
    const dernier = new Date(ref.getFullYear(), ref.getMonth() + 1, 0)
    return { debut: toISODate(premier), fin: toISODate(dernier) }
  }
  // personnalisé
  const debut = debutPerso <= finPerso ? debutPerso : finPerso
  const fin = debutPerso <= finPerso ? finPerso : debutPerso
  return { debut, fin }
}

export function libellePeriode(debut, fin) {
  if (debut === fin) return `le ${formatDateFr(debut)}`
  return `du ${formatDateFr(debut)} au ${formatDateFr(fin)}`
}

// Premier jour d'activité de la boulangerie : on ne remonte pas avant
export const PREMIER_JOUR = '2026-12-02'
// Premier mois d'activité (AAAA-MM-01) : on ne recule pas avant
export const PREMIER_MOIS = PREMIER_JOUR.slice(0, 8) + '01'

// Date ramenée entre le premier jour et aujourd'hui
export function bornerJour(iso) {
  const auj = aujourdhui()
  return iso < PREMIER_JOUR ? PREMIER_JOUR : iso > auj ? auj : iso
}

export function ajouterJours(iso, n) {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

export function formatDateLongue(iso) {
  const s = parseISODate(iso).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function formatJourCourt(iso) {
  return parseISODate(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })
}

export function formatMois(iso) {
  const s = parseISODate(iso).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function formatPourcent(x) {
  return `${Math.round((x || 0) * 100)} %`
}

// Ajoute n mois (le 31 janvier + 1 mois donne le 28/29 février)
export function ajouterMois(iso, n) {
  const d = parseISODate(iso)
  const jour = d.getDate()
  const cible = new Date(d.getFullYear(), d.getMonth() + n, 1)
  const dernier = new Date(cible.getFullYear(), cible.getMonth() + 1, 0).getDate()
  cible.setDate(Math.min(jour, dernier))
  return toISODate(cible)
}

// Nombre de jours entre deux dates AAAA-MM-JJ (b − a)
export function ecartJours(a, b) {
  return Math.round((parseISODate(b) - parseISODate(a)) / 86400000)
}
