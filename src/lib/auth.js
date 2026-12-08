// Connexion par code PIN, vérifiée par le serveur (api/src/auth/auth.ts).
//
// - Le jeton remis par le serveur est gardé dans sessionStorage : il est oublié
//   à la fermeture de l'onglet, le code est donc redemandé à chaque ouverture.
// - Hors ligne : un vérificateur propre à cet appareil (PBKDF2 + sel), créé après une
//   connexion réussie, permet de déverrouiller sans serveur. Les modifications restent en
//   attente ; le code est redemandé dès que le serveur répond, avant de les envoyer.

const CLE_JETON = 'boulangerie-jeton'
const CLE_LOCAL = 'boulangerie-pin-appareil'
const ITERATIONS = 210000

export const lireJeton = () => sessionStorage.getItem(CLE_JETON)
export function enregistrerJeton(j) {
  if (j) sessionStorage.setItem(CLE_JETON, j)
  else sessionStorage.removeItem(CLE_JETON)
}

// ---------- Avis « connexion requise » (le serveur a refusé le jeton) ----------
const abonnes = new Set()
export const connexionRequise = {
  abonner: (f) => (abonnes.add(f), () => abonnes.delete(f)),
  signaler: () => {
    enregistrerJeton(null)
    for (const f of abonnes) f()
  },
}

// ---------- Vérificateur local (déverrouillage hors ligne) ----------
const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')

async function deriver(pin, sel) {
  const cle = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sel), iterations: ITERATIONS }, cle, 256)
  return hex(bits)
}

export async function memoriserPinLocal(pin) {
  try {
    const sel = hex(crypto.getRandomValues(new Uint8Array(16)))
    localStorage.setItem(CLE_LOCAL, JSON.stringify({ sel, h: await deriver(pin, sel) }))
  } catch (e) {
    console.warn('Vérificateur local impossible', e)
  }
}

export const pinLocalDisponible = () => !!localStorage.getItem(CLE_LOCAL)

export async function verifierPinLocal(pin) {
  try {
    const v = JSON.parse(localStorage.getItem(CLE_LOCAL))
    return !!v && (await deriver(pin, v.sel)) === v.h
  } catch {
    return false
  }
}
