import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import {
  Ban, Banknote, CalendarX, ChevronLeft, ChevronRight, Clock, Eye, FileText, HandCoins, MapPin, School, MessageCircle, PackageCheck, Pencil, Phone, Plus, RotateCcw, Search, Trash2, Truck, User,
} from 'lucide-react'
import { PREMIER_JOUR, PREMIER_MOIS, ajouterJours, ajouterMois, aujourdhui, formatDateFr, formatDateLongue, formatFCFA, formatMois, formatNombre } from '../lib/format'
import {
  ORIGINES_LIVRAISON, PRIX_PAIN_ECOLE, STATUTS_LIVRAISON, STATUTS_RELEVE, clientsConnus, estDansReleve, estPayee, numeroWhatsApp, relevesMois, livraisonsEcoles, enRetard, evenement, formatHorodatage, montantLivraison, numeroLivraison, qteNette, quantiteLivraison, retourLigne, resumeLignes, resumeSorties,
} from '../lib/livraisons'
import { nouvelId } from '../lib/store'
import { livraisonsManquantes } from '../lib/habitudes'
import { avecJournal, entreeJournal } from '../lib/journal'
import { Badge, EnTetePage, Kpi, Modale, Vide } from '../components/ui'
import { demander } from '../lib/confirmation'
import { CARS, aDeuxCars, carLivraison, libelleCar } from '../lib/cars'

const VUES = [
  ['jour', 'Jour'],
  ['a-livrer', 'À livrer'],
  ['releves', 'Relevés du mois'],
  ['toutes', 'Historique'],
]

function BadgesLivraison({ l, jour, onStatut }) {
  const s = STATUTS_LIVRAISON[l.statut]
  const badge = <Badge ton={enRetard(l, jour) ? 'danger' : s.ton}>{enRetard(l, jour) ? 'En retard' : s.libelle}</Badge>
  return (
    <div className="badges">
      {onStatut ? (
        <button type="button" className="badge-bouton" title="Changer le statut" aria-label={`Changer le statut du bon ${l.numero}`} onClick={onStatut}>{badge}</button>
      ) : badge}
      {l.statut !== 'annulee' && (estPayee(l) ? <Badge ton="succes">Payée</Badge> : <Badge>Fin de mois</Badge>)}
    </div>
  )
}

// Livraisons de pains aux clients, avec bon numéroté et historique horodaté
// Texte du relevé mensuel envoyé au client (WhatsApp)
function texteReleve(nomBoulangerie, r, mois) {
  return [
    `*${nomBoulangerie}* : relevé des livraisons de ${formatMois(mois).toLowerCase()}`,
    `Client : ${r.client}`,
    '',
    ...r.livraisons.map((l) => `• ${formatDateFr(l.date)} (${l.numero}) : ${resumeLignes(l)} = ${formatFCFA(montantLivraison(l))}${estPayee(l) ? ' (réglé)' : ''}`),
    '',
    `Total du mois : ${formatFCFA(r.montant)}`,
    ...(r.regle > 0 ? [`Déjà réglé : ${formatFCFA(r.regle)}`] : []),
    `*Montant à régler : ${formatFCFA(r.reste)}*`,
    '',
    'Merci pour votre confiance.',
  ].join('\n')
}

