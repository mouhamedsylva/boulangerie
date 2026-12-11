import { ACTIVITES, activiteAbonnement, activiteProduit } from '../lib/activite'
import { useCallback, useMemo, useState } from 'react'
import { Archive, Banknote, CalendarClock, Clock, Pencil, Plus, RefreshCw, Search, ShoppingBasket, Trash2, TriangleAlert, Users } from 'lucide-react'
import { aujourdhui, formatDateFr, formatFCFA, formatNombre } from '../lib/format'
import { STATUTS, UNITES, ajouterDuree, etatAbonnement, libelleDuree, nombrePains, painsAbonnement, renouveler, soldeAbonnement } from '../lib/abonnements'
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

const VIDE = { nom: '', montant: '', duree: '30', unite: 'jours', debut: '', produitId: '' }

function JoursRestants({ etat }) {
  const { statut, joursRestants, progression } = etat
  if (statut === 'termine' || statut === 'archive') {
    return <span className="discret">0 jour</span>
  }
  return (
    <div className="compte-a-rebours">
      <span className={statut === 'bientot' ? 'fort texte-avert' : 'fort'}>
        {statut === 'a-venir' ? 'Commence bientôt' : `${joursRestants} jour${joursRestants > 1 ? 's' : ''}`}
      </span>
      <div className="progression progression-fine" aria-hidden="true">
        <span style={{ width: `${(1 - progression) * 100}%` }} className={statut === 'bientot' ? 'avert' : ''} />
      </div>
    </div>
  )
}

