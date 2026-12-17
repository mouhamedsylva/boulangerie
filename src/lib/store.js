import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { demarrer, mettreEnFile, operations, statutSynchro } from './api'
import { joursVerrouillesModifies, messageVerrouillage } from './cloture'

const CLE = 'boulangerie-donnees-v1'

const DONNEES_INITIALES = {
  parametres: { nomBoulangerie: 'Ma Boulangerie' },
  produits: [
    { id: 'p1', nom: 'Baguette', prix: 150, actif: true },
    { id: 'p2', nom: 'Pain complet', prix: 300, actif: true },
    { id: 'p3', nom: 'Pain au chocolat', prix: 250, actif: true },
    { id: 'p4', nom: 'Croissant', prix: 250, actif: true },
  ],
  // saisies[date][produitId] = { fabrique, vendu, prixVente, cars? } (cars : produits à deux cars, voir lib/cars.js)
  saisies: {},
  // abonnements clients : voir lib/abonnements.js
  abonnements: [],
  // dépenses : voir lib/depenses.js
  depenses: [],
  // livraisons clients : voir lib/livraisons.js
  livraisons: [],
  // tickets de caisse : voir lib/caisse.js
  ventes: [],
  // comptages de caisse : voir components/TotalCaisse.jsx
  comptages: [],
  // farine utilisée par jour (kg) : voir lib/farine.js
  farine: [],
  // invendus et pertes par jour et produit : voir lib/invendus.js
  invendus: [],
  // journées clôturées (verrouillées) : voir lib/cloture.js
  clotures: [],
  // repas du personnel (petit-déjeuner, déjeuner) par jour : voir lib/repas.js
  repas: [],
  // paiements reçus par Wave (un total par jour) : voir lib/wave.js
  wave: [],
  // sommes versées par le propriétaire dans la caisse (un total par jour) : voir lib/versements.js
  versements: [],
  // décharges : sommes remises au propriétaire (période, date, signature) : voir lib/decharges.js
  decharges: [],
  // sacs de pains invendus (50 kg) vendus, un total par jour (suivi à part) : voir lib/sacs.js
  sacs: [],
  // matières premières (prix d'achat par unité) : voir lib/matieres.js et lib/stock.js
  matieres: [],
  // journal des modifications (clôtures, réouvertures, absences de livraison) : voir lib/journal.js
  journal: [],
  // stock des matières premières (achats, inventaires, pertes) : voir lib/stock.js
  mouvements: [],
  // factures des dépenses (les photos sont sur le serveur) : voir lib/factures.js
  factures: [],
}

// Des données existaient-elles déjà dans ce navigateur ? (lu une fois, avant toute écriture)
const LOCAL_EXISTAIT = (() => {
  try {
    return localStorage.getItem(CLE) !== null
  } catch {
    return false
  }
})()

// Le code PIN n'est plus gardé dans les données (vérifié par le serveur) : l'ancien hachage est retiré
function sansPin(p) {
  const reste = { ...(p || {}) }
  delete reste.pinHash
  return reste
}
const completer = (d) => ({ ...DONNEES_INITIALES, ...d, parametres: { ...DONNEES_INITIALES.parametres, ...sansPin(d?.parametres) } })

function charger() {
  try {
    const brut = localStorage.getItem(CLE)
    if (!brut) return DONNEES_INITIALES
    return completer(JSON.parse(brut))
  } catch {
    return DONNEES_INITIALES
  }
}

let demarre = false

// Un seul message même si React rejoue la mise à jour (mode strict)
let refusEnAttente = null
function signalerRefus(dates) {
  if (refusEnAttente) return
  refusEnAttente = dates
  setTimeout(() => {
    window.alert(messageVerrouillage(refusEnAttente))
    refusEnAttente = null
  }, 0)
}

// Sauvegarde automatique : chaque modification est écrite dans le navigateur,
// puis envoyée au serveur (API NestJS / MySQL) quand il est joignable.
export function useDonnees() {
  const [donnees, setDonneesBrut] = useState(charger)
  const [sauvegardeA, setSauvegardeA] = useState(() => new Date())
  // Dernier état déjà transmis (ou en file) vers le serveur
  const reference = useRef(donnees)
  const courant = useRef(donnees)

  useEffect(() => {
    courant.current = donnees
    localStorage.setItem(CLE, JSON.stringify(donnees))
    if (reference.current !== donnees) {
      mettreEnFile(operations(reference.current, donnees))
      reference.current = donnees
    }
  }, [donnees])

  // Au démarrage : migration vers le serveur s'il est vide, sinon chargement
  useEffect(() => {
    if (demarre) return
    demarre = true
    demarrer({
      localExiste: LOCAL_EXISTAIT,
      obtenirLocal: () => courant.current,
      appliquer: (serveur) => {
        const d = completer(serveur)
        reference.current = d
        courant.current = d
        setDonneesBrut(d)
      },
    })
  }, [])

  // Toute modification d'une journée clôturée est refusée, sauf { forcer: true }
  // (rouvrir une journée, restaurer une sauvegarde)
  const setDonnees = useCallback((maj, { forcer = false } = {}) => {
    setDonneesBrut((avant) => {
      const apres = typeof maj === 'function' ? maj(avant) : maj
      if (forcer || apres === avant) return apres
      const refuses = joursVerrouillesModifies(avant, apres)
      if (refuses.length) {
        signalerRefus(refuses)
        return avant
      }
      return apres
    })
    setSauvegardeA(new Date())
  }, [])
  return [donnees, setDonnees, sauvegardeA]
}

// État de la synchronisation avec le serveur, pour l'affichage
export function useStatutSynchro() {
  return useSyncExternalStore(statutSynchro.abonner, statutSynchro.lire)
}

export function nouvelId() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}