export default function Livraisons({ donnees, setDonnees }) {
  const jour = aujourdhui()
  // Le tableau de bord peut demander d'ouvrir directement les relevés
  const [vue, setVue] = useState(() => sessionStorage.getItem('livraisons-vue') || 'jour')
  const [mois, setMois] = useState(() => sessionStorage.getItem('livraisons-mois') || jour.slice(0, 8) + '01')
  const [releveCle, setReleveCle] = useState(null)
  useEffect(() => {
    sessionStorage.removeItem('livraisons-vue')
    sessionStorage.removeItem('livraisons-mois')
  }, [])
  const [date, setDate] = useState(jour)
  const [recherche, setRecherche] = useState('')
  const [edition, setEdition] = useState(null)
  const [detailId, setDetailId] = useState(null)
  const [statutId, setStatutId] = useState(null)
  const [erreur, setErreur] = useState('')

  const livraisons = useMemo(() => donnees.livraisons || [], [donnees.livraisons])
  const produitsActifs = donnees.produits.filter((p) => p.actif).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  const clients = useMemo(() => clientsConnus(donnees), [donnees])

  // Indicateurs du jour sélectionné
  const duJour = livraisons.filter((l) => l.date === date && l.statut !== 'annulee')
  const aLivrer = duJour.filter((l) => l.statut === 'a-livrer')
  const livrees = duJour.filter((l) => l.statut === 'livree')
  const impayees = livraisons.filter((l) => l.statut === 'livree' && !estPayee(l))
  const resteAEncaisser = impayees.reduce((t, l) => t + montantLivraison(l), 0)
  const clientsAEncaisser = new Set(impayees.map((l) => l.client.trim().toLowerCase())).size

  // Clients habituels sans bon un jour où ils sont d'habitude livrés (oubli de saisie ?)
  const manquantes = useMemo(() => livraisonsManquantes(donnees, jour), [donnees, jour])

  // Pains livrés aux écoles (mois du jour sélectionné)
  const ecoles = useMemo(() => livraisonsEcoles(donnees, date), [donnees, date])

  // Relevés mensuels (paiement en fin de mois)
  const estMoisCourant = mois.slice(0, 7) === jour.slice(0, 7)
  const releves = useMemo(() => relevesMois(donnees, mois), [donnees, mois])
  const q = recherche.trim().toLowerCase()
  const relevesFiltres = releves.filter((r) => !q || r.cle.includes(q) || r.lieu.toLowerCase().includes(q))
  const totalReleves = releves.reduce((t, r) => ({ montant: t.montant + r.montant, reste: t.reste + r.reste }), { montant: 0, reste: 0 })
  const releve = releves.find((r) => r.cle === releveCle)

  const liste = livraisons
    .filter((l) => {
      if (vue === 'jour') return l.date === date
      if (vue === 'a-livrer') return l.statut === 'a-livrer'
      return true
    })
    .filter((l) => {
      const q = recherche.trim().toLowerCase()
      return !q || l.client.toLowerCase().includes(q) || l.numero.toLowerCase().includes(q) || (l.lieu || '').toLowerCase().includes(q)
    })
    .sort((a, b) =>
      vue === 'toutes'
        ? b.date.localeCompare(a.date) || b.numero.localeCompare(a.numero)
        : a.date.localeCompare(b.date) || (a.heure || '99').localeCompare(b.heure || '99') || a.numero.localeCompare(b.numero),
    )

  const detail = livraisons.find((l) => l.id === detailId)
  const aStatut = livraisons.find((l) => l.id === statutId)

  function majLivraison(id, modif, action) {
    setDonnees((d) => ({
      ...d,
      livraisons: (d.livraisons || []).map((l) =>
        l.id === id ? { ...modif(l), historique: [...(l.historique || []), evenement(action)] } : l,
      ),
    }))
  }

  // ---------- Formulaire ----------
  function ouvrir(l) {
    setErreur('')
    setEdition(
      l
        ? {
            id: l.id, client: l.client, telephone: l.telephone || '', lieu: l.lieu || '', date: l.date, heure: l.heure || '',
            livreur: l.livreur || '', note: l.note || '',
            // Origine des pains : à choisir si elle n'a jamais été renseignée
            depuisBoutique: typeof l.depuisBoutique === 'boolean' ? l.depuisBoutique : null,
            car: carLivraison(l),
            lignes: l.lignes.map((x) => ({ ...x, quantite: String(x.quantite), prix: String(x.prix), retour: x.retour ? String(x.retour) : '', stockProduitId: x.stockProduitId || '', stockQuantite: x.stockQuantite != null ? String(x.stockQuantite) : '' })),
          }
        : {
            client: '', telephone: '', lieu: '', date: vue === 'jour' ? date : jour, heure: '', livreur: '', note: '', depuisBoutique: null, dejaLivree: false, car: null,
            lignes: produitsActifs[0]
              ? [{ produitId: produitsActifs[0].id, nom: produitsActifs[0].nom, quantite: '', prix: String(produitsActifs[0].prix), stockProduitId: '', stockQuantite: '' }]
              : [],
          },
    )
  }
  // Livraison habituelle oubliée : formulaire pré-rempli avec le dernier bon du client
  function saisirManquante(m) {
    const l = m.modele
    setErreur('')
    setEdition({
      client: m.client, telephone: l?.telephone || '', lieu: l?.lieu || '', date: m.date, heure: '', livreur: l?.livreur || '', note: '',
      depuisBoutique: typeof l?.depuisBoutique === 'boolean' ? l.depuisBoutique : null,
      car: l?.car ?? null,
      dejaLivree: !m.aujourdhui,
      lignes: (l?.lignes || []).map((x) => ({ produitId: x.produitId, nom: x.nom, quantite: String(x.quantite), prix: String(x.prix), stockProduitId: x.stockProduitId || '', stockQuantite: x.stockQuantite != null ? String(x.stockQuantite) : '' })),
    })
  }
  function declarerAbsence(m) {
    const motif = prompt(`Pas de livraison pour ${m.client} le ${formatDateFr(m.date)} ?\nMotif (facultatif, ex. école fermée) :`, '')
    if (motif === null) return
    setDonnees((d) => avecJournal(d, entreeJournal('livraison-absente', m.date, { client: m.client, cle: m.cle, ...(motif.trim() ? { motif: motif.trim() } : {}) })))
  }

  const fermer = useCallback(() => setEdition(null), [setEdition])

  function changerClient(nom) {
    const connu = clients.find((c) => c.client.toLowerCase() === nom.trim().toLowerCase())
    setEdition((e) => ({
      ...e,
      client: nom,
      telephone: connu && !e.telephone ? connu.telephone || '' : e.telephone,
      lieu: connu && !e.lieu ? connu.lieu || '' : e.lieu,
    }))
  }

  function changerLigne(i, champ, valeur) {
    setEdition((e) => {
      const lignes = e.lignes.map((x, j) => {
        if (j !== i) return x
        if (champ === 'produitId') {
          const p = donnees.produits.find((pp) => pp.id === valeur)
          return { ...x, produitId: valeur, nom: p.nom, prix: String(p.prix), stockProduitId: x.stockProduitId === valeur ? '' : x.stockProduitId }
        }
        return { ...x, [champ]: valeur }
      })
      return { ...e, lignes }
    })
  }

  function ajouterLigne() {
    const dejaPris = new Set(edition.lignes.map((x) => x.produitId))
    const p = produitsActifs.find((pp) => !dejaPris.has(pp.id)) || produitsActifs[0]
    if (!p) return
    setEdition((e) => ({ ...e, lignes: [...e.lignes, { produitId: p.id, nom: p.nom, quantite: '', prix: String(p.prix), stockProduitId: '', stockQuantite: '' }] }))
  }

  const totalSaisi = edition
    ? edition.lignes.reduce((t, x) => t + Math.max(0, (parseInt(x.quantite, 10) || 0) - (parseInt(x.retour, 10) || 0)) * (parseInt(x.prix, 10) || 0), 0)
    : 0

  function enregistrer(e) {
    e.preventDefault()
    const client = edition.client.trim().replace(/\s+/g, ' ')
    if (!client) return setErreur('Indiquez le nom du client.')
    if (!edition.date) return setErreur('Indiquez la date de livraison.')
    const lignes = edition.lignes
      .map((x) => {
        const ligne = { produitId: x.produitId, nom: x.nom, quantite: parseInt(x.quantite, 10), prix: parseInt(x.prix, 10) }
        // Pains retournés par le client (déduits du bon)
        const retour = String(x.retour ?? '').trim() === '' ? 0 : parseInt(x.retour, 10)
        if (retour !== 0) ligne.retour = Number.isInteger(retour) ? retour : NaN
        // Pains pris dans le stock d'un autre produit (seulement si les pains viennent de la boutique)
        if (edition.depuisBoutique === true && x.stockProduitId && x.stockProduitId !== x.produitId) {
          ligne.stockProduitId = x.stockProduitId
          ligne.stockQuantite = parseInt(x.stockQuantite, 10)
        }
        return ligne
      })
      .filter((x) => x.quantite > 0)
    if (lignes.length === 0) return setErreur('Ajoutez au moins un pain avec une quantité.')
    if (lignes.some((x) => !Number.isInteger(x.prix) || x.prix < 0)) return setErreur('Chaque prix doit être un nombre entier (FCFA).')
    if (typeof edition.depuisBoutique !== 'boolean') return setErreur('Indiquez d’où viennent les pains : stock de la boutique ou produits à part.')
    if (lignes.some((x) => x.stockProduitId && !(x.stockQuantite > 0))) return setErreur('Indiquez combien de pains ont été pris dans le stock de l’autre produit.')
    if (lignes.some((x) => x.retour != null && !(x.retour >= 0 && x.retour <= x.quantite))) return setErreur('Les pains retournés doivent être un nombre entier, au plus égal à la quantité livrée.')
    const besoinCar = lignes.some((x) => aDeuxCars(donnees.produits.find((p) => p.id === x.produitId)))
    if (besoinCar && !edition.car) return setErreur('Indiquez le car d’où partent les pains : car du matin ou car du soir.')
    const valeurs = {
      client, telephone: edition.telephone.trim(), lieu: edition.lieu.trim(), date: edition.date, heure: edition.heure,
      livreur: edition.livreur.trim(), note: edition.note.trim(), lignes, depuisBoutique: edition.depuisBoutique,
      car: besoinCar ? edition.car : undefined,
    }
    if (edition.id) {
      majLivraison(edition.id, (l) => ({ ...l, ...valeurs }), 'Livraison modifiée')
    } else {
      setDonnees((d) => ({
        ...d,
        livraisons: [
          ...(d.livraisons || []),
          {
            id: nouvelId(), numero: numeroLivraison(d, valeurs.date), ...valeurs,
            statut: edition.dejaLivree ? 'livree' : 'a-livrer', paye: false,
            historique: [evenement('Livraison créée'), ...(edition.dejaLivree ? [evenement('Saisie après coup : déjà livrée')] : [])],
          },
        ],
      }))
    }
    fermer()
  }

  // ---------- Actions ----------
  const marquerLivree = (l) =>
    majLivraison(l.id, (x) => ({ ...x, statut: 'livree' }), `Livrée${l.livreur ? ` par ${l.livreur}` : ''}`)
  const basculerPaiement = (l) =>
    majLivraison(l.id, (x) => ({ ...x, paye: !x.paye }), l.paye ? 'Paiement annulé' : `Paiement reçu (${formatFCFA(montantLivraison(l))})`)
  async function encaisserReleve(r) {
    if (!(await demander({ titre: 'Encaisser le relevé', message: `Encaisser ${formatFCFA(r.reste)} de ${r.client} pour ${formatMois(mois).toLowerCase()} ?`, details: 'Toutes ses livraisons du mois seront marquées payées.', confirmer: 'Encaisser' }))) return
    const action = `Payée avec le relevé de ${formatMois(mois).toLowerCase()} (${formatFCFA(r.reste)})`
    setDonnees((d) => ({
      ...d,
      livraisons: (d.livraisons || []).map((l) =>
        estDansReleve(l, r.cle, mois) ? { ...l, paye: true, historique: [...(l.historique || []), evenement(action)] } : l,
      ),
    }))
  }
  function envoyerReleve(r) {
    const texte = encodeURIComponent(texteReleve(donnees.parametres.nomBoulangerie, r, mois))
    window.open(`https://wa.me/${numeroWhatsApp(r.telephone)}?text=${texte}`, '_blank', 'noopener')
  }

  function annuler(l) {
    const motif = prompt(`Annuler la livraison ${l.numero} pour ${l.client} ?\nMotif (facultatif) :`, '')
    if (motif === null) return
    majLivraison(l.id, (x) => ({ ...x, statut: 'annulee' }), `Livraison annulée${motif.trim() ? ` : ${motif.trim()}` : ''}`)
  }
  // Changement de statut (bouton du badge) : livrée, à livrer, annulée ou rétablie
  function changerStatut(l, statut) {
    setStatutId(null)
    if (statut === l.statut) return
    if (statut === 'annulee') return annuler(l)
    if (statut === 'livree') return majLivraison(l.id, (x) => ({ ...x, statut }), l.statut === 'annulee' ? 'Livraison rétablie : livrée' : `Livrée${l.livreur ? ` par ${l.livreur}` : ''}`)
    majLivraison(l.id, (x) => ({ ...x, statut }), l.statut === 'annulee' ? 'Livraison rétablie : à livrer' : 'Remise à livrer')
  }
  async function supprimer(l) {
    if (!(await demander({ titre: 'Supprimer le bon', message: `Supprimer définitivement le bon ${l.numero} (${l.client}) ?`, details: 'Son historique sera perdu.', confirmer: 'Supprimer', danger: true }))) return
    setDonnees((d) => ({ ...d, livraisons: (d.livraisons || []).filter((x) => x.id !== l.id) }))
    setDetailId(null)
  }

  return (
    <>
      <EnTetePage titre="Livraisons" sousTitre="Pains livrés aux clients, avec bon numéroté et historique">
        <button className="btn btn-principal" onClick={() => ouvrir(null)} disabled={produitsActifs.length === 0}>
          <Plus size={16} /> Nouvelle livraison
        </button>
      </EnTetePage>

      <div className="grille-kpi">
        <Kpi accent libelle="Livré ce jour" valeur={formatNombre(livrees.reduce((t, l) => t + montantLivraison(l), 0))} unite="FCFA" icone={Banknote}
          detail={<span className="discret">{livrees.length} livraison{livrees.length > 1 ? 's' : ''} · {formatNombre(livrees.reduce((t, l) => t + quantiteLivraison(l), 0))} pains</span>} />
        <Kpi libelle="À livrer ce jour" valeur={formatNombre(aLivrer.length)} icone={Truck}
          detail={<span className="discret">{formatNombre(aLivrer.reduce((t, l) => t + quantiteLivraison(l), 0))} pains à livrer</span>} />
        <Kpi libelle="Pains livrés ce jour" valeur={formatNombre(livrees.reduce((t, l) => t + quantiteLivraison(l), 0))} icone={PackageCheck}
          detail={<span className="discret">{formatDateFr(date)}</span>} />
        <Kpi libelle="Reste à encaisser" valeur={formatNombre(resteAEncaisser)} unite="FCFA" icone={HandCoins}
          detail={<span className="discret">Paiement en fin de mois · {clientsAEncaisser} client{clientsAEncaisser > 1 ? 's' : ''}</span>} />
      </div>

      {manquantes.length > 0 && (
        <section className="carte carte-manquantes" aria-label="Livraisons habituelles à vérifier">
          <div className="carte-manquantes-tete">
            <span className="kpi-icone"><CalendarX size={18} /></span>
            <div>
              <h2>Livraisons habituelles à vérifier</h2>
              <p className="discret">Ces clients sont livrés d’habitude ces jours-là, mais aucun bon n’est enregistré ({manquantes.length}). Saisissez la livraison oubliée, ou indiquez qu’il n’y en a pas eu.</p>
            </div>
          </div>
          <ul className="liste-manquantes">
            {manquantes.map((m) => (
              <li key={`${m.date}|${m.cle}`}>
                <div>
                  <strong>{m.aujourdhui ? 'Aujourd’hui' : formatDateLongue(m.date)}</strong> · {m.client}
                  {m.resume && <span className="discret"> · d’habitude : {m.resume}</span>}
                </div>
                <div className="actions">
                  <button className="btn btn-principal btn-compact" onClick={() => saisirManquante(m)}><Plus size={14} /> Saisir la livraison</button>
                  <button className="btn btn-secondaire btn-compact" onClick={() => declarerAbsence(m)}>Pas de livraison ce jour</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ecoles.map((e) => (
        <section key={e.cle} className="carte carte-ecole" aria-label={`Livré à ${e.client}`}>
          <div className="carte-ecole-tete">
            <span className="kpi-icone"><School size={18} /></span>
            <div>
              <h2>Livré à {e.client}</h2>
              <p className="discret">{formatMois(date)} · {e.mois.livraisons} livraison{e.mois.livraisons > 1 ? 's' : ''} sur {e.mois.jours} jour{e.mois.jours > 1 ? 's' : ''}{e.derniere ? ` · dernière le ${formatDateFr(e.derniere)}` : ''}</p>
            </div>
          </div>
          <div className="carte-ecole-chiffres">
            <div className="carte-ecole-principal">
              <span className="discret">Total livré ce mois</span>
              <strong>{formatNombre(e.mois.pains)} <small>pains</small></strong>
            </div>
            <div>
              <span className="discret">Le {formatDateFr(date)}</span>
              <strong>{formatNombre(e.jourPains)} <small>pains</small></strong>
            </div>
            <div>
              <span className="discret">Moyenne par livraison</span>
              <strong>{formatNombre(e.mois.livraisons ? Math.round(e.mois.pains / e.mois.livraisons) : 0)} <small>pains</small></strong>
            </div>
            <div>
              <span className="discret">Montant du mois{e.mois.montant > 0 ? '' : ` (${formatNombre(e.mois.pains)} × ${PRIX_PAIN_ECOLE} FCFA)`}</span>
              <strong>{formatNombre(e.mois.montant > 0 ? e.mois.montant : e.mois.pains * PRIX_PAIN_ECOLE)} <small>FCFA</small></strong>
            </div>
          </div>
          {e.mois.produits.length > 0 && (
            <ul className="carte-ecole-produits">
              {e.mois.produits.map(([nom, q]) => <li key={nom}><strong>{formatNombre(q)}</strong> {nom}</li>)}
            </ul>
          )}
        </section>
      ))}

      <section className="carte">
        <div className="barre-outils">
          <div className="segment" role="tablist">
            {VUES.map(([v, lib]) => (
              <button key={v} role="tab" aria-selected={vue === v} onClick={() => setVue(v)}>{lib}</button>
            ))}
          </div>
          {vue === 'jour' && (
            <div className="navigateur-date">
              <button className="btn-icone" onClick={() => setDate(ajouterJours(date, -1))} disabled={date <= PREMIER_JOUR} aria-label="Jour précédent"><ChevronLeft size={18} /></button>
              <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date" />
              <button className="btn-icone" onClick={() => setDate(ajouterJours(date, 1))} aria-label="Jour suivant"><ChevronRight size={18} /></button>
            </div>
          )}
          {vue === 'releves' && (
            <div className="navigateur-date">
              <button className="btn-icone" onClick={() => setMois(ajouterMois(mois, -1))} disabled={mois <= PREMIER_MOIS} aria-label="Mois précédent"><ChevronLeft size={18} /></button>
              <span className="mois-courant">{formatMois(mois)}</span>
              <button className="btn-icone" onClick={() => setMois(ajouterMois(mois, 1))} disabled={estMoisCourant} aria-label="Mois suivant"><ChevronRight size={18} /></button>
            </div>
          )}
          <label className="champ-recherche">
            <Search size={16} aria-hidden="true" />
            <input placeholder={vue === 'releves' ? 'Client ou lieu…' : 'Client, lieu ou n° de bon…'} value={recherche} onChange={(e) => setRecherche(e.target.value)} aria-label="Rechercher" />
          </label>
        </div>

        {vue === 'releves' ? (
          relevesFiltres.length === 0 ? (
            <Vide icone={FileText} titre="Aucun relevé" texte={`Aucune livraison effectuée en ${formatMois(mois).toLowerCase()}.`} />
          ) : (
            <div className="tableau-conteneur">
              <table className="tableau tableau-produits tableau-livraisons">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th className="num">Livraisons</th>
                    <th className="num">Pains</th>
                    <th className="num">Total du mois</th>
                    <th className="num">Reste à régler</th>
                    <th>Statut</th>
                    <th className="col-actions"><span className="visuellement-cache">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {relevesFiltres.map((r) => (
                    <tr key={r.cle}>
                      <td className="col-produit">
                        <div className="cellule-produit">
                          <span className="avatar-produit" aria-hidden="true">{r.client.charAt(0).toUpperCase()}</span>
                          <div>
                            <span className="nom">{r.client}</span>
                            <span className="sous-texte discret">{[r.lieu, r.telephone].filter(Boolean).join(' · ') || '—'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="num" data-label="Livraisons">{formatNombre(r.livraisons.length)}</td>
                      <td className="num" data-label="Pains">{formatNombre(r.pains)}</td>
                      <td className="num" data-label="Total du mois">{formatFCFA(r.montant)}</td>
                      <td className={`num fort${r.reste > 0 ? ' texte-danger' : ''}`} data-label="Reste à régler">{formatFCFA(r.reste)}</td>
                      <td data-label="Statut"><Badge ton={STATUTS_RELEVE[r.statut].ton}>{STATUTS_RELEVE[r.statut].libelle}</Badge></td>
                      <td className="col-actions">
                        {r.reste > 0 && (
                          <button className="btn btn-secondaire btn-compact" onClick={() => encaisserReleve(r)}>
                            <HandCoins size={15} /> Encaisser
                          </button>
                        )}
                        <button className="btn-icone" title="Voir le relevé" aria-label={`Relevé de ${r.client}`} onClick={() => setReleveCle(r.cle)}>
                          <Eye size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total {formatMois(mois).toLowerCase()}</td>
                    <td className="masque-mobile"></td>
                    <td className="masque-mobile"></td>
                    <td className="num" data-label="Total du mois">{formatFCFA(totalReleves.montant)}</td>
                    <td className="num" data-label="Reste à régler">{formatFCFA(totalReleves.reste)}</td>
                    <td className="masque-mobile"></td>
                    <td className="masque-mobile"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )
        ) : liste.length === 0 ? (
          <Vide
            icone={Truck}
            titre="Aucune livraison"
            texte={vue === 'jour' ? `Aucune livraison prévue le ${formatDateFr(date)}.` : 'Aucune livraison ne correspond à ce filtre.'}
            action={vue === 'jour' && produitsActifs.length > 0 && (
              <button className="btn btn-principal" onClick={() => ouvrir(null)}><Plus size={16} /> Nouvelle livraison</button>
            )}
          />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau tableau-produits tableau-livraisons">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Bon</th>
                  <th>Pains</th>
                  <th className="num">Montant</th>
                  <th>Statut</th>
                  <th className="col-actions"><span className="visuellement-cache">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {liste.map((l) => (
                  <tr key={l.id} className={l.statut === 'annulee' ? 'ligne-inactive' : enRetard(l, jour) ? 'ligne-alerte' : ''}>
                    <td className="col-produit">
                      <div className="cellule-produit">
                        <span className="avatar-produit" aria-hidden="true">{l.client.charAt(0).toUpperCase()}</span>
                        <div>
                          <span className="nom">{l.client}</span>
                          <span className="sous-texte discret">
                            {[l.lieu, l.telephone].filter(Boolean).join(' · ') || '—'}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td data-label="Bon">
                      <span className="code">{l.numero}</span>
                      <span className="sous-texte discret">
                        {vue === 'jour' ? '' : `${formatDateFr(l.date)} `}{l.heure ? `à ${l.heure}` : vue === 'jour' ? 'heure libre' : ''}{l.car ? ` · ${libelleCar(l.car)}` : ''}
                      </span>
                    </td>
                    <td data-label="Pains">{resumeLignes(l)}</td>
                    <td className={`num fort${montantLivraison(l) > 0 ? '' : ' texte-danger'}`} data-label="Montant">{montantLivraison(l) > 0 ? formatFCFA(montantLivraison(l)) : 'À encaisser'}</td>
                    <td data-label="Statut"><BadgesLivraison l={l} jour={jour} onStatut={() => setStatutId(l.id)} /></td>
                    <td className="col-actions">
                      {l.statut === 'a-livrer' && (
                        <button className="btn btn-secondaire btn-compact" onClick={() => marquerLivree(l)}>
                          <PackageCheck size={15} /> Livrée
                        </button>
                      )}
                      <button className="btn-icone" title="Détail et historique" aria-label={`Détail ${l.numero}`} onClick={() => setDetailId(l.id)}>
                        <Eye size={16} />
                      </button>
                      <button className="btn-icone" title="Modifier" aria-label={`Modifier ${l.numero}`} onClick={() => ouvrir(l)}>
                        <Pencil size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---------- Formulaire ---------- */}
      <Modale
        ouverte={!!edition}
        large
        titre={edition?.id ? 'Modifier la livraison' : 'Nouvelle livraison'}
        onFermer={fermer}
        pied={
          <>
            <span className="pied-info fort">Total : {formatFCFA(totalSaisi)}</span>
            <button className="btn btn-secondaire" onClick={fermer}>Annuler</button>
            <button className="btn btn-principal" type="submit" form="form-livraison">
              {edition?.id ? 'Enregistrer' : 'Créer le bon de livraison'}
            </button>
          </>
        }
      >
        {edition && (
          <form id="form-livraison" className="formulaire" onSubmit={enregistrer}>
            <div className="champs-3">
              <label className="champ">
                <span>Client</span>
                <input autoFocus list="clients-connus" value={edition.client} onChange={(e) => changerClient(e.target.value)} placeholder="ex. Boutique Ndiaye" />
                <datalist id="clients-connus">{clients.map((c) => <option key={c.client} value={c.client} />)}</datalist>
              </label>
              <label className="champ">
                <span>Téléphone <em className="facultatif">facultatif</em></span>
                <input type="tel" value={edition.telephone} onChange={(e) => setEdition({ ...edition, telephone: e.target.value })} placeholder="77 000 00 00" />
              </label>
              <label className="champ">
                <span>Lieu de livraison <em className="facultatif">facultatif</em></span>
                <input value={edition.lieu} onChange={(e) => setEdition({ ...edition, lieu: e.target.value })} placeholder="ex. Marché Tilène" />
              </label>
            </div>
            <div className="champs-3">
              <label className="champ">
                <span>Date</span>
                <input type="date" value={edition.date} onChange={(e) => setEdition({ ...edition, date: e.target.value })} />
              </label>
              <label className="champ">
                <span>Heure prévue <em className="facultatif">facultatif</em></span>
                <input type="time" value={edition.heure} onChange={(e) => setEdition({ ...edition, heure: e.target.value })} />
              </label>
              <label className="champ">
                <span>Livreur <em className="facultatif">facultatif</em></span>
                <input value={edition.livreur} onChange={(e) => setEdition({ ...edition, livreur: e.target.value })} placeholder="ex. Modou" />
              </label>
            </div>

            <div className="champ">
              <span>Pains livrés</span>
              <div className="lignes-livraison">
                <div className="ligne-livraison entete-lignes" aria-hidden="true">
                  <span>Produit</span><span>Quantité</span><span>Prix unitaire</span><span>Sous-total</span><span></span>
                </div>
                {edition.lignes.map((x, i) => (
                  <Fragment key={i}>
                  <div className="ligne-livraison">
                    <select value={x.produitId} onChange={(e) => changerLigne(i, 'produitId', e.target.value)} aria-label="Produit">
                      {donnees.produits.filter((p) => p.actif || p.id === x.produitId).map((p) => (
                        <option key={p.id} value={p.id}>{p.nom}</option>
                      ))}
                    </select>
                    <input type="number" inputMode="numeric" min="0" step="1" placeholder="0" value={x.quantite}
                      onChange={(e) => changerLigne(i, 'quantite', e.target.value)} aria-label="Quantité" />
                    <div className="champ-suffixe">
                      <input type="number" inputMode="numeric" min="0" step="1" value={x.prix}
                        onChange={(e) => changerLigne(i, 'prix', e.target.value)} aria-label="Prix unitaire" />
                      <span>FCFA</span>
                    </div>
                    <span className="num fort">{formatFCFA(Math.max(0, (parseInt(x.quantite, 10) || 0) - (parseInt(x.retour, 10) || 0)) * (parseInt(x.prix, 10) || 0))}</span>
                    <button type="button" className="btn-icone" aria-label="Retirer la ligne" disabled={edition.lignes.length === 1}
                      onClick={() => setEdition((e) => ({ ...e, lignes: e.lignes.filter((_, j) => j !== i) }))}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="ligne-stock ligne-retour">
                    <span>Retournés par le client</span>
                    <input type="number" inputMode="numeric" min="0" step="1" placeholder="0" value={x.retour ?? ''}
                      onChange={(e) => changerLigne(i, 'retour', e.target.value)} aria-label={`Pains retournés — ${x.nom}`} />
                    <span className="sous-texte">
                      {(parseInt(x.retour, 10) || 0) > 0
                        ? `Déduits du bon : le client garde ${Math.max(0, (parseInt(x.quantite, 10) || 0) - (parseInt(x.retour, 10) || 0))} ${x.nom}. Les pains retournés comptent comme invendus.`
                        : 'Facultatif : pains rapportés par le client, non payés.'}
                    </span>
                  </div>
                  {edition.depuisBoutique === true && (
                    <div className="ligne-stock">
                      <span>Pris dans le stock de</span>
                      <select value={x.stockProduitId || ''} aria-label={`Stock utilisé pour ${x.nom}`}
                        onChange={(e) => changerLigne(i, 'stockProduitId', e.target.value)}>
                        <option value="">{x.nom} (même produit)</option>
                        {donnees.produits.filter((p) => p.id !== x.produitId && (p.actif || p.id === x.stockProduitId)).map((p) => (
                          <option key={p.id} value={p.id}>{p.nom}</option>
                        ))}
                      </select>
                      {x.stockProduitId && x.stockProduitId !== x.produitId && (
                        <>
                          <input type="number" inputMode="numeric" min="1" step="1" placeholder="Nombre" value={x.stockQuantite}
                            onChange={(e) => changerLigne(i, 'stockQuantite', e.target.value)} aria-label="Nombre de pains pris dans ce stock" />
                          <span className="sous-texte">
                            {donnees.produits.find((p) => p.id === x.stockProduitId)?.nom} retirés du restant pour {parseInt(x.quantite, 10) || 0} {x.nom}
                          </span>
                        </>
                      )}
                    </div>
                  )}
                  </Fragment>
                ))}
              </div>
              <div><button type="button" className="btn-lien" onClick={ajouterLigne}><Plus size={14} /> Ajouter un pain</button></div>
            </div>

            {edition.lignes.some((x) => aDeuxCars(donnees.produits.find((p) => p.id === x.produitId))) && (
              <div className="champ">
                <span>Car</span>
                <div className="segment" role="tablist" aria-label="Car">
                  {CARS.map((c) => (
                    <button type="button" role="tab" key={c.id} aria-selected={edition.car === c.id}
                      onClick={() => setEdition({ ...edition, car: c.id })}>{c.libelle}</button>
                  ))}
                </div>
                <span className="sous-texte">{edition.car ? `Les pains partent avec le ${libelleCar(edition.car).toLowerCase()}.` : 'À choisir : car du matin ou car du soir ?'}</span>
              </div>
            )}

            <div className="champ">
              <span>Origine des pains</span>
              <div className="segment" role="tablist" aria-label="Origine des pains">
                {ORIGINES_LIVRAISON.map((o) => (
                  <button type="button" role="tab" key={String(o.id)} aria-selected={edition.depuisBoutique === o.id}
                    onClick={() => setEdition({ ...edition, depuisBoutique: o.id })}>{o.libelle}</button>
                ))}
              </div>
              <span className="sous-texte">
                {typeof edition.depuisBoutique === 'boolean'
                  ? ORIGINES_LIVRAISON.find((o) => o.id === edition.depuisBoutique).aide
                  : 'À choisir : les pains sont-ils pris dans le stock de la boutique ou fabriqués à part ?'}
              </span>
            </div>

            {!edition.id && (
              <label className="case-a-cocher">
                <input type="checkbox" checked={!!edition.dejaLivree} onChange={(e) => setEdition({ ...edition, dejaLivree: e.target.checked })} />
                <span>Déjà livrée <span className="discret">(saisie après coup : le bon est enregistré directement « Livrée »)</span></span>
              </label>
            )}

            <label className="champ">
              <span>Note <em className="facultatif">facultatif</em></span>
              <input value={edition.note} onChange={(e) => setEdition({ ...edition, note: e.target.value })} placeholder="ex. Livrer avant 7 h, porte de derrière" />
            </label>
            <p className="aide">Le prix est modifiable pour un tarif client négocié. La livraison compte dans le chiffre d’affaires une fois marquée « Livrée » (si les pains sont pris dans le stock de la boutique, ils sont retirés du restant). Le client paie en fin de mois, depuis l’onglet « Relevés du mois ».</p>
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>

      {/* ---------- Relevé mensuel d'un client ---------- */}
      <Modale
        ouverte={!!releve}
        large
        titre={releve ? `Relevé de ${formatMois(mois).toLowerCase()} : ${releve.client}` : ''}
        onFermer={() => setReleveCle(null)}
        pied={releve && (
          <>
            <span className="pied-info fort">
              {releve.reste > 0 ? `Reste à régler : ${formatFCFA(releve.reste)}` : 'Relevé entièrement réglé'}
            </span>
            <button className="btn btn-whatsapp" onClick={() => envoyerReleve(releve)}>
              <MessageCircle size={16} /> Envoyer le relevé
            </button>
            {releve.reste > 0 && (
              <button className="btn btn-principal" onClick={() => encaisserReleve(releve)}>
                <HandCoins size={15} /> Encaisser {formatFCFA(releve.reste)}
              </button>
            )}
          </>
        )}
      >
        {releve && (
          <div className="detail-livraison">
            <div className="detail-entete">
              <div>
                <strong className="detail-client">{releve.client}</strong>
                <div className="detail-infos">
                  {releve.lieu && <span><MapPin size={14} /> {releve.lieu}</span>}
                  {releve.telephone && <span><Phone size={14} /> {releve.telephone}</span>}
                  <span><Truck size={14} /> {releve.livraisons.length} livraison{releve.livraisons.length > 1 ? 's' : ''} · {formatNombre(releve.pains)} pains</span>
                </div>
              </div>
              <Badge ton={STATUTS_RELEVE[releve.statut].ton}>{STATUTS_RELEVE[releve.statut].libelle}</Badge>
            </div>
            <div className="tableau-conteneur">
              <table className="tableau">
                <thead>
                  <tr><th>Date</th><th>Bon</th><th>Pains</th><th>Paiement</th><th className="num">Montant</th></tr>
                </thead>
                <tbody>
                  {releve.livraisons.map((l) => (
                    <tr key={l.id}>
                      <td>{formatDateFr(l.date)}</td>
                      <td className="code">{l.numero}</td>
                      <td>{resumeLignes(l)}</td>
                      <td>{estPayee(l) ? <Badge ton="succes">Payée</Badge> : <Badge>À régler</Badge>}</td>
                      <td className="num fort">{formatFCFA(montantLivraison(l))}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr><td>Total du mois</td><td></td><td></td><td></td><td className="num">{formatFCFA(releve.montant)}</td></tr>
                </tfoot>
              </table>
            </div>
            {!releve.telephone && <p className="aide">Aucun téléphone enregistré pour ce client : WhatsApp vous demandera de choisir le contact.</p>}
          </div>
        )}
      </Modale>

      {/* ---------- Statut d'un bon ---------- */}
      <Modale
        ouverte={!!aStatut}
        titre={aStatut ? `Statut du bon ${aStatut.numero}` : ''}
        onFermer={() => setStatutId(null)}
        pied={<button className="btn btn-secondaire" onClick={() => setStatutId(null)}>Fermer</button>}
      >
        {aStatut && (
          <div className="choix-statut">
            <p className="aide">{aStatut.client} · {resumeLignes(aStatut)} · {formatDateFr(aStatut.date)}</p>
            {[
              ['livree', PackageCheck, 'Livrée', 'Les pains ont été remis au client.'],
              ['a-livrer', Truck, 'À livrer', 'La livraison n’est pas encore faite.'],
              ['annulee', Ban, 'Annulée', 'La livraison n’a pas eu lieu : elle ne compte plus (motif demandé).'],
            ].map(([statut, Icone, libelle, aide]) => (
              <button key={statut} type="button" className={`choix-statut-option${aStatut.statut === statut ? ' actif' : ''}${statut === 'annulee' ? ' danger' : ''}`}
                aria-pressed={aStatut.statut === statut} onClick={() => changerStatut(aStatut, statut)}>
                <Icone size={18} aria-hidden="true" />
                <span><strong>{libelle}{aStatut.statut === statut ? ' (actuel)' : ''}</strong><small>{aide}</small></span>
              </button>
            ))}
          </div>
        )}
      </Modale>

      {/* ---------- Détail et historique ---------- */}
      <Modale
        ouverte={!!detail}
        titre={detail ? `Bon de livraison ${detail.numero}` : ''}
        onFermer={() => setDetailId(null)}
        large
        pied={detail && (
          <>
            {detail.statut === 'annulee' ? (
              <>
                <button className="btn btn-secondaire texte-danger" onClick={() => supprimer(detail)}><Trash2 size={15} /> Supprimer</button>
                <button className="btn btn-secondaire" onClick={() => setStatutId(detail.id)}><RotateCcw size={15} /> Rétablir</button>
              </>
            ) : (
              <button className="btn btn-secondaire" onClick={() => annuler(detail)}><Ban size={15} /> Annuler la livraison</button>
            )}
            <span className="pied-info"></span>
            {detail.statut === 'livree' && montantLivraison(detail) === 0 && (
              <button className="btn btn-secondaire" onClick={() => basculerPaiement(detail)}>
                <HandCoins size={15} /> {detail.paye ? 'Marquer non payée' : 'Payée à part'}
              </button>
            )}
            {detail.statut === 'a-livrer' && (
              <button className="btn btn-principal" onClick={() => marquerLivree(detail)}><PackageCheck size={15} /> Marquer livrée</button>
            )}
          </>
        )}
      >
        {detail && (
          <div className="detail-livraison">
            <div className="detail-entete">
              <div>
                <strong className="detail-client">{detail.client}</strong>
                <div className="detail-infos">
                  {detail.lieu && <span><MapPin size={14} /> {detail.lieu}</span>}
                  {detail.telephone && <span><Phone size={14} /> {detail.telephone}</span>}
                  {detail.livreur && <span><User size={14} /> Livreur : {detail.livreur}</span>}
                  <span><Clock size={14} /> {formatDateLongue(detail.date)}{detail.heure ? ` à ${detail.heure}` : ''}{detail.car ? ` · ${libelleCar(detail.car)}` : ''}</span>
                </div>
              </div>
              <BadgesLivraison l={detail} jour={jour} />
            </div>

            <table className="tableau">
              <thead>
                <tr><th>Produit</th><th className="num">Quantité</th><th className="num">Prix unitaire</th><th className="num">Sous-total</th></tr>
              </thead>
              <tbody>
                {detail.lignes.map((x) => (
                  <tr key={x.produitId}>
                    <td className="nom">{x.nom}</td>
                    <td className="num">
                      {formatNombre(qteNette(x))}
                      {retourLigne(x) > 0 && <span className="sous-texte">{formatNombre(x.quantite)} livrés − {formatNombre(retourLigne(x))} retournés</span>}
                    </td>
                    <td className="num">{formatFCFA(x.prix)}</td>
                    <td className="num fort">{formatFCFA(qteNette(x) * x.prix)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td>Total</td><td className="num">{formatNombre(quantiteLivraison(detail))}</td><td></td><td className="num">{formatFCFA(montantLivraison(detail))}</td></tr>
              </tfoot>
            </table>
            <p className="aide">
              Origine des pains : {detail.depuisBoutique === true ? 'stock de la boutique (retirés du restant)' : detail.depuisBoutique === false ? 'produits à part' : 'non choisie (comptée comme produits à part)'}
              {detail.depuisBoutique === true && resumeSorties(detail, donnees.produits) && ` · pris en stock : ${resumeSorties(detail, donnees.produits)}`}
            </p>
            {detail.note && <p className="aide">Note : {detail.note}</p>}

            <div>
              <span className="doc-etiquette">Historique</span>
              <ol className="historique">
                {[...(detail.historique || [])].reverse().map((h, i) => (
                  <li key={i}><span className="historique-date">{formatHorodatage(h.le)}</span> {h.action}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Modale>
    </>
  )
}
