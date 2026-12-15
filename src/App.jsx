import { useEffect, useMemo, useState } from 'react'
import { Boxes, CalendarRange, ChartColumn, FileSignature, CalendarClock, CircleCheck, CloudOff, RefreshCw, TriangleAlert, ClipboardPen, Ellipsis, Wallet, Croissant, FileText, LayoutDashboard, Lock, Moon, Package, Settings, Sun, Truck } from 'lucide-react'
import { useDonnees, useStatutSynchro } from './lib/store'
import { sauvegardeQuotidienne } from './lib/sauvegardes'
import Verrou from './components/Verrou'
import { connexionRequise, enregistrerJeton } from './lib/auth'
import { reprendreApresConnexion } from './lib/api'
import SelecteurActivite from './components/SelecteurActivite'
import { useApparence } from './lib/apparence'
import { VUES, vueActivite } from './lib/activite'
import TableauDeBord from './pages/TableauDeBord'
import Saisie from './pages/Saisie'
import Produits from './pages/Produits'
import Abonnements from './pages/Abonnements'
import Depenses from './pages/Depenses'
import Decharges from './pages/Decharges'
import Livraisons from './pages/Livraisons'
import Inventaire from './pages/Inventaire'
import Parametres from './pages/Parametres'
import Statistiques from './pages/Statistiques'
import Stock from './pages/Stock'
import Previsions from './pages/Previsions'
import './App.css'
import { Confirmations } from './components/Confirmation'

const PAGES = [
  { id: 'tableau', libelle: 'Tableau de bord', court: 'Accueil', icone: LayoutDashboard },
  { id: 'saisie', libelle: 'Saisie journalière', court: 'Saisie', icone: ClipboardPen },
  { id: 'livraisons', libelle: 'Livraisons', court: 'Livraisons', icone: Truck },
  { id: 'inventaire', libelle: 'Inventaire', court: 'Inventaire', icone: FileText },
  { id: 'depenses', libelle: 'Dépenses', court: 'Dépenses', icone: Wallet },
  { id: 'statistiques', libelle: 'Statistiques', court: 'Stats', icone: ChartColumn },
  { id: 'previsions', libelle: 'Prévision de production', court: 'Prévision', icone: CalendarRange },
  { id: 'stock', libelle: 'Stock matières', court: 'Stock', icone: Boxes },
  { id: 'decharges', libelle: 'Décharges', court: 'Décharges', icone: FileSignature },
  { id: 'abonnements', libelle: 'Abonnements', court: 'Abonnés', icone: CalendarClock },
  { id: 'produits', libelle: 'Produits', court: 'Produits', icone: Package },
  { id: 'parametres', libelle: 'Paramètres', court: 'Réglages', icone: Settings },
]

// Téléphone : 5 onglets dans la barre du bas, les autres dans « Plus »
const PAGES_MOBILE = ['tableau', 'saisie', 'livraisons', 'inventaire', 'depenses']

const CLE_SESSION = 'boulangerie-deverrouille'
const CLE_ACTIVITE = 'boulangerie-activite'
// Pages dont les chiffres se séparent par activité (Boulangerie | Pâtisserie | Tout)
const PAGES_ACTIVITE = ['tableau', 'saisie', 'inventaire', 'statistiques', 'depenses', 'livraisons', 'abonnements', 'decharges', 'produits', 'previsions']

