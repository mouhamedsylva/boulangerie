// Synchronisation avec l'API NestJS / MySQL (dossier api/).
//
// Le navigateur garde toujours une copie complète (localStorage) : l'application
// fonctionne même si le serveur est arrêté. Chaque modification est comparée à
// l'état précédent et seules les différences sont envoyées (PUT / DELETE).
// Les envois en attente sont conservés et repris automatiquement.

import { connexionRequise, lireJeton } from './auth'

// En ligne, le site et l'API peuvent être à deux adresses : VITE_API_URL (ex. https://boulangerie-api.onrender.com)
const BASE = `${(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')}/api`
const CLE_FILE = 'boulangerie-file-sync'
const CLE_REJETS = 'boulangerie-sync-rejets'
export const CLE_COPIE_AVANT_SERVEUR = 'boulangerie-donnees-v1-avant-serveur'
const DELAI_REPRISE = 15000

const COLLECTIONS = ['produits', 'abonnements', 'depenses', 'livraisons', 'ventes', 'comptages', 'farine', 'invendus', 'clotures', 'repas', 'wave', 'versements', 'decharges', 'sacs', 'matieres', 'journal', 'mouvements', 'factures']

export class ErreurReseau extends Error {}
// Le serveur demande une (nouvelle) connexion : rien n'est perdu, les envois attendent
export class ErreurConnexion extends Error {}

async function requete(methode, chemin, corps) {
  let res
  try {
    const jeton = lireJeton()
    const headers = {
      ...(corps === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
    }
    res = await fetch(BASE + chemin, {
      method: methode,
      headers,
      body: corps === undefined ? undefined : JSON.stringify(corps),
    })
  } catch {
    throw new ErreurReseau('Serveur injoignable')
  }
  // Proxy Vite sans API derrière : 502/503/504 = serveur arrêté
  if (res.status >= 500) throw new ErreurReseau(`Serveur indisponible (${res.status})`)
  // L'API répond toujours en JSON : une page HTML (ex. Vite sans proxy) n'est pas l'API
  const type = res.headers.get('content-type') || ''
  if (!type.includes('application/json') && res.status !== 204) {
    throw new ErreurReseau("L'API ne répond pas (réponse non JSON)")
  }
  const texte = await res.text()
  let json
  try {
    json = texte ? JSON.parse(texte) : null
  } catch {
    throw new ErreurReseau("L'API ne répond pas (JSON illisible)")
  }
  // Jeton absent, expiré ou PIN changé : il faut se reconnecter (sauf réponse de /auth : code incorrect)
  if (res.status === 401 && !chemin.startsWith('/auth/')) {
    connexionRequise.signaler()
    throw new ErreurConnexion('Connexion requise')
  }
  if (!res.ok) {
    const e = new Error(Array.isArray(json?.message) ? json.message.join(' · ') : json?.message || `Erreur ${res.status}`)
    e.status = res.status
    throw e
  }
  return json
}

export const api = {
  get: (c) => requete('GET', c),
  post: (c, b) => requete('POST', c, b ?? {}),
  put: (c, b) => requete('PUT', c, b ?? {}),
  supprimer: (c) => requete('DELETE', c),
}

// ---------- État de la synchronisation (lu par l'interface) ----------
// etat : 'connexion' | 'synchro' | 'envoi' | 'hors-ligne' | 'erreur'
// charge : les données du serveur ont été chargées dans l'application (démarrage terminé)
let statut = { etat: 'connexion', derniereSynchro: null, enAttente: 0, message: '', charge: false }
const abonnes = new Set()
function majStatut(maj) {
  statut = { ...statut, ...maj }
  for (const f of abonnes) f()
}
export const statutSynchro = {
  abonner: (f) => (abonnes.add(f), () => abonnes.delete(f)),
  lire: () => statut,
}

// ---------- Différences entre deux états ----------
const egal = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)
const enc = encodeURIComponent

export function operations(avant, apres) {
  const ops = []
  if (!egal(avant.parametres, apres.parametres)) {
    ops.push({ cle: 'parametres', methode: 'PUT', chemin: '/parametres', corps: apres.parametres })
  }
  for (const col of COLLECTIONS) {
    const a = avant[col] || []
    const b = apres[col] || []
    if (a === b) continue
    const anciens = new Map(a.map((x) => [x.id, x]))
    const nouveaux = new Set()
    for (const x of b) {
      nouveaux.add(x.id)
      if (!egal(anciens.get(x.id), x)) ops.push({ cle: `${col}/${x.id}`, methode: 'PUT', chemin: `/${col}/${enc(x.id)}`, corps: x })
    }
    for (const id of anciens.keys()) {
      if (!nouveaux.has(id)) ops.push({ cle: `${col}/${id}`, methode: 'DELETE', chemin: `/${col}/${enc(id)}` })
    }
  }
  const sa = avant.saisies || {}
  const sb = apres.saisies || {}
  if (sa !== sb) {
    for (const date of new Set([...Object.keys(sa), ...Object.keys(sb)])) {
      const ja = sa[date] || {}
      const jb = sb[date] || {}
      if (ja === jb) continue
      for (const pid of new Set([...Object.keys(ja), ...Object.keys(jb)])) {
        const cle = `saisies/${date}/${pid}`
        const chemin = `/saisies/${enc(date)}/${enc(pid)}`
        if (!(pid in jb)) ops.push({ cle, methode: 'DELETE', chemin })
        else if (!egal(ja[pid], jb[pid])) ops.push({ cle, methode: 'PUT', chemin, corps: jb[pid] })
      }
    }
  }
  return ops
}

