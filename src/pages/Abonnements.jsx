import { ACTIVITES, activiteAbonnement, activiteProduit } from '../lib/activite'
import { useCallback, useMemo, useState } from 'react'
import { Archive, Banknote, CalendarClock, Clock, Pencil, Plus, RefreshCw, Search, ShoppingBasket, Trash2, TriangleAlert, Users } from 'lucide-react'
import { aujourdhui, formatDateFr, formatFCFA, formatNombre } from '../lib/format'
import { SEUIL_BIENTOT, STATUTS, dureeSansEffet, etatAbonnement, nombrePains, renouveler, typePain } from '../lib/abonnements'
import { nouvelId } from '../lib/store'
import { Badge, EnTetePage, Kpi, Modale, Vide } from '../components/ui'
import { demander } from '../lib/confirmation'
import PrisesAbonnement from '../components/PrisesAbonnement'

const FILTRES = [
  ['tous', 'Tous'],
  ['en-cours', 'En cours'],
  ['termines', 'Terminés'],
  ['archives', 'Archivés'],
]

const VIDE = { nom: '', montant: '', debut: '', produitId: '' }

// Abonnements clients : nom complet, somme et type de pain ; on compte les pains, pas les jours
export default function Abonnements({ donnees, setDonnees }) {
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState('tous')
  const [edition, setEdition] = useState(null)
  const [erreur, setErreur] = useState('')
  const [prisesDe, setPrisesDe] = useState(null) // id de l'abonnement dont on note les pains pris
  const jour = aujourdhui()
  const abonnements = useMemo(() => donnees.abonnements || [], [donnees.abonnements])

  const avecEtat = useMemo(
    () => abonnements.map((a) => ({ a, etat: etatAbonnement(a, jour) })),
    [abonnements, jour],
  )

  const enCours = avecEtat.filter(({ etat }) => ['actif', 'bientot', 'a-venir'].includes(etat.statut))
  const bientot = avecEtat.filter(({ etat }) => etat.statut === 'bientot')
  const termines = avecEtat.filter(({ etat }) => etat.statut === 'termine')
  const montantEnCours = enCours.reduce((t, { a }) => t + a.montant, 0)

  const ordre = { termine: 0, bientot: 1, actif: 2, 'a-venir': 3, archive: 4 }
  const liste = avecEtat
    .filter(({ etat }) => {
      if (filtre === 'en-cours') return ['actif', 'bientot', 'a-venir'].includes(etat.statut)
      if (filtre === 'termines') return etat.statut === 'termine'
      if (filtre === 'archives') return etat.statut === 'archive'
      return etat.statut !== 'archive'
    })
    .filter(({ a }) => a.nom.toLowerCase().includes(recherche.trim().toLowerCase()))
    .sort((x, y) => ordre[x.etat.statut] - ordre[y.etat.statut] || (x.etat.solde.painsRestants ?? Infinity) - (y.etat.solde.painsRestants ?? Infinity) || x.a.nom.localeCompare(y.a.nom, 'fr'))

  function ouvrir(a) {
    setErreur('')
    const type = a && typePain(a)
    setEdition(
      a
        ? { id: a.id, nom: a.nom, montant: String(a.montant), debut: a.debut, activite: activiteAbonnement(a), produitId: type?.produitId || '', produitIdInitial: type?.produitId, prixPain: type?.prix, produitNom: type?.nom }
        : { ...VIDE, debut: jour, activite: donnees.activite === 'patisserie' ? 'patisserie' : 'boulangerie' },
    )
  }
  const fermer = useCallback(() => setEdition(null), [])
  const fermerPrises = useCallback(() => setPrisesDe(null), [])
  const abonnementPrises = prisesDe ? abonnements.find((a) => a.id === prisesDe) : null

  // Types de pain proposés : produits actifs de l'activité choisie, avec un prix
  const tousProduits = (donnees.complet || donnees).produits || []
  const typesPain = edition
    ? tousProduits.filter((p) => activiteProduit(p) === (edition.activite || 'boulangerie') && p.actif !== false && p.prix > 0)
    : []
  // Prix retenu : celui déjà enregistré si le pain n'a pas changé (modification), sinon le prix actuel
  const produitChoisi = edition?.produitId ? tousProduits.find((p) => p.id === edition.produitId) : null
  const prixChoisi = edition?.produitId
    ? (edition.prixPain && edition.produitId === edition.produitIdInitial ? edition.prixPain : produitChoisi?.prix)
    : null
  const nomChoisi = produitChoisi?.nom || edition?.produitNom || ''
  const calculPains = prixChoisi ? nombrePains(edition.montant, prixChoisi) : null

  function enregistrer(e) {
    e.preventDefault()
    const nom = edition.nom.trim().replace(/\s+/g, ' ')
    const montant = parseInt(edition.montant, 10)
    if (!nom) return setErreur('Indiquez le nom complet de l’abonné.')
    if (!Number.isInteger(montant) || montant <= 0) return setErreur('La somme doit être un nombre entier positif (FCFA).')
    if (!edition.produitId || !prixChoisi) return setErreur('Choisissez le type de pain : il sert à compter les pains de l’abonnement.')
    if (!edition.debut) return setErreur('Indiquez la date de début.')
    if (montant < prixChoisi) return setErreur(`La somme est inférieure au prix d’un ${nomChoisi} (${formatFCFA(prixChoisi)}).`)
    // Type de pain : on garde le nom et le prix du moment
    const valeurs = {
      nom, montant, debut: edition.debut, activite: edition.activite || 'boulangerie',
      produitId: edition.produitId, produitNom: nomChoisi, prixPain: prixChoisi,
    }
    setDonnees((d) => ({
      ...d,
      abonnements: edition.id
        ? (d.abonnements || []).map((a) => (a.id === edition.id ? { ...a, ...valeurs } : a))
        : [...(d.abonnements || []), { id: nouvelId(), ...valeurs, ...dureeSansEffet(edition.debut), renouvellements: 0, archive: false }],
    }))
    fermer()
  }

  function modifierAbonnement(id, maj) {
    setDonnees((d) => ({ ...d, abonnements: (d.abonnements || []).map((a) => (a.id === id ? maj(a) : a)) }))
  }

  async function demanderRenouvellement(a, { epuise, solde }) {
    const ajout = solde.type ? nombrePains(a.montant, solde.type.prix) : null
    const ok = await demander({
      titre: 'Renouveler l’abonnement',
      message: `${a.nom} paie à nouveau ${formatFCFA(a.montant)}${ajout ? `, soit ${formatNombre(ajout.nombre)} ${solde.type.nom}` : ''} ?`,
      details: epuise ? 'L’abonnement est terminé : le compte des pains repart de zéro.' : 'Ces pains s’ajoutent à ceux qui restent.',
      confirmer: 'Renouveler',
    })
    if (ok) modifierAbonnement(a.id, (x) => renouveler(x, jour))
  }

  async function supprimer(a) {
    if (!(await demander({ titre: 'Supprimer l’abonnement', message: `Supprimer définitivement l’abonnement de ${a.nom} ?`, confirmer: 'Supprimer', danger: true }))) return
    setDonnees((d) => ({ ...d, abonnements: (d.abonnements || []).filter((x) => x.id !== a.id) }))
  }

  return (
    <>
      <EnTetePage
        titre="Abonnements"
        sousTitre={`${enCours.length} en cours · ${termines.length} terminé${termines.length > 1 ? 's' : ''}`}
      >
        <button className="btn btn-principal" onClick={() => ouvrir(null)}>
          <Plus size={16} /> Nouvel abonnement
        </button>
      </EnTetePage>

      <div className="grille-kpi">
        <Kpi accent libelle="Abonnements en cours" valeur={formatNombre(montantEnCours)} unite="FCFA" icone={Banknote}
          detail={<span className="discret">Somme des abonnements en cours</span>} />
        <Kpi libelle="Abonnés en cours" valeur={formatNombre(enCours.length)} icone={Users}
          detail={<span className="discret">{formatNombre(enCours.reduce((t, { etat }) => t + (etat.solde.painsRestants || 0), 0))} pains encore à donner</span>} />
        <Kpi libelle="Se terminent bientôt" valeur={formatNombre(bientot.length)} icone={Clock}
          detail={<span className="discret">{SEUIL_BIENTOT} pains restants ou moins</span>} />
        <Kpi libelle="Terminés" valeur={formatNombre(termines.length)} icone={TriangleAlert}
          detail={<span className="discret">À renouveler ou archiver</span>} />
      </div>

      <section className="carte">
        <div className="barre-outils">
          <label className="champ-recherche">
            <Search size={16} aria-hidden="true" />
            <input placeholder="Rechercher un abonné…" value={recherche} onChange={(e) => setRecherche(e.target.value)} aria-label="Rechercher un abonné" />
          </label>
          <div className="segment" role="tablist">
            {FILTRES.map(([v, l]) => (
              <button key={v} role="tab" aria-selected={filtre === v} onClick={() => setFiltre(v)}>{l}</button>
            ))}
          </div>
        </div>

        {liste.length === 0 ? (
          <Vide
            icone={CalendarClock}
            titre={abonnements.length ? 'Aucun abonnement' : 'Aucun abonnement enregistré'}
            texte={abonnements.length ? 'Aucun abonnement ne correspond à ce filtre.' : 'Ajoutez le premier abonné : nom complet, somme et type de pain.'}
            action={!abonnements.length && <button className="btn btn-principal" onClick={() => ouvrir(null)}><Plus size={16} /> Nouvel abonnement</button>}
          />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau tableau-produits tableau-abonnements">
              <thead>
                <tr>
                  <th>Abonné</th>
                  <th className="num">Somme</th>
                  <th>Début</th>
                  <th>Pains restants</th>
                  <th>Dernière prise</th>
                  <th>Statut</th>
                  <th className="col-actions"><span className="visuellement-cache">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {liste.map(({ a, etat }) => {
                  const s = STATUTS[etat.statut]
                  const { solde } = etat
                  return (
                    <tr key={a.id} className={etat.statut === 'archive' ? 'ligne-inactive' : ''}>
                      <td className="col-produit">
                        <div className="cellule-produit">
                          <span className="avatar-produit" aria-hidden="true">{a.nom.charAt(0).toUpperCase()}</span>
                          <div>
                            <span className="nom">{a.nom}</span>
                            {a.renouvellements > 0 && (
                              <span className="sous-texte discret">Renouvelé {a.renouvellements} fois</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="num" data-label="Somme">
                        <span className="fort">{formatFCFA(a.montant)}</span>
                        {solde.type && (
                          <span className="sous-texte discret">{formatNombre(nombrePains(a.montant, solde.type.prix).nombre)} {solde.type.nom}</span>
                        )}
                      </td>
                      <td data-label="Début">{formatDateFr(a.debut)}</td>
                      <td data-label="Pains restants">
                        <div className="solde-abonnement">
                          <span className={etat.epuise ? 'fort texte-danger' : etat.statut === 'bientot' ? 'fort texte-avert' : 'fort'}>
                            {solde.type ? `${formatNombre(solde.painsRestants)} ${solde.type.nom}` : `Reste ${formatFCFA(solde.reste)}`}
                          </span>
                          <div className="progression progression-fine" aria-hidden="true">
                            <span style={{ width: `${Math.min(100, (solde.utilise / Math.max(1, solde.budget)) * 100)}%` }} className={solde.utilise >= solde.budget * 0.8 ? 'avert' : ''} />
                          </div>
                          <span className="sous-texte discret">{solde.type ? `${formatNombre(solde.pains)} pris sur ${formatNombre(solde.painsPayes)}` : 'Type de pain à choisir (Modifier)'}</span>
                        </div>
                      </td>
                      <td data-label="Dernière prise">
                        {etat.dernierePrise ? (
                          <div>
                            {formatDateFr(etat.dernierePrise)}
                            <span className="sous-texte discret">{etat.joursDepuisPrise === 0 ? 'aujourd’hui' : `il y a ${etat.joursDepuisPrise} jour${etat.joursDepuisPrise > 1 ? 's' : ''}`}</span>
                          </div>
                        ) : <span className="discret">Aucune</span>}
                      </td>
                      <td data-label="Statut">
                        <Badge ton={s.ton}>{s.libelle}</Badge>
                      </td>
                      <td className="col-actions">
                        {etat.statut !== 'archive' && (
                          <button className="btn-icone" title="Pains pris" aria-label={`Noter les pains pris par ${a.nom}`} onClick={() => setPrisesDe(a.id)}>
                            <ShoppingBasket size={16} />
                          </button>
                        )}
                        <button className="btn-icone" title="Renouveler" aria-label={`Renouveler ${a.nom}`}
                          onClick={() => demanderRenouvellement(a, etat)}>
                          <RefreshCw size={16} />
                        </button>
                        <button className="btn-icone" title="Modifier" aria-label={`Modifier ${a.nom}`} onClick={() => ouvrir(a)}>
                          <Pencil size={16} />
                        </button>
                        {etat.statut === 'termine' ? (
                          <button className="btn-icone" title="Archiver" aria-label={`Archiver ${a.nom}`}
                            onClick={() => modifierAbonnement(a.id, (x) => ({ ...x, archive: true }))}>
                            <Archive size={16} />
                          </button>
                        ) : (
                          <button className="btn-icone" title="Supprimer" aria-label={`Supprimer ${a.nom}`} onClick={() => supprimer(a)}>
                            <Trash2 size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {abonnementPrises && (
        <PrisesAbonnement abonnement={abonnementPrises} produits={((donnees.complet || donnees).produits || []).filter((p) => activiteProduit(p) === activiteAbonnement(abonnementPrises))} setDonnees={setDonnees} onFermer={fermerPrises} />
      )}

      <Modale
        ouverte={!!edition}
        titre={edition?.id ? 'Modifier l’abonnement' : 'Nouvel abonnement'}
        onFermer={fermer}
        pied={
          <>
            <button className="btn btn-secondaire" onClick={fermer}>Annuler</button>
            <button className="btn btn-principal" type="submit" form="form-abonnement">
              {edition?.id ? 'Enregistrer' : 'Créer l’abonnement'}
            </button>
          </>
        }
      >
        {edition && (
          <form id="form-abonnement" className="formulaire" onSubmit={enregistrer}>
            <div className="champ">
              <span>Activité</span>
              <div className="segment" role="tablist" aria-label="Activité">
                {ACTIVITES.map((a) => (
                  <button type="button" role="tab" key={a.id} aria-selected={edition.activite === a.id}
                    onClick={() => setEdition({ ...edition, activite: a.id, produitId: a.id === edition.activite ? edition.produitId : '' })}>{a.libelle}</button>
                ))}
              </div>
            </div>
            <label className="champ">
              <span>Nom complet</span>
              <input autoFocus value={edition.nom} onChange={(e) => setEdition({ ...edition, nom: e.target.value })} placeholder="ex. Aminata Diallo" />
            </label>
            <label className="champ">
              <span>Somme</span>
              <div className="champ-suffixe">
                <input type="number" inputMode="numeric" min="1" step="1" value={edition.montant}
                  onChange={(e) => setEdition({ ...edition, montant: e.target.value })} placeholder="ex. 15000" />
                <span>FCFA</span>
              </div>
            </label>
            <label className="champ">
              <span>Type de {edition.activite === 'patisserie' ? 'produit' : 'pain'}</span>
              <select value={edition.produitId} onChange={(e) => { setErreur(''); setEdition({ ...edition, produitId: e.target.value }) }}>
                <option value="">— Choisir —</option>
                {typesPain.map((p) => <option key={p.id} value={p.id}>{p.nom} · {formatFCFA(p.prix)}</option>)}
                {edition.produitId && !typesPain.some((p) => p.id === edition.produitId) && (
                  <option value={edition.produitId}>{nomChoisi} · {formatFCFA(prixChoisi || 0)}</option>
                )}
              </select>
            </label>
            {calculPains && (
              <p className="aide calcul-pains">
                {formatNombre(parseInt(edition.montant, 10) || 0)} ÷ {formatNombre(prixChoisi)} FCFA = <strong>{formatNombre(calculPains.nombre)} {nomChoisi}</strong>
                {calculPains.reste > 0 && <> · reste {formatFCFA(calculPains.reste)}</>}
              </p>
            )}
            <label className="champ">
              <span>Date de début</span>
              <input type="date" value={edition.debut} onChange={(e) => setEdition({ ...edition, debut: e.target.value })} />
            </label>
            <p className="aide">Pas de date de fin : l’abonnement se termine quand tous les pains sont pris, même si l’abonné saute des jours.</p>
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>
    </>
  )
}
