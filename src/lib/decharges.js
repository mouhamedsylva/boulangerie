// Décharges : sommes remises au propriétaire pour une période.
// donnees.decharges = [{ id, numero, debut, fin, date, total, montant, reste, proprietaire,
//                        remisPar, note, signature (dataURL), le (ISO) }]
// total = somme totale de la période (saisie) ; montant = somme remise au propriétaire ;
// reste = reste en caisse : simple note, n'entre dans aucun autre calcul.
import { calculerInventaire } from './inventaire'
import { totalEnCaisse } from './caisse'
import { wavePeriode } from './wave'
import { retraitsPeriode } from './fondCaisse'

// DEC-202612-001 : numéro suivant pour le mois de la date de remise
export function numeroDecharge(donnees, date) {
  const prefixe = `DEC-${date.slice(0, 7).replace('-', '')}-`
  const n = (donnees.decharges || [])
    .filter((d) => d.numero?.startsWith(prefixe))
    .reduce((m, d) => Math.max(m, Number(d.numero.slice(prefixe.length)) || 0), 0)
  return prefixe + String(n + 1).padStart(3, '0')
}

// Sommes connues de la période, proposées pour remplir la « somme totale »
export function sommesPeriode(donnees, debut, fin) {
  if (!debut || !fin || fin < debut) return []
  const ventes = calculerInventaire(donnees, debut, fin).total.montant
  const caisse = totalEnCaisse(donnees, debut, fin)
  const wave = wavePeriode(donnees, debut, fin).total
  const emporte = retraitsPeriode(donnees, debut, fin)
  return [
    { id: 'emporte', libelle: 'Emporté de la caisse', montant: emporte.emporte, aide: `${emporte.liste.length} fermeture${emporte.liste.length > 1 ? 's' : ''} de caisse`, visible: emporte.liste.length > 0 },
    { id: 'encaisse', libelle: 'Encaissé (espèces + Wave)', montant: (caisse.jours ? caisse.montant : 0) + wave, aide: `${caisse.jours} jour${caisse.jours > 1 ? 's' : ''} compté${caisse.jours > 1 ? 's' : ''}`, visible: caisse.jours > 0 || wave > 0 },
    { id: 'ventes', libelle: 'Ventes de la période', montant: ventes, aide: 'Chiffre d’affaires', visible: true },
  ].filter((s) => s.visible)
}

export const estSignee = (d) => !!d.signature

// Décharges triées : la plus récente d'abord
export const dechargesTriees = (donnees) =>
  [...(donnees.decharges || [])].sort((a, b) => b.date.localeCompare(a.date) || (b.numero || '').localeCompare(a.numero || ''))

export function totauxDecharges(liste) {
  return {
    nombre: liste.length,
    remis: liste.reduce((t, d) => t + (d.montant || 0), 0),
    total: liste.reduce((t, d) => t + (d.total || 0), 0),
    aSigner: liste.filter((d) => !estSignee(d)).length,
  }
}

// ---------- Montant en lettres (français) ----------
const UNITES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf']
const DIZAINES = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt']

function moinsDeCent(n) {
  if (n < 20) return UNITES[n]
  const d = Math.floor(n / 10)
  let u = n % 10
  if (d === 7 || d === 9) u += 10 // soixante-dix, quatre-vingt-dix
  const base = DIZAINES[d]
  if (u === 0) return d === 8 ? 'quatre-vingts' : base
  if (u === 1 && d !== 8 && d !== 9) return `${base} et un`
  if (u === 11 && d === 7) return `${base} et onze`
  return `${base}-${UNITES[u]}`
}

function moinsDeMille(n, final) {
  const c = Math.floor(n / 100)
  const r = n % 100
  const texteR = r ? moinsDeCent(r) : ''
  if (!c) return texteR
  const cent = c === 1 ? 'cent' : `${UNITES[c]} cent${!r && final ? 's' : ''}`
  return r ? `${cent} ${texteR}` : cent
}

// 125 500 → « cent vingt-cinq mille cinq cents »
export function enLettres(nombre) {
  let n = Math.round(Math.abs(nombre))
  if (n === 0) return 'zéro'
  const parties = []
  const milliards = Math.floor(n / 1e9); n %= 1e9
  const millions = Math.floor(n / 1e6); n %= 1e6
  const milliers = Math.floor(n / 1e3); n %= 1e3
  if (milliards) parties.push(`${moinsDeMille(milliards, true)} milliard${milliards > 1 ? 's' : ''}`)
  if (millions) parties.push(`${moinsDeMille(millions, true)} million${millions > 1 ? 's' : ''}`)
  if (milliers) parties.push(milliers === 1 ? 'mille' : `${moinsDeMille(milliers, false)} mille`)
  if (n) parties.push(moinsDeMille(n, true))
  return parties.join(' ')
}