// ---------- File d'attente (conservée dans le navigateur) ----------
function lireFile() {
  try { return JSON.parse(localStorage.getItem(CLE_FILE)) || [] } catch { return [] }
}
function ecrireFile(file) {
  localStorage.setItem(CLE_FILE, JSON.stringify(file))
  majStatut({ enAttente: file.length })
}

// Une seule opération par élément : la dernière remplace les précédentes
export function mettreEnFile(ops) {
  if (!ops.length) return
  const file = lireFile()
  for (const op of ops) {
    const i = file.findIndex((x) => x.cle === op.cle)
    if (i >= 0) file.splice(i, 1)
    file.push(op)
  }
  ecrireFile(file)
  envoyer()
}

let enCours = null
let reprise = null
// Aucun envoi tant que le démarrage (migration ou chargement) n'est pas terminé :
// sinon un premier envoi rendrait le serveur « non vide » avant la migration.
let pret = false

function programmerReprise() {
  clearTimeout(reprise)
  reprise = setTimeout(() => envoyer(), DELAI_REPRISE)
}

// Envoie les opérations une par une, dans l'ordre
export function envoyer(force = false) {
  if (!pret && !force) return Promise.resolve(false)
  if (enCours) return enCours
  enCours = (async () => {
    let file = lireFile()
    if (file.length) majStatut({ etat: 'envoi' })
    while (file.length) {
      const op = file[0]
      try {
        await requete(op.methode, op.chemin, op.corps)
      } catch (e) {
        if (e instanceof ErreurReseau) {
          majStatut({ etat: 'hors-ligne', message: e.message })
          programmerReprise()
          return false
        }
        // Reconnexion nécessaire : l'opération reste en attente (envoyée après la connexion)
        if (e instanceof ErreurConnexion) {
          majStatut({ etat: 'connexion-requise', message: 'Code PIN à saisir pour synchroniser' })
          return false
        }
        // Suppression d'un élément déjà absent du serveur : rien à faire
        if (!(op.methode === 'DELETE' && e.status === 404)) {
          // Refus du serveur (donnée invalide) : on le note, la copie locale reste intacte
          const rejets = JSON.parse(localStorage.getItem(CLE_REJETS) || '[]')
          rejets.push({ le: new Date().toISOString(), op, erreur: e.message })
          localStorage.setItem(CLE_REJETS, JSON.stringify(rejets.slice(-50)))
          console.warn('Synchronisation refusée par le serveur', op, e.message)
          majStatut({ message: `Refusé par le serveur : ${e.message}` })
        }
      }
      // Retire l'opération traitée (la file a pu changer pendant l'envoi)
      file = lireFile()
      if (file[0]?.cle === op.cle && file[0]?.methode === op.methode && egal(file[0]?.corps, op.corps)) file.shift()
      ecrireFile(file)
    }
    majStatut({ etat: 'synchro', derniereSynchro: new Date() })
    return true
  })().finally(() => {
    enCours = null
  })
  return enCours
}

// Refuse toute réponse qui n'a pas la forme des données de l'application
function verifierDonnees(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d) || !Array.isArray(d.produits) || typeof d.saisies !== 'object' || !d.parametres) {
    throw new Error('Réponse du serveur invalide : données ignorées')
  }
  return d
}

// Éléments présents dans ce navigateur mais absents du serveur
function absentsDuServeur(local, serveur) {
  const manquants = Object.keys(local.saisies || {})
    .filter((j) => !(j in serveur.saisies))
    .map((j) => `saisie du ${j}`)
  for (const col of COLLECTIONS) {
    const ids = new Set((serveur[col] || []).map((x) => x.id))
    for (const x of local[col] || []) if (!ids.has(x.id)) manquants.push(`${col} ${x.id}`)
  }
  return manquants
}