// Enregistrement local + synchronisation avec le serveur (MySQL)
function EtatSauvegarde({ heure }) {
  const s = useStatutSynchro()
  const h = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  if (s.etat === 'synchro' && s.derniereSynchro) {
    return <div className="etat-sauvegarde" title={s.message || undefined}><CircleCheck size={14} /> Synchronisé avec le serveur à {h(s.derniereSynchro)}</div>
  }
  if (s.etat === 'envoi' || s.etat === 'connexion') {
    return <div className="etat-sauvegarde"><RefreshCw size={14} /> Enregistré à {heure} · {s.etat === 'envoi' ? 'envoi au serveur…' : 'connexion au serveur…'}</div>
  }
  if (s.etat === 'connexion-requise') {
    return <div className="etat-sauvegarde etat-alerte" title={s.message}><TriangleAlert size={14} /> Enregistré sur cet appareil · code PIN à saisir pour synchroniser{s.enAttente ? ` (${s.enAttente} en attente)` : ''}</div>
  }
  if (s.etat === 'erreur') {
    return <div className="etat-sauvegarde etat-alerte" title={s.message}><TriangleAlert size={14} /> Enregistré sur cet appareil · serveur en erreur</div>
  }
  return (
    <div className="etat-sauvegarde etat-hors-ligne" title={s.message || undefined}>
      <CloudOff size={14} /> Hors ligne · enregistré sur cet appareil à {heure}{s.enAttente ? ` (${s.enAttente} en attente)` : ''}
    </div>
  )
}

