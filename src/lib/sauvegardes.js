// Sauvegardes automatiques, HORS de la base en ligne (TiDB) :
//  1. Une copie par jour dans le navigateur de cet appareil (IndexedDB), prise après le
//     chargement des données du serveur. Les 30 dernières sont gardées.
//  2. En plus, sur ordinateur (Chrome / Edge) : un fichier par jour écrit automatiquement
//     dans un dossier choisi (ex. un dossier OneDrive ou Google Drive : copie dans le cloud).
// Restauration en un clic depuis Paramètres (une copie de sécurité est prise juste avant).
import { aujourdhui } from './format'

const BASE = 'boulangerie-sauvegardes'
const COPIES = 'copies'
const REGLAGES = 'reglages'
export const NB_COPIES_GARDEES = 30

function ouvrir() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(BASE, 1)
    r.onupgradeneeded = () => {
      const db = r.result
      if (!db.objectStoreNames.contains(COPIES)) db.createObjectStore(COPIES, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(REGLAGES)) db.createObjectStore(REGLAGES)
    }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
async function transaction(magasin, mode, action) {
  const db = await ouvrir()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(magasin, mode)
    const req = action(tx.objectStore(magasin))
    tx.oncomplete = () => { db.close(); resolve(req?.result) }
    tx.onerror = () => { db.close(); reject(tx.error) }
  })
}

// Résumé affiché dans la liste
export function resumeDonnees(d) {
  return {
    jours: Object.keys(d.saisies || {}).length,
    produits: (d.produits || []).length,
    livraisons: (d.livraisons || []).length,
    depenses: (d.depenses || []).length,
    derniereSaisie: Object.keys(d.saisies || {}).sort().at(-1) || null,
  }
}

// Données à sauvegarder : sans les champs techniques de la vue (activité)
function propre(donnees) {
  const d = { ...(donnees.complet || donnees) }
  delete d.complet
  delete d.activite
  return d
}

export const listerCopies = async () =>
  ((await transaction(COPIES, 'readonly', (s) => s.getAll())) || []).sort((a, b) => b.le.localeCompare(a.le))

export async function lireCopie(id) {
  return transaction(COPIES, 'readonly', (s) => s.get(id))
}

export async function enregistrerCopie(donnees, type = 'auto') {
  const d = propre(donnees)
  const texte = JSON.stringify(d)
  const le = new Date().toISOString()
  const copie = { id: type === 'auto' ? `auto-${aujourdhui()}` : `${type}-${le}`, type, le, taille: texte.length, resume: resumeDonnees(d), donnees: d }
  await transaction(COPIES, 'readwrite', (s) => s.put(copie))
  // On garde les 30 dernières copies automatiques (les copies « avant restauration » : 10)
  const toutes = await listerCopies()
  const enTrop = [
    ...toutes.filter((c) => c.type === 'auto').slice(NB_COPIES_GARDEES),
    ...toutes.filter((c) => c.type !== 'auto').slice(10),
  ]
  if (enTrop.length) await transaction(COPIES, 'readwrite', (s) => enTrop.forEach((c) => s.delete(c.id)))
  return copie
}

export async function supprimerCopie(id) {
  return transaction(COPIES, 'readwrite', (s) => s.delete(id))
}

// ---------- Dossier de sauvegarde (ordinateur, Chrome / Edge) ----------
export const dossierPossible = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window

const lireReglage = (cle) => transaction(REGLAGES, 'readonly', (s) => s.get(cle))
const ecrireReglage = (cle, v) => transaction(REGLAGES, 'readwrite', (s) => s.put(v, cle))

export async function choisirDossier() {
  const dossier = await window.showDirectoryPicker({ id: 'sauvegardes-boulangerie', mode: 'readwrite' })
  await ecrireReglage('dossier', dossier)
  return dossier
}
export async function oublierDossier() {
  await transaction(REGLAGES, 'readwrite', (s) => s.delete('dossier'))
}
export async function etatDossier() {
  const dossier = await lireReglage('dossier').catch(() => null)
  if (!dossier) return { dossier: null, permission: null, derniere: await lireReglage('derniereEcriture').catch(() => null) }
  const permission = await dossier.queryPermission({ mode: 'readwrite' }).catch(() => 'denied')
  return { dossier, permission, derniere: await lireReglage('derniereEcriture').catch(() => null) }
}
// À appeler après un clic (le navigateur peut redemander l'autorisation à chaque ouverture)
export async function autoriserDossier() {
  const { dossier } = await etatDossier()
  if (!dossier) return false
  return (await dossier.requestPermission({ mode: 'readwrite' })) === 'granted'
}

const nomFichier = (date) => `sauvegarde_boulangerie_${date}.json`

// Écrit le fichier du jour dans le dossier (si autorisé). Renvoie true si écrit.
export async function ecrireDansDossier(donnees, { forcer = false } = {}) {
  const { dossier, permission, derniere } = await etatDossier()
  if (!dossier || permission !== 'granted') return false
  if (!forcer && derniere?.date === aujourdhui()) return false
  const fichier = await dossier.getFileHandle(nomFichier(aujourdhui()), { create: true })
  const flux = await fichier.createWritable()
  await flux.write(JSON.stringify(propre(donnees), null, 2))
  await flux.close()
  await ecrireReglage('derniereEcriture', { date: aujourdhui(), le: new Date().toISOString(), nom: nomFichier(aujourdhui()) })
  return true
}

// Sauvegarde du jour (une fois par jour) : copie sur l'appareil + fichier dans le dossier
let enCours = false
let faitLe = null
export async function sauvegardeQuotidienne(donnees) {
  if (enCours || faitLe === aujourdhui() || typeof indexedDB === 'undefined') return
  // Rien à sauvegarder (données pas encore chargées) : on ne garde pas une copie vide
  if (!Object.keys(donnees.saisies || {}).length && !(donnees.livraisons || []).length && !(donnees.depenses || []).length) return
  enCours = true
  try {
    const existante = await lireCopie(`auto-${aujourdhui()}`)
    if (!existante) await enregistrerCopie(donnees, 'auto')
    await ecrireDansDossier(donnees).catch(() => false)
    faitLe = aujourdhui()
  } catch (e) {
    console.warn('Sauvegarde automatique impossible', e)
  } finally {
    enCours = false
  }
}

// Téléchargement d'une copie (fichier JSON)
export function telecharger(donnees, nom) {
  const blob = new Blob([JSON.stringify(propre(donnees), null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nom
  a.click()
  URL.revokeObjectURL(a.href)
}