// ---------- Démarrage : migration ou chargement depuis le serveur ----------
// obtenirLocal() : état actuel de l'application ; appliquer(d) : remplace l'état
// localExiste : des données étaient déjà enregistrées dans ce navigateur
let optionsDemarrage = null
let demarrageEnCours = null
export function demarrer(options) {
  optionsDemarrage = options
  if (!demarrageEnCours) demarrageEnCours = demarrerUneFois(options).finally(() => { demarrageEnCours = null })
  return demarrageEnCours
}

// Après une connexion : reprend le démarrage (s'il attendait) ou les envois en attente
export function reprendreApresConnexion() {
  if (!pret && optionsDemarrage) return demarrer(optionsDemarrage)
  return envoyer()
}

async function demarrerUneFois({ obtenirLocal, appliquer, localExiste }) {
  try {
    // 1. Serveur vide : on y envoie toutes les données de ce navigateur (migration).
    //    Les modifications en attente sont renvoyées ensuite (sans effet : déjà incluses).
    const etat = await api.get('/donnees/etat')
    if (etat.vide) {
      if (localExiste) {
        const r = await api.post('/donnees/import', obtenirLocal())
        majStatut({ message: `Données de ce navigateur envoyées au serveur (${r.enBase.jours} jours de saisie)` })
      }
      pret = true
      await envoyer()
      majStatut({ etat: 'synchro', derniereSynchro: new Date(), charge: true })
      return
    }

    // 2. Envoyer d'abord ce qui attend encore (modifications faites hors ligne)
    if (!(await envoyer(true))) {
      if (statut.etat === 'connexion-requise') throw new ErreurConnexion('Connexion requise')
      throw new ErreurReseau('Serveur injoignable')
    }

    // 3. Le serveur fait référence : on recharge ses données
    const avant = obtenirLocal()
    let serveur = verifierDonnees(await api.get('/donnees'))
    // Sécurité : tout ce que ce navigateur contient et que le serveur n'a pas
    // (jour de saisie, dépense, livraison…) est d'abord ajouté au serveur.
    const manquants = absentsDuServeur(avant, serveur)
    if (localExiste && manquants.length) {
      // Les paramètres du serveur sont conservés (seules les données manquantes sont ajoutées)
      await api.post('/donnees/import', { ...avant, parametres: undefined })
      serveur = verifierDonnees(await api.get('/donnees'))
      majStatut({ message: `Ajouté au serveur depuis cet appareil : ${manquants.slice(0, 5).join(', ')}${manquants.length > 5 ? '…' : ''}` })
    }
    // L'API en ligne connaît-elle les factures ? (non tant que sa mise à jour n'est pas déployée)
    majStatut({ factures: Array.isArray(serveur.factures) })
    pret = true
    // Une modification a eu lieu pendant le chargement : on garde la version locale
    // (elle est en file d'attente vers le serveur)
    if (obtenirLocal() !== avant) {
      await envoyer()
      majStatut({ charge: true })
      return
    }
    // Copie de secours si le navigateur contenait des jours absents du serveur
    const joursAbsents = Object.keys(avant.saisies || {}).filter((j) => !(j in (serveur.saisies || {})))
    if (localExiste && (joursAbsents.length || !localStorage.getItem(CLE_COPIE_AVANT_SERVEUR))) {
      try {
        localStorage.setItem(CLE_COPIE_AVANT_SERVEUR, JSON.stringify({ le: new Date().toISOString(), joursAbsents, donnees: avant }))
      } catch (err) {
        console.warn('Copie de secours impossible', err)
      }
    }
    appliquer(serveur)
    majStatut({ etat: 'synchro', derniereSynchro: new Date(), charge: true })
  } catch (e) {
    // Pas de nouvel essai automatique : reprise après la saisie du code PIN
    if (e instanceof ErreurConnexion) {
      majStatut({ etat: 'connexion-requise', message: 'Code PIN à saisir pour synchroniser' })
      return
    }
    if (e instanceof ErreurReseau) {
      majStatut({ etat: 'hors-ligne', message: e.message })
    } else {
      majStatut({ etat: 'erreur', message: e.message })
    }
    // Nouvel essai plus tard
    setTimeout(() => demarrer({ obtenirLocal, appliquer, localExiste }), DELAI_REPRISE)
  }
}

// ---------- Connexion (code PIN vérifié par le serveur) ----------
export const auth = {
  etat: () => api.get('/auth/etat'),
  connexion: (pin) => api.post('/auth/connexion', { pin }),
  creer: (pin) => api.post('/auth/creer', { pin }),
  verifier: (pin) => api.post('/auth/verifier', { pin }),
  changerPin: (ancien, nouveau) => api.post('/auth/pin', { ancien, nouveau }),
}

// Envoi manuel de toutes les données (Paramètres)
export async function envoyerTout(donnees) {
  const r = await api.post('/donnees/import', donnees)
  majStatut({ etat: 'synchro', derniereSynchro: new Date() })
  return r
}