// Abonnements clients : nom complet, durée et somme, avec compte à rebours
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
    .sort((x, y) => ordre[x.etat.statut] - ordre[y.etat.statut] || x.etat.joursRestants - y.etat.joursRestants)

  function ouvrir(a) {
    setErreur('')
    setEdition(
      a
        ? { id: a.id, nom: a.nom, montant: String(a.montant), duree: String(a.duree), unite: a.unite, debut: a.debut, activite: activiteAbonnement(a), produitId: a.produitId || '', produitIdInitial: a.produitId, prixPain: a.prixPain, produitNom: a.produitNom }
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

  const dureeSaisie = parseInt(edition?.duree, 10)
  const finPrevue =
    edition && edition.debut && dureeSaisie > 0 ? ajouterDuree(edition.debut, dureeSaisie, edition.unite) : null

  function enregistrer(e) {
    e.preventDefault()
    const nom = edition.nom.trim().replace(/\s+/g, ' ')
    const montant = parseInt(edition.montant, 10)
    const duree = parseInt(edition.duree, 10)
    if (!nom) return setErreur('Indiquez le nom complet de l’abonné.')
    if (!Number.isInteger(montant) || montant <= 0) return setErreur('La somme doit être un nombre entier positif (FCFA).')
    if (!Number.isInteger(duree) || duree <= 0) return setErreur('La durée doit être un nombre entier positif.')
    if (!edition.debut) return setErreur('Indiquez la date de début.')
    if (edition.produitId && montant < prixChoisi) return setErreur(`La somme est inférieure au prix d’un ${nomChoisi} (${formatFCFA(prixChoisi)}).`)
    const valeurs = { nom, montant, duree, unite: edition.unite, debut: edition.debut, fin: finPrevue, activite: edition.activite || 'boulangerie' }
    // Type de pain : on garde le nom et le prix du moment (absent = pas de type choisi)
    Object.assign(valeurs, edition.produitId
      ? { produitId: edition.produitId, produitNom: nomChoisi, prixPain: prixChoisi }
      : { produitId: undefined, produitNom: undefined, prixPain: undefined })
    setDonnees((d) => ({
      ...d,
      abonnements: edition.id
        ? (d.abonnements || []).map((a) => (a.id === edition.id ? { ...a, ...valeurs } : a))
        : [...(d.abonnements || []), { id: nouvelId(), ...valeurs, renouvellements: 0, archive: false }],
    }))
    fermer()
  }

  function modifierAbonnement(id, maj) {
    setDonnees((d) => ({ ...d, abonnements: (d.abonnements || []).map((a) => (a.id === id ? maj(a) : a)) }))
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
        <Kpi libelle="Abonnés en cours" valeur={formatNombre(enCours.length)} icone={Users} />
        <Kpi libelle="Se terminent bientôt" valeur={formatNombre(bientot.length)} icone={Clock}
          detail={<span className="discret">Dans 3 jours ou moins</span>} />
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
            texte={abonnements.length ? 'Aucun abonnement ne correspond à ce filtre.' : 'Ajoutez le premier abonné : nom complet, durée et somme.'}
            action={!abonnements.length && <button className="btn btn-principal" onClick={() => ouvrir(null)}><Plus size={16} /> Nouvel abonnement</button>}
          />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau tableau-produits tableau-abonnements">
              <thead>
                <tr>
                  <th>Abonné</th>
                  <th className="num">Somme</th>
                  <th>Durée</th>
                  <th>Période</th>
                  <th>Jours restants</th>
                  <th>Pains pris</th>
                  <th>Statut</th>
                  <th className="col-actions"><span className="visuellement-cache">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {liste.map(({ a, etat }) => {
                  const s = STATUTS[etat.statut]
                  const solde = soldeAbonnement(a)
                  const enCoursAbo = ['actif', 'bientot', 'a-venir'].includes(etat.statut)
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
                        {painsAbonnement(a) && (
                          <span className="sous-texte discret">{formatNombre(painsAbonnement(a).nombre)} {painsAbonnement(a).nom}</span>
                        )}
                      </td>
                      <td data-label="Durée">{libelleDuree(a)}</td>
                      <td data-label="Période">
                        {formatDateFr(a.debut)} → {formatDateFr(etat.dernierJour)}
                      </td>
                      <td data-label="Jours restants"><JoursRestants etat={etat} /></td>
                      <td data-label="Pains pris">
                        <div className="solde-abonnement">
                          <span className={solde.reste <= 0 ? 'fort texte-danger' : 'fort'}>Reste {formatFCFA(solde.reste)}</span>
                          <div className="progression progression-fine" aria-hidden="true">
                            <span style={{ width: `${Math.min(100, (solde.utilise / Math.max(1, solde.budget)) * 100)}%` }} className={solde.utilise >= solde.budget * 0.8 ? 'avert' : ''} />
                          </div>
                          <span className="sous-texte discret">{formatNombre(solde.pains)}{painsAbonnement(a) ? ` sur ${formatNombre(painsAbonnement(a).nombre)}` : ''} pain{solde.pains > 1 ? 's' : ''} · {formatFCFA(solde.utilise)} sur {formatFCFA(solde.budget)}</span>
                        </div>
                      </td>
                      <td data-label="Statut">
                        <Badge ton={s.ton}>{s.libelle}</Badge>
                        {etat.statut === 'termine' && etat.joursDepuisFin > 0 && (
                          <span className="sous-texte discret">depuis {etat.joursDepuisFin} j</span>
                        )}
                      </td>
                      <td className="col-actions">
                        {enCoursAbo && (
                          <button className="btn-icone" title="Pains pris" aria-label={`Noter les pains pris par ${a.nom}`} onClick={() => setPrisesDe(a.id)}>
                            <ShoppingBasket size={16} />
                          </button>
                        )}
                        <button className="btn-icone" title="Renouveler" aria-label={`Renouveler ${a.nom}`}
                          onClick={() => modifierAbonnement(a.id, (x) => renouveler(x, jour))}>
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
              <span>Type de {edition.activite === 'patisserie' ? 'produit' : 'pain'} <em className="discret">(facultatif)</em></span>
              <select value={edition.produitId} onChange={(e) => setEdition({ ...edition, produitId: e.target.value })}>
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
            <div className="champs-2">
              <label className="champ">
                <span>Durée</span>
                <div className="champ-groupe">
                  <input type="number" inputMode="numeric" min="1" step="1" value={edition.duree}
                    onChange={(e) => setEdition({ ...edition, duree: e.target.value })} />
                  <select value={edition.unite} onChange={(e) => setEdition({ ...edition, unite: e.target.value })} aria-label="Unité de durée">
                    {UNITES.map(([v, , pl]) => <option key={v} value={v}>{pl}</option>)}
                  </select>
                </div>
              </label>
              <label className="champ">
                <span>Date de début</span>
                <input type="date" value={edition.debut} onChange={(e) => setEdition({ ...edition, debut: e.target.value })} />
              </label>
            </div>
            {finPrevue && (
              <p className="aide">
                Dernier jour couvert : <strong>{formatDateFr(etatAbonnement({ debut: edition.debut, fin: finPrevue }).dernierJour)}</strong>
                {' '}· le compteur de jours restants diminue chaque jour.
              </p>
            )}
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>
    </>
  )
}
