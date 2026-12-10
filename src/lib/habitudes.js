// Livraisons habituelles manquantes : un client livré régulièrement (école, boutique…)
// n'a aucun bon pour un jour où il est d'habitude livré. Évite les oublis de saisie.
//
// Un client est « habituel » un jour J s'il a été livré au moins 4 jours sur les 28 jours avant J, et :
//  - ce jour de la semaine : livré au moins une fois sur deux les mêmes jours des 4 semaines
//    précédentes (depuis sa première livraison) ;
//  - client récent (aucun même jour de semaine connu) : livré au moins 3 des 4 jours précédents.
// « Pas de livraison ce jour » est inscrit au journal (action 'livraison-absente') et fait taire l'alerte.
import { ajouterJours, aujourdhui } from './format'
import { quantiteLivraison, resumeLignes } from './livraisons'

export const JOURS_CONTROLES = 14

export const cleClientHabituel = (nom) =>
  (nom || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, ' ')

// Clients et jours de livraison (bons non annulés)
function historiqueClients(donnees) {
  const clients = new Map()
  for (const l of donnees.livraisons || []) {
    if (l.statut === 'annulee' || !l.client) continue
    const cle = cleClientHabituel(l.client)
    const c = clients.get(cle) || { cle, client: l.client.trim(), dates: new Set(), bons: [] }
    c.dates.add(l.date)
    c.bons.push(l)
    clients.set(cle, c)
  }
  for (const c of clients.values()) {
    c.bons.sort((a, b) => a.date.localeCompare(b.date) || (a.numero || '').localeCompare(b.numero || ''))
    c.premiere = c.bons[0].date
  }
  return clients
}

// Absences déclarées : « date|client »
function absencesDeclarees(donnees) {
  return new Set((donnees.journal || []).filter((e) => e.action === 'livraison-absente').map((e) => `${e.date}|${e.details?.cle}`))
}

function estAttendu(c, jour) {
  const avant = (k) => ajouterJours(jour, -k)
  let recents = 0
  for (let k = 1; k <= 28; k++) if (c.dates.has(avant(k))) recents++
  if (recents < 4) return false
  const memesJours = [7, 14, 21, 28].map(avant).filter((d) => d >= c.premiere)
  if (memesJours.length) {
    const livres = memesJours.filter((d) => c.dates.has(d)).length
    return livres > 0 && livres * 2 >= memesJours.length
  }
  return [1, 2, 3, 4].filter((k) => c.dates.has(avant(k))).length >= 3
}

// Livraisons manquantes des JOURS_CONTROLES derniers jours jusqu'à `jusqua` (inclus), les plus récentes d'abord.
// Chaque élément : { date, cle, client, modele (dernier bon avant ce jour), quantite, resume, aujourdhui }
export function livraisonsManquantes(donnees, jusqua = aujourdhui(), { jours = JOURS_CONTROLES } = {}) {
  const clients = historiqueClients(donnees)
  const absences = absencesDeclarees(donnees)
  const resultat = []
  for (const c of clients.values()) {
    for (let k = 0; k < jours; k++) {
      const date = ajouterJours(jusqua, -k)
      if (date <= c.premiere || c.dates.has(date) || absences.has(`${date}|${c.cle}`)) continue
      if (!estAttendu(c, date)) continue
      const modele = [...c.bons].reverse().find((l) => l.date < date)
      resultat.push({
        date, cle: c.cle, client: c.client, modele,
        quantite: modele ? quantiteLivraison(modele) : 0,
        resume: modele ? resumeLignes(modele) : '',
        aujourdhui: date === aujourdhui(),
      })
    }
  }
  return resultat.sort((a, b) => b.date.localeCompare(a.date) || a.client.localeCompare(b.client, 'fr'))
}
