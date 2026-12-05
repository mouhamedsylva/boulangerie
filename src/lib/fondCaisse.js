// Fermeture de la caisse : après le comptage, on laisse une petite somme dans la caisse
// (monnaie, pièces) et on emporte le reste.
// Noté sur le comptage : { laisse, emportePar } ; emporté = montant compté − laissé.
// La somme laissée reste dans la caisse : elle est ajoutée à l'argent attendu du jour
// d'activité suivant (« fond laissé la veille »), pour que l'écart de caisse reste juste.
import { ACTIVITES, activiteComptage } from './activite'

const aRetrait = (c) => c.laisse != null

// Dernier comptage d'un jour et d'une activité
export function dernierComptage(donnees, date, activite) {
  return (donnees.comptages || [])
    .filter((c) => c.date === date && activiteComptage(c) === activite)
    .reduce((m, c) => (!m || c.le > m.le ? c : m), null)
}

// Retrait d'un jour pour une activité : dernier comptage où la somme laissée est notée
export function retraitDuJour(donnees, date, activite) {
  const c = (donnees.comptages || [])
    .filter((x) => x.date === date && activiteComptage(x) === activite && aRetrait(x))
    .reduce((m, x) => (!m || x.le > m.le ? x : m), null)
  if (!c) return null
  return { id: c.id, date, activite, le: c.le, compte: c.montant, laisse: c.laisse, emporte: Math.max(0, c.montant - c.laisse), emportePar: c.emportePar || '' }
}

// Fond laissé lors du dernier jour compté avant `date` (0 si rien n'a été noté ce jour-là)
function fondActivite(donnees, date, activite) {
  let veille = null
  for (const c of donnees.comptages || []) {
    if (c.date < date && activiteComptage(c) === activite && (!veille || c.date > veille)) veille = c.date
  }
  if (!veille) return null
  const r = retraitDuJour(donnees, veille, activite)
  return r && r.laisse > 0 ? { date: veille, montant: r.laisse } : null
}

// Fond laissé la veille, pour les activités présentes dans `donnees` (vue filtrée ou complète)
// activite : limiter à une activité ; renvoie { montant, details: [{ activite, date, montant }] }
export function fondVeille(donnees, date, activite = null) {
  const details = ACTIVITES.filter((a) => !activite || a.id === activite)
    .map((a) => ({ activite: a.id, ...fondActivite(donnees, date, a.id) }))
    .filter((x) => x.montant > 0)
  return { montant: details.reduce((t, x) => t + x.montant, 0), details }
}

// Retraits de la période (traçabilité), du plus ancien au plus récent
export function retraitsPeriode(donnees, debut, fin) {
  const cles = new Set()
  for (const c of donnees.comptages || []) {
    if (c.date >= debut && c.date <= fin && aRetrait(c)) cles.add(`${c.date}|${activiteComptage(c)}`)
  }
  const liste = [...cles]
    .map((k) => retraitDuJour(donnees, ...k.split('|')))
    .sort((a, b) => a.date.localeCompare(b.date) || a.activite.localeCompare(b.activite))
  return {
    liste,
    compte: liste.reduce((t, r) => t + r.compte, 0),
    laisse: liste.reduce((t, r) => t + r.laisse, 0),
    emporte: liste.reduce((t, r) => t + r.emporte, 0),
  }
}

// Note la somme laissée (laisse : nombre, ou null pour effacer) et/ou qui emporte le reste.
// Un nom saisi seul vaut « tout emporté » (laissé 0) tant que la somme laissée n'est pas notée.
export function avecRetrait(d, comptageId, champs) {
  return {
    ...d,
    comptages: (d.comptages || []).map((c) => {
      if (c.id !== comptageId) return c
      const n = { ...c }
      if ('emportePar' in champs) n.emportePar = champs.emportePar
      if ('laisse' in champs) {
        if (champs.laisse === null) delete n.laisse
        else n.laisse = Math.min(Math.max(0, Math.round(champs.laisse)), c.montant)
      } else if (n.laisse == null && n.emportePar) {
        n.laisse = 0
      }
      if (!n.emportePar) delete n.emportePar
      if (n.laisse == null) delete n.emportePar
      return n
    }),
  }
}

// Noms déjà utilisés pour « Emporté par » (suggestions)
export const emporteursConnus = (donnees) =>
  [...new Set((donnees.comptages || []).map((c) => c.emportePar).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'))