export default function App() {
  const [donnees, setDonnees, sauvegardeA] = useDonnees()
  // Sauvegarde automatique du jour (hors serveur), une fois les données du serveur chargées
  const synchro = useStatutSynchro()
  const chargeDuServeur = synchro.charge
  useEffect(() => {
    if (chargeDuServeur) sauvegardeQuotidienne(donnees)
  }, [chargeDuServeur, donnees])
  const [page, setPage] = useState(() => {
    const h = window.location.hash.slice(1)
    return PAGES.some((p) => p.id === h) ? h : 'tableau'
  })
  // Déverrouillé pour cet onglet seulement : le code est redemandé à chaque ouverture
  const [deverrouille, setDeverrouille] = useState(() => sessionStorage.getItem(CLE_SESSION) === '1')
  // Le serveur refuse la connexion (jeton expiré, code changé ailleurs) : on redemande le code.
  // Les données restent sur l'appareil et les envois attendent la nouvelle connexion.
  useEffect(() => connexionRequise.abonner(() => {
    sessionStorage.removeItem(CLE_SESSION)
    setDeverrouille(false)
  }), [])

  // Nouveau rendu chaque minute : la date du jour se met à jour même si l'appli reste ouverte.
  const [activite, setActiviteBrut] = useState(() => {
    const a = localStorage.getItem(CLE_ACTIVITE)
    return VUES.some((v) => v.id === a) ? a : 'boulangerie'
  })
  function setActivite(a) {
    localStorage.setItem(CLE_ACTIVITE, a)
    setActiviteBrut(a)
  }
  const vue = useMemo(() => vueActivite(donnees, activite), [donnees, activite])
  // Thème du site : couleurs de la pâtisserie quand cette activité est choisie
  useEffect(() => {
    if (activite === 'patisserie') document.documentElement.dataset.theme = 'patisserie'
    else delete document.documentElement.dataset.theme
  }, [activite])
  // Mode clair / sombre : le bouton bascule vers l'autre mode (réglage complet dans Paramètres)
  const apparence = useApparence()
  const sombre = apparence.mode === 'sombre'
  const basculerMode = () => apparence.choisir(sombre ? 'clair' : 'sombre')
  const IconeMode = sombre ? Sun : Moon
  const libelleMode = sombre ? 'Mode clair' : 'Mode sombre'
  const [menuPlus, setMenuPlus] = useState(false)
  const [, setHorloge] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setHorloge((n) => n + 1), 60000)
    return () => clearInterval(id)
  }, [])

  function deverrouiller(enLigne) {
    sessionStorage.setItem(CLE_SESSION, '1')
    setDeverrouille(true)
    // Connecté au serveur : chargement des données et envoi de ce qui attendait
    if (enLigne) reprendreApresConnexion()
  }

  function verrouiller() {
    sessionStorage.removeItem(CLE_SESSION)
    enregistrerJeton(null)
    setDeverrouille(false)
  }

  function allerA(id) {
    setPage(id)
    setMenuPlus(false)
    window.history.replaceState(null, '', `#${id}`)
    window.scrollTo({ top: 0 })
  }

  if (!deverrouille) {
    return (
      <Verrou nomBoulangerie={donnees.parametres.nomBoulangerie} onDeverrouiller={deverrouiller} />
    )
  }

  const props = { donnees, setDonnees, allerA }
  // Vue limitée à l'activité choisie (lecture seule ; les écritures restent sur les données complètes)
  const propsActivite = { ...props, donnees: vue }
  const nom = donnees.parametres.nomBoulangerie
  const heure = sauvegardeA.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="coquille">
      <aside className="barre-laterale">
        <div className="marque">
          <span className="logo"><Croissant size={20} /></span>
          <div>
            <strong>{nom}</strong>
            <span>Gestion des stocks</span>
          </div>
        </div>
        <nav aria-label="Navigation principale">
          {PAGES.map(({ id, libelle, icone: Icone }) => (
            <button key={id} className={page === id ? 'actif' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => allerA(id)}>
              <Icone size={18} /> {libelle}
            </button>
          ))}
        </nav>
        <div className="barre-laterale-pied">
          <EtatSauvegarde heure={heure} />
          <button onClick={basculerMode}><IconeMode size={16} /> {libelleMode}</button>
          <button onClick={verrouiller}><Lock size={16} /> Verrouiller</button>
        </div>
      </aside>

      <div className="zone-principale">
        <header className="barre-mobile">
          <div className="marque">
            <span className="logo"><Croissant size={18} /></span>
            <strong>{nom}</strong>
          </div>
          <div className="barre-mobile-actions">
            <button className="btn-icone" onClick={basculerMode} aria-label={libelleMode} title={libelleMode}><IconeMode size={18} /></button>
            <button className="btn-icone" onClick={verrouiller} aria-label="Verrouiller"><Lock size={18} /></button>
          </div>
        </header>

        <main className="contenu">
          {PAGES_ACTIVITE.includes(page) && <SelecteurActivite valeur={activite} onChange={setActivite} />}
          {page === 'tableau' && <TableauDeBord {...propsActivite} />}
          {page === 'saisie' && <Saisie {...propsActivite} />}
          {page === 'inventaire' && <Inventaire {...propsActivite} />}
          {page === 'depenses' && <Depenses {...propsActivite} />}
          {page === 'statistiques' && <Statistiques {...propsActivite} />}
          {page === 'livraisons' && <Livraisons {...propsActivite} />}
          {page === 'abonnements' && <Abonnements {...propsActivite} />}
          {page === 'produits' && <Produits {...props} activite={activite} />}
          {page === 'decharges' && <Decharges {...propsActivite} />}
          {page === 'stock' && <Stock {...props} />}
          {page === 'previsions' && <Previsions {...propsActivite} />}
          {page === 'parametres' && <Parametres {...props} onVerrouiller={verrouiller} apparence={apparence} />}
        </main>
      </div>

      {menuPlus && (
        <div className="menu-plus-fond" onClick={() => setMenuPlus(false)}>
          <div className="menu-plus" role="menu" onClick={(e) => e.stopPropagation()}>
            {PAGES.filter((p) => !PAGES_MOBILE.includes(p.id)).map(({ id, libelle, icone: Icone }) => (
              <button key={id} role="menuitem" className={page === id ? 'actif' : ''} onClick={() => allerA(id)}>
                <Icone size={18} /> {libelle}
              </button>
            ))}
            <button role="menuitem" onClick={verrouiller}><Lock size={18} /> Verrouiller</button>
          </div>
        </div>
      )}

      <nav className="navigation-mobile" aria-label="Navigation">
        {PAGES.filter((p) => PAGES_MOBILE.includes(p.id)).map(({ id, court, icone: Icone }) => (
          <button key={id} className={page === id ? 'actif' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => allerA(id)}>
            <Icone size={20} />
            <span>{court}</span>
          </button>
        ))}
        <button
          className={!PAGES_MOBILE.includes(page) || menuPlus ? 'actif' : ''}
          aria-expanded={menuPlus}
          onClick={() => setMenuPlus((v) => !v)}
        >
          <Ellipsis size={20} />
          <span>Plus</span>
        </button>
      </nav>
      <Confirmations />
    </div>
  )
}
