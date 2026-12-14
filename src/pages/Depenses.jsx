import { AFFECTATIONS_DEPENSE, activiteDepense, libelleAffectation, motArticle } from '../lib/activite'
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowDownRight, ArrowUpRight, Banknote, CalendarDays, ChevronLeft, Lock, CircleCheck, CircleDashed, CircleDot, Download, TriangleAlert, ChevronRight, Paperclip, Pencil, Plus, Receipt, Scale, ShoppingCart, Trash2, Wallet,
} from 'lucide-react'
import { PREMIER_MOIS, ajouterMois, aujourdhui, bornesPeriode, formatDateFr, formatDateLongue, formatFCFA, formatMois, formatNombre, formatPourcent } from '../lib/format'
import { calculerInventaire } from '../lib/inventaire'
import {
  STATUTS_DEPENSE, articlesDe, avecArticles, cocherArticle, depensesParJour, depensesPeriode, montantPaye, normaliserArticle, repartitionParArticle, resteAAcheter, statutDepense, suggestionsArticles, totalDepenses, totalPrevu, toutCocher,
} from '../lib/depenses'
import { nouvelId, useStatutSynchro } from '../lib/store'
import { attendFacture, facturesParDepense, facturesVue } from '../lib/factures'
import { estCloture } from '../lib/cloture'
import EtatCloture from '../components/EtatCloture'
import { Badge, Carte, EnTetePage, Kpi, Modale, Vide } from '../components/ui'
import { demander } from '../lib/confirmation'
import { DetailFacture, FormFacture, ListeFactures } from '../components/Factures'

const NOM_PAR_DEFAUT = 'Courses'
const ligneVide = () => ({ id: nouvelId(), nom: '', montant: '', achete: true })
const VIDE = { plusieurs: false, articles: [], date: '', article: '', quantite: '', montant: '', statut: 'achete', paye: '' }
const ICONES_STATUT = { 'a-acheter': CircleDashed, partiel: CircleDot, achete: CircleCheck }

// Achat de plusieurs articles : une case par article, cochée quand il est acheté
function ArticlesDepense({ d, verrou, onCocher }) {
  const articles = articlesDe(d)
  const coches = articles.filter((a) => a.achete).length
  return (
    <fieldset className="articles-depense" disabled={verrou}>
      <legend>{coches} article{coches > 1 ? 's' : ''} sur {articles.length} acheté{coches > 1 ? 's' : ''}</legend>
      <ul>
        {articles.map((a) => (
          <li key={a.id}>
            <label>
              <input type="checkbox" checked={!!a.achete} onChange={(e) => onCocher(a.id, e.target.checked)} />
              <span>{a.nom}</span>
              <span className="num">{formatFCFA(a.montant)}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}

// Statut d'une dépense : badge, et pour un achat partiel la somme payée et le reste
function StatutDepense({ d }) {
  const s = STATUTS_DEPENSE.find((x) => x.id === statutDepense(d))
  return (
    <div className="statut-depense">
      <Badge ton={s.ton} icone={ICONES_STATUT[s.id]}>{s.libelle}</Badge>
      {s.id === 'partiel' && (
        <small className="discret">Payé {formatFCFA(montantPaye(d))} · reste {formatFCFA(resteAAcheter(d))}</small>
      )}
    </div>
  )
}

// Total des lignes du formulaire : déjà acheté et reste
function TotauxArticles({ articles }) {
  const somme = (l) => l.reduce((t, a) => t + (parseInt(a.montant, 10) || 0), 0)
  const paye = somme(articles.filter((a) => a.achete))
  const total = somme(articles)
  return (
    <dl className="totaux-articles">
      <div><dt>Déjà acheté</dt><dd className="texte-succes">{formatFCFA(paye)}</dd></div>
      <div><dt>Reste à acheter</dt><dd>{formatFCFA(total - paye)}</dd></div>
      <div><dt>Total</dt><dd>{formatFCFA(total)}</dd></div>
    </dl>
  )
}

function Evolution({ actuel, precedent, premierMois }) {
  if (premierMois) return <span className="discret">Premier mois d’activité</span>
  if (!precedent) return <span className="discret">Pas de dépense le mois précédent</span>
  const ecart = (actuel - precedent) / precedent
  const hausse = ecart >= 0
  // Pour des dépenses, une hausse est défavorable
  return (
    <>
      <Badge ton={hausse ? 'danger' : 'succes'} icone={hausse ? ArrowUpRight : ArrowDownRight}>
        {hausse ? '+' : ''}{Math.round(ecart * 100)} %
      </Badge>
      <span className="discret">vs mois précédent</span>
    </>
  )
}

// Dépenses mensuelles : farine, améliorants, sel, sucre, charges…
export default function Depenses({ donnees, setDonnees }) {
  const jour = aujourdhui()
  // Vue d'une activité : seulement ses dépenses ; vue « Tout » : toutes, y compris les communes
  const vueTout = !donnees.activite || donnees.activite === 'tout'
  const affectationParDefaut = vueTout ? 'boulangerie' : donnees.activite
  const [mois, setMois] = useState(jour.slice(0, 8) + '01')
  const [edition, setEdition] = useState(null)
  const [erreur, setErreur] = useState('')
  // Affichage du détail : regroupé par jour (par défaut) ou liste simple ; mémorisé
  const [affichage, setAffichage] = useState(() => localStorage.getItem('depenses-affichage') || 'jour')
  const choisirAffichage = (a) => { setAffichage(a); localStorage.setItem('depenses-affichage', a) }

  const estMoisCourant = mois === jour.slice(0, 8) + '01'
  const { debut, fin } = bornesPeriode('mois', mois)
  const precedent = bornesPeriode('mois', ajouterMois(mois, -1))

  const { liste, total, prevu, aAcheter, partiels, totalPrecedent, ventes, repartition, parJour } = useMemo(() => {
    const l = depensesPeriode(donnees, debut, fin).sort((a, b) => b.date.localeCompare(a.date))
    return {
      liste: l,
      // total = sommes payées ; prevu = toutes les sommes prévues
      total: totalDepenses(l),
      prevu: totalPrevu(l),
      aAcheter: l.filter((d) => statutDepense(d) === 'a-acheter').length,
      partiels: l.filter((d) => statutDepense(d) === 'partiel').length,
      totalPrecedent: totalDepenses(depensesPeriode(donnees, precedent.debut, precedent.fin)),
      ventes: calculerInventaire(donnees, debut, fin).total.montant,
      repartition: repartitionParArticle(l),
      parJour: depensesParJour(l),
    }
  }, [donnees, debut, fin, precedent.debut, precedent.fin])

  const resultat = ventes - total

  // Factures : onglet, achats du mois sans facture, fenêtre ouverte
  const [onglet, setOnglet] = useState('achats')
  const [seulementSans, setSeulementSans] = useState(false)
  const [fenetreFacture, setFenetreFacture] = useState(null) // { mode: 'voir' | 'form', id?, depense? }
  const fermerFacture = useCallback(() => setFenetreFacture(null), [])
  const factureDe = useMemo(() => facturesParDepense(donnees), [donnees])
  const factureOuverte = fenetreFacture?.id ? (donnees.factures || []).find((f) => f.id === fenetreFacture.id) : null
  const sansFacture = liste.filter((d) => attendFacture(d) && !factureDe.has(d.id))
  const filtreSans = seulementSans && sansFacture.length > 0
  const affichees = filtreSans ? sansFacture : liste
  const joursAffiches = filtreSans ? depensesParJour(sansFacture) : parJour
  // L'API en ligne n'est pas encore à jour : une facture saisie maintenant serait refusée
  const facturesPossibles = useStatutSynchro().factures !== false
  // Jours clôturés ayant des dépenses : elles ne peuvent être modifiées qu'après réouverture
  const joursClotures = parJour.filter((j) => estCloture(donnees, j.date)).map((j) => j.date)
  const [generation, setGeneration] = useState(false)
  const [erreurPDF, setErreurPDF] = useState(false)

  // Préchargement du module PDF
  useEffect(() => {
    import('../lib/pdfDepenses').catch(() => {})
  }, [])

  async function telechargerPDF() {
    setGeneration(true)
    setErreurPDF(false)
    try {
      const { telechargerPDFDepenses } = await import('../lib/pdfDepenses')
      telechargerPDFDepenses({
        nomBoulangerie: donnees.parametres.nomBoulangerie,
        adresse: donnees.parametres.adresse,
        telephone: donnees.parametres.telephone,
        mois,
        // Somme payée ; le statut est précisé quand la dépense n'est pas entièrement achetée
        // Même ordre que la page : du plus récent au plus ancien
        depenses: liste.map((x) => {
          const f = factureDe.get(x.id)
          const d = f ? { ...x, facture: f.numero ? `${f.reference}\nn° ${f.numero}` : f.reference } : x
          const s = statutDepense(d)
          if (s === 'achete') return d
          // Plusieurs articles : le détail est imprimé sous la ligne
          if (articlesDe(d)) return { ...d, montant: montantPaye(d) }
          const detail = s === 'partiel' ? `acheté(e) partiellement, prévu ${formatNombre(d.montant)}` : `à acheter, prévu ${formatNombre(d.montant)}`
          return { ...d, article: `${d.article} (${detail})`, montant: montantPaye(d) }
        }),
        totalPrevu: totalPrevu(liste),
        repartition,
        ventes,
        totalPrecedent,
      })
    } catch (e) {
      console.error('Génération du PDF impossible', e)
      setErreurPDF(true)
    } finally {
      setGeneration(false)
    }
  }
  const suggestions = useMemo(() => suggestionsArticles(donnees), [donnees])

  function ouvrir(d) {
    setErreur('')
    setEdition(
      d
        ? {
            id: d.id, date: d.date, article: d.article, quantite: d.quantite || '', montant: String(d.montant),
            statut: statutDepense(d), paye: statutDepense(d) === 'partiel' ? String(montantPaye(d)) : '',
            activite: activiteDepense(d),
            plusieurs: !!articlesDe(d), articles: (articlesDe(d) || []).map((a) => ({ ...a, montant: String(a.montant) })),
          }
        : { ...VIDE, activite: affectationParDefaut, date: estMoisCourant ? jour : debut },
    )
  }
  const fermer = useCallback(() => setEdition(null), [setEdition])

  // Statut et somme payée d'une dépense (paye seulement si partiel)
  const avecStatut = (x, statut, paye) => {
    const suivant = { ...x, statut }
    delete suivant.articles // dépense d'un seul article
    if (statut === 'partiel') suivant.paye = paye
    else delete suivant.paye
    return suivant
  }

  // Formulaire : un seul article, ou plusieurs articles à cocher
  function choisirPlusieurs(plusieurs) {
    if (plusieurs === !!edition.plusieurs) return
    setErreur('')
    if (!plusieurs) {
      const total = lignesRemplies(edition.articles).reduce((t, a) => t + (parseInt(a.montant, 10) || 0), 0)
      return setEdition({ ...edition, plusieurs, montant: total ? String(total) : edition.montant })
    }
    // L'article déjà tapé devient la première ligne
    const premiere = edition.article.trim() && !edition.articles.length
      ? [{ ...ligneVide(), nom: [edition.article.trim(), edition.quantite.trim()].filter(Boolean).join(' · '), montant: edition.montant, achete: edition.statut === 'achete' }]
      : edition.articles
    setEdition({ ...edition, plusieurs, article: premiere === edition.articles ? edition.article : '', articles: [...premiere, ...(premiere.length < 2 ? [ligneVide()] : [])] })
  }
  const lignesRemplies = (l) => l.filter((a) => a.nom.trim() || a.montant !== '')
  const majLigne = (id, champs) => setEdition((x) => ({ ...x, articles: x.articles.map((a) => (a.id === id ? { ...a, ...champs } : a)) }))

  function enregistrerPlusieurs(continuer) {
    if (!edition.date) return setErreur('Indiquez la date de la dépense.')
    const lignes = lignesRemplies(edition.articles).map((a) => ({ id: a.id, nom: normaliserArticle(a.nom), montant: Number(a.montant), achete: !!a.achete }))
    if (!lignes.length) return setErreur('Ajoutez au moins un article.')
    const sansNom = lignes.findIndex((a) => !a.nom)
    if (sansNom >= 0) return setErreur(`Indiquez le nom de l’article à ${formatFCFA(lignes[sansNom].montant)}.`)
    const sansSomme = lignes.find((a) => !Number.isInteger(a.montant) || a.montant <= 0)
    if (sansSomme) return setErreur(`Indiquez la somme pour « ${sansSomme.nom} » (FCFA). Si elle n’est pas connue, mettez une estimation.`)
    const valeurs = { date: edition.date, article: normaliserArticle(edition.article) || NOM_PAR_DEFAUT, activite: edition.activite || 'boulangerie' }
    setDonnees((d) => ({
      ...d,
      depenses: edition.id
        ? (d.depenses || []).map((x) => (x.id === edition.id ? avecArticles({ ...x, ...valeurs, quantite: '' }, lignes) : x))
        : [...(d.depenses || []), avecArticles({ id: nouvelId(), ...valeurs, quantite: '' }, lignes)],
    }))
    if (!continuer) return fermer()
    setErreur('')
    setEdition({ ...VIDE, plusieurs: true, articles: [ligneVide(), ligneVide()], activite: edition.activite, date: edition.date })
  }

  function enregistrer(e, continuer = false) {
    e.preventDefault()
    if (edition.plusieurs) return enregistrerPlusieurs(continuer)
    const article = normaliserArticle(edition.article)
    const montant = parseInt(edition.montant, 10)
    if (!edition.date) return setErreur('Indiquez la date de la dépense.')
    if (!article) return setErreur('Indiquez l’article ou la nature de la dépense.')
    if (!Number.isInteger(montant) || montant <= 0) return setErreur('La somme doit être un nombre entier positif (FCFA).')
    let statut = edition.statut
    let paye
    if (statut === 'partiel') {
      paye = parseInt(edition.paye, 10)
      if (!Number.isInteger(paye) || paye <= 0) return setErreur('Indiquez la somme déjà payée (FCFA).')
      if (paye >= montant) statut = 'achete' // tout est payé
    }
    const valeurs = { date: edition.date, article, quantite: edition.quantite.trim(), montant, activite: edition.activite || 'boulangerie' }
    setDonnees((d) => ({
      ...d,
      depenses: edition.id
        ? (d.depenses || []).map((x) => (x.id === edition.id ? avecStatut({ ...x, ...valeurs }, statut, paye) : x))
        : [...(d.depenses || []), avecStatut({ id: nouvelId(), ...valeurs }, statut, paye)],
    }))
    if (continuer) {
      setErreur('')
      setEdition({ ...VIDE, activite: edition.activite, date: edition.date })
    } else {
      fermer()
    }
  }

  // Boutons d'action : « Acheté(e) » et « Partiellement »
  function marquerAchete(d) {
    setDonnees((x) => ({ ...x, depenses: (x.depenses || []).map((y) => (y.id === d.id ? (articlesDe(y) ? toutCocher(y) : avecStatut(y, 'achete')) : y)) }))
  }
  function cocher(d, articleId, achete) {
    setDonnees((x) => ({ ...x, depenses: (x.depenses || []).map((y) => (y.id === d.id ? cocherArticle(y, articleId, achete) : y)) }))
  }
  const [partiel, setPartiel] = useState(null) // { d, paye }
  const [erreurPartiel, setErreurPartiel] = useState('')
  const fermerPartiel = useCallback(() => setPartiel(null), [setPartiel])
  function ouvrirPartiel(d) {
    setErreurPartiel('')
    setPartiel({ d, paye: statutDepense(d) === 'partiel' ? String(montantPaye(d)) : '' })
  }
  function enregistrerPartiel(e) {
    e.preventDefault()
    const paye = parseInt(partiel.paye, 10)
    if (!Number.isInteger(paye) || paye <= 0) return setErreurPartiel('Indiquez la somme déjà payée (FCFA).')
    const statut = paye >= partiel.d.montant ? 'achete' : 'partiel'
    setDonnees((x) => ({ ...x, depenses: (x.depenses || []).map((y) => (y.id === partiel.d.id ? avecStatut(y, statut, paye) : y)) }))
    fermerPartiel()
  }

  async function supprimer(d) {
    if (!(await demander({ titre: 'Supprimer la dépense', message: `Supprimer la dépense « ${d.article} » de ${formatFCFA(d.montant)} ?`, details: factureDe.has(d.id) ? `La facture ${factureDe.get(d.id).reference} est gardée : elle signalera que cet achat a été supprimé.` : null, confirmer: 'Supprimer', danger: true }))) return
    setDonnees((x) => ({ ...x, depenses: (x.depenses || []).filter((y) => y.id !== d.id) }))
  }

  return (
    <>
      <EnTetePage titre="Dépenses" sousTitre="Achats de matières premières et charges, mois par mois">
        <div className="navigateur-date">
          <button className="btn-icone" onClick={() => setMois(ajouterMois(mois, -1))} disabled={mois <= PREMIER_MOIS} aria-label="Mois précédent">
            <ChevronLeft size={18} />
          </button>
          <span className="mois-courant">{formatMois(mois)}</span>
          <button className="btn-icone" onClick={() => setMois(ajouterMois(mois, 1))} disabled={estMoisCourant} aria-label="Mois suivant">
            <ChevronRight size={18} />
          </button>
        </div>
        <button className="btn btn-secondaire" onClick={telechargerPDF} disabled={generation}>
          <Download size={16} /> Télécharger le PDF
        </button>
        <button className="btn btn-principal" onClick={() => ouvrir(null)}>
          <Plus size={16} /> Nouvelle dépense
        </button>
      </EnTetePage>

      {erreurPDF && (
        <div className="alerte alerte-danger" role="alert">
          <TriangleAlert size={18} />
          <div>
            <strong>Le PDF n’a pas pu être généré</strong>
            <p>Rechargez la page (Ctrl + F5 sur ordinateur) puis réessayez.</p>
          </div>
        </div>
      )}

      <div className="grille-kpi">
        <Kpi accent libelle="Dépenses du mois" valeur={formatNombre(total)} unite="FCFA" icone={Wallet}
          detail={<Evolution actuel={total} precedent={totalPrecedent} premierMois={mois <= PREMIER_MOIS} />} />
        <Kpi libelle="Ventes du mois" valeur={formatNombre(ventes)} unite="FCFA" icone={Banknote}
          detail={<span className="discret">Chiffre d’affaires des {motArticle(donnees)}s</span>} />
        <Kpi libelle="Résultat" valeur={`${resultat > 0 ? '+' : ''}${formatNombre(resultat)}`} unite="FCFA" icone={Scale}
          detail={
            <Badge ton={resultat >= 0 ? 'succes' : 'danger'}>{resultat >= 0 ? 'Bénéfice' : 'Déficit'}</Badge>
          } />
        <Kpi libelle="Achats enregistrés" valeur={formatNombre(liste.length)} icone={ShoppingCart}
          detail={
            <span className="discret">
              {aAcheter + partiels > 0
                ? [aAcheter > 0 && `${aAcheter} à acheter`, partiels > 0 && `${partiels} partiellement`].filter(Boolean).join(' · ') + ` · reste ${formatFCFA(prevu - total)}`
                : `${repartition.length} article${repartition.length > 1 ? 's' : ''} différent${repartition.length > 1 ? 's' : ''}`}
            </span>
          } />
      </div>

      <div className="segment onglets-depenses" role="tablist" aria-label="Achats ou factures">
        <button type="button" role="tab" aria-selected={onglet === 'achats'} onClick={() => setOnglet('achats')}>Achats</button>
        <button type="button" role="tab" aria-selected={onglet === 'factures'} onClick={() => setOnglet('factures')}>Factures ({facturesVue(donnees).length})</button>
      </div>

      {!facturesPossibles && (
        <div className="alerte alerte-avertissement" role="status">
          <TriangleAlert size={18} />
          <div>
            <strong>Factures indisponibles pour l’instant</strong>
            <p>Le serveur n’est pas encore à jour. Rechargez la page quand la mise à jour de l’API est terminée.</p>
          </div>
        </div>
      )}

      {onglet === 'factures' && (
        <ListeFactures donnees={donnees} debut={debut} fin={fin} ajoutPossible={facturesPossibles}
          onOuvrir={(f) => setFenetreFacture({ mode: 'voir', id: f.id })} onAjouter={() => setFenetreFacture({ mode: 'form' })} />
      )}

      {onglet === 'achats' && <div className="grille-dashboard">
        <section className="carte">
          <div className="carte-entete">
            <div>
              <h2>Détail des dépenses</h2>
              <p>{formatMois(mois)} · {liste.length} achat{liste.length > 1 ? 's' : ''}{parJour.length > 0 && ` sur ${parJour.length} jour${parJour.length > 1 ? 's' : ''}`}</p>
            </div>
            {liste.length > 0 && (
              <div className="outils-depenses">
              {sansFacture.length > 0 && (
                <button type="button" className={`puce${filtreSans ? ' active' : ''}`} aria-pressed={filtreSans} onClick={() => setSeulementSans(!filtreSans)}>Sans facture ({sansFacture.length})</button>
              )}
              <div className="segment" role="tablist" aria-label="Affichage des dépenses">
                <button type="button" role="tab" aria-selected={affichage === 'jour'} onClick={() => choisirAffichage('jour')}>Par jour</button>
                <button type="button" role="tab" aria-selected={affichage === 'liste'} onClick={() => choisirAffichage('liste')}>Liste</button>
              </div>
              </div>
            )}
          </div>
          {joursClotures.length > 0 && (
            <div className="clotures-depenses">
              {joursClotures.map((date) => (
                <EtatCloture key={date} donnees={donnees} setDonnees={setDonnees} date={date} avecDate
                  texte="Ses dépenses sont verrouillées : rouvrez la journée pour les modifier ou les supprimer, puis clôturez-la de nouveau." />
              ))}
            </div>
          )}
          {liste.length === 0 ? (
            <Vide
              icone={Receipt}
              titre="Aucune dépense ce mois-ci"
              texte="Enregistrez vos achats (farine, améliorant, sel, sucre…) pour suivre vos coûts."
              action={<button className="btn btn-principal" onClick={() => ouvrir(null)}><Plus size={16} /> Ajouter une dépense</button>}
            />
          ) : (
            <div className="tableau-conteneur">
              <table className="tableau tableau-produits tableau-depenses">
                <thead>
                  <tr>
                    <th>Article</th>
                    {affichage === 'liste' && <th>Date</th>}
                    <th>Quantité</th>
                    <th>Statut</th>
                    <th>Facture</th>
                    <th className="num">Somme</th>
                    <th className="col-actions"><span className="visuellement-cache">Actions</span></th>
                  </tr>
                </thead>
                {(affichage === 'jour' ? joursAffiches : [{ date: null, depenses: affichees }]).map((j) => (
                <tbody key={j.date || 'liste'} className={j.date ? 'groupe-jour' : undefined}>
                  {j.date && (
                    <tr className="entete-jour">
                      <td colSpan={6}>
                        <div className="entete-jour-contenu">
                          <span className="entete-jour-date">
                            <CalendarDays size={15} aria-hidden="true" /> {formatDateLongue(j.date)}
                            <small>{j.depenses.length} achat{j.depenses.length > 1 ? 's' : ''}</small>
                            {joursClotures.includes(j.date) && <Badge icone={Lock}>Clôturée</Badge>}
                          </span>
                          <span className="entete-jour-total">
                            {formatFCFA(j.paye)}
                            {j.prevu > j.paye && <small>prévu {formatFCFA(j.prevu)}</small>}
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}
                  {j.depenses.map((d) => (
                    <Fragment key={d.id}>
                    <tr className={vueTout && activiteDepense(d) === 'patisserie' ? 'ligne-patisserie' : undefined}>
                      <td className="col-produit">
                        <div className="cellule-produit">
                          <span className="avatar-produit" aria-hidden="true">{d.article.charAt(0).toUpperCase()}</span>
                          <span className="nom">{d.article}</span>
                          {vueTout && <span className={`pastille-categorie pastille-${activiteDepense(d)}`}>{libelleAffectation(activiteDepense(d))}</span>}
                        </div>
                      </td>
                      {affichage === 'liste' && <td data-label="Date">{formatDateFr(d.date)}</td>}
                      <td data-label="Quantité">{d.quantite || <span className="discret">—</span>}</td>
                      <td data-label="Statut">
                        <StatutDepense d={d} />
                        {statutDepense(d) !== 'achete' && (
                          <span className="actions-statut">
                            <button className="btn btn-compact btn-achete" onClick={() => marquerAchete(d)} title="Marquer comme acheté(e) en totalité">
                              <CircleCheck size={14} /> {articlesDe(d) ? 'Tout acheté' : 'Acheté(e)'}
                            </button>
                            {!articlesDe(d) && <button className="btn btn-compact btn-secondaire" onClick={() => ouvrirPartiel(d)} title="Noter la somme déjà payée">
                              <CircleDot size={14} /> Partiellement
                            </button>}
                          </span>
                        )}
                      </td>
                      <td data-label="Facture">
                        {factureDe.has(d.id) ? (
                          <button type="button" className="btn-lien lien-facture" onClick={() => setFenetreFacture({ mode: 'voir', id: factureDe.get(d.id).id })} aria-label={`Voir la facture ${factureDe.get(d.id).reference}`}>
                            <Paperclip size={14} /> {factureDe.get(d.id).reference}
                          </button>
                        ) : attendFacture(d) ? (
                          <button type="button" className="btn-lien lien-facture discret" disabled={!facturesPossibles} onClick={() => setFenetreFacture({ mode: 'form', depense: d })} aria-label={`Ajouter la facture de ${d.article}`}>
                            <Plus size={14} /> Ajouter
                          </button>
                        ) : <span className="discret">—</span>}
                      </td>
                      <td className="num fort" data-label="Somme">{formatFCFA(d.montant)}</td>
                      <td className="col-actions">
                        <button className="btn-icone" title="Modifier" aria-label={`Modifier ${d.article}`} onClick={() => ouvrir(d)}>
                          <Pencil size={16} />
                        </button>
                        <button className="btn-icone" title="Supprimer" aria-label={`Supprimer ${d.article}`} onClick={() => supprimer(d)}>
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                    {articlesDe(d) && (
                      <tr className="ligne-articles">
                        <td colSpan={affichage === 'liste' ? 7 : 6}>
                          <ArticlesDepense d={d} verrou={estCloture(donnees, d.date)} onCocher={(id, v) => cocher(d, id, v)} />
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  ))}
                </tbody>
                ))}
                {!filtreSans && <tfoot>
                  <tr className="total-paye">
                    <td colSpan={affichage === 'liste' ? 5 : 4}>Total payé</td>
                    <td className="num texte-succes">{formatFCFA(total)}</td>
                    <td className="masque-mobile"></td>
                  </tr>
                  <tr className="total-prevu">
                    <td colSpan={affichage === 'liste' ? 5 : 4}>Total prévu{prevu > total ? ` (reste à acheter ${formatFCFA(prevu - total)})` : ''}</td>
                    <td className="num">{formatFCFA(prevu)}</td>
                    <td className="masque-mobile"></td>
                  </tr>
                </tfoot>}
              </table>
            </div>
          )}
        </section>

        <div className="colonne-cartes">
        <Carte titre="Répartition par article" sousTitre="Part de chaque article dans les dépenses du mois">
          {repartition.length === 0 ? (
            <p className="discret">Aucune dépense à répartir.</p>
          ) : (
            <ul className="liste-produits-jour">
              {repartition.map((g) => (
                <li key={g.article}>
                  <div className="ligne-produit-jour">
                    <span className="nom">{g.article}</span>
                    <span className="montant">{formatFCFA(g.montant)}</span>
                  </div>
                  <div className="progression" aria-hidden="true">
                    <span style={{ width: `${(g.montant / total) * 100}%` }} />
                  </div>
                  <div className="ligne-produit-jour discret">
                    <span>{g.achats} achat{g.achats > 1 ? 's' : ''}</span>
                    <span>{formatPourcent(g.montant / total)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Carte>

        <Carte titre="Répartition par jour" sousTitre="Somme payée chaque jour du mois">
          {parJour.every((j) => j.paye <= 0) ? (
            <p className="discret">Aucune dépense payée ce mois-ci.</p>
          ) : (
            <ul className="liste-produits-jour">
              {parJour.filter((j) => j.paye > 0).map((j) => (
                <li key={j.date}>
                  <div className="ligne-produit-jour">
                    <span className="nom">{formatDateLongue(j.date)}</span>
                    <span className="montant">{formatFCFA(j.paye)}</span>
                  </div>
                  <div className="progression" aria-hidden="true">
                    <span style={{ width: `${(j.paye / total) * 100}%` }} />
                  </div>
                  <div className="ligne-produit-jour discret">
                    <span>{j.depenses.length} achat{j.depenses.length > 1 ? 's' : ''}</span>
                    <span>{formatPourcent(j.paye / total)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Carte>
        </div>
      </div>}

      {fenetreFacture?.mode === 'voir' && factureOuverte && (
        <DetailFacture donnees={donnees} setDonnees={setDonnees} facture={factureOuverte} onFermer={fermerFacture}
          onModifier={() => setFenetreFacture({ mode: 'form', id: factureOuverte.id })} />
      )}
      {fenetreFacture?.mode === 'form' && (
        <FormFacture donnees={donnees} setDonnees={setDonnees} facture={factureOuverte} depense={fenetreFacture.depense}
          onFermer={() => setFenetreFacture(factureOuverte ? { mode: 'voir', id: factureOuverte.id } : null)} />
      )}

      <Modale
        ouverte={!!edition}
        titre={edition?.id ? 'Modifier la dépense' : 'Nouvelle dépense'}
        onFermer={fermer}
        pied={
          <>
            <button className="btn btn-secondaire" onClick={fermer}>Annuler</button>
            {!edition?.id && (
              <button className="btn btn-secondaire" onClick={(e) => enregistrer(e, true)}>Enregistrer et ajouter</button>
            )}
            <button className="btn btn-principal" type="submit" form="form-depense">
              {edition?.id ? 'Enregistrer' : 'Ajouter la dépense'}
            </button>
          </>
        }
      >
        {edition && (
          <form id="form-depense" className="formulaire" onSubmit={enregistrer}>
            <div className="segment" role="tablist" aria-label="Nombre d’articles">
              <button type="button" role="tab" aria-selected={!edition.plusieurs} onClick={() => choisirPlusieurs(false)}>Un seul article</button>
              <button type="button" role="tab" aria-selected={!!edition.plusieurs} onClick={() => choisirPlusieurs(true)}>Plusieurs articles</button>
            </div>
            <datalist id="articles-depense">
              {suggestions.map((a) => <option key={a} value={a} />)}
            </datalist>
            {edition.plusieurs && <>
              <div className="champs-2">
                <label className="champ">
                  <span>Nom de l’achat <em className="facultatif">facultatif</em></span>
                  <input value={edition.article} maxLength={100} onChange={(e) => setEdition({ ...edition, article: e.target.value })} placeholder={NOM_PAR_DEFAUT} />
                </label>
                <label className="champ">
                  <span>Date</span>
                  <input type="date" value={edition.date} max={jour} onChange={(e) => setEdition({ ...edition, date: e.target.value })} />
                </label>
              </div>
              <fieldset className="saisie-articles">
                <legend>Articles</legend>
                <p className="aide">Cochez ceux qui sont déjà achetés.</p>
                <ul>
                  {edition.articles.map((a, i) => (
                    <li key={a.id}>
                      <label className="case-achete" title="Déjà acheté">
                        <input type="checkbox" checked={a.achete} onChange={(e) => majLigne(a.id, { achete: e.target.checked })} aria-label={`Article ${i + 1} déjà acheté`} />
                      </label>
                      <input list="articles-depense" value={a.nom} maxLength={100} onChange={(e) => majLigne(a.id, { nom: e.target.value })} placeholder="Article" aria-label={`Nom de l’article ${i + 1}`} />
                      <div className="champ-suffixe">
                        <input type="number" inputMode="numeric" min="1" step="1" value={a.montant} onChange={(e) => majLigne(a.id, { montant: e.target.value })} placeholder="Somme" aria-label={`Somme de l’article ${i + 1}`} />
                        <span>FCFA</span>
                      </div>
                      <button type="button" className="btn-icone" aria-label={`Retirer l’article ${i + 1}`} title="Retirer" disabled={edition.articles.length === 1}
                        onClick={() => setEdition((x) => ({ ...x, articles: x.articles.filter((y) => y.id !== a.id) }))}><Trash2 size={16} /></button>
                    </li>
                  ))}
                </ul>
                <button type="button" className="btn btn-compact btn-secondaire" onClick={() => setEdition((x) => ({ ...x, articles: [...x.articles, ligneVide()] }))}><Plus size={14} /> Ajouter un article</button>
                <TotauxArticles articles={edition.articles} />
              </fieldset>
            </>}
            {!edition.plusieurs && <>
            <label className="champ">
              <span>Article</span>
              <input
                autoFocus
                list="articles-depense"
                value={edition.article}
                onChange={(e) => setEdition({ ...edition, article: e.target.value })}
                placeholder="ex. Farine, améliorant, sel, sucre…"
              />
            </label>
            <div className="puces-articles" aria-label="Articles courants">
              {suggestions.slice(0, 8).map((a) => (
                <button type="button" key={a} className={`puce${edition.article === a ? ' active' : ''}`}
                  onClick={() => setEdition({ ...edition, article: a })}>{a}</button>
              ))}
            </div>
            <div className="champs-2">
              <label className="champ">
                <span>Somme</span>
                <div className="champ-suffixe">
                  <input type="number" inputMode="numeric" min="1" step="1" value={edition.montant}
                    onChange={(e) => setEdition({ ...edition, montant: e.target.value })} placeholder="ex. 25000" />
                  <span>FCFA</span>
                </div>
              </label>
              <label className="champ">
                <span>Date</span>
                <input type="date" value={edition.date} max={jour} onChange={(e) => setEdition({ ...edition, date: e.target.value })} />
              </label>
            </div>
            </>}
            <div className="champ">
              <span>Activité</span>
              <div className="segment" role="tablist" aria-label="Activité de la dépense">
                {AFFECTATIONS_DEPENSE.map((a) => (
                  <button type="button" role="tab" key={a.id} aria-selected={edition.activite === a.id}
                    onClick={() => setEdition({ ...edition, activite: a.id })}>{a.libelle}</button>
                ))}
              </div>
              <small className="discret">« Commune » : loyer, électricité… partagés par les deux activités (comptés seulement dans la vue « Tout »).</small>
            </div>
            {!edition.plusieurs && <>
            <div className="champ">
              <span>Statut</span>
              <div className="segment" role="tablist" aria-label="Statut de la dépense">
                {STATUTS_DEPENSE.map((s) => (
                  <button type="button" role="tab" key={s.id} aria-selected={edition.statut === s.id}
                    onClick={() => setEdition({ ...edition, statut: s.id })}>{s.libelle}</button>
                ))}
              </div>
            </div>
            {edition.statut === 'partiel' && (
              <label className="champ">
                <span>Somme déjà payée</span>
                <div className="champ-suffixe">
                  <input type="number" inputMode="numeric" min="1" step="1" value={edition.paye}
                    onChange={(e) => setEdition({ ...edition, paye: e.target.value })} placeholder="ex. 15000" aria-label="Somme déjà payée" />
                  <span>FCFA</span>
                </div>
              </label>
            )}
            <label className="champ">
              <span>Quantité <em className="facultatif">facultatif</em></span>
              <input value={edition.quantite} onChange={(e) => setEdition({ ...edition, quantite: e.target.value })} placeholder="ex. 2 sacs de 50 kg" />
            </label>
            </>}
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>

      <Modale
        ouverte={!!partiel}
        titre="Achat partiel"
        onFermer={fermerPartiel}
        pied={
          <>
            <button className="btn btn-secondaire" onClick={fermerPartiel}>Annuler</button>
            <button className="btn btn-principal" type="submit" form="form-partiel">Enregistrer</button>
          </>
        }
      >
        {partiel && (
          <form id="form-partiel" className="formulaire" onSubmit={enregistrerPartiel}>
            <p>
              <strong>{partiel.d.article}</strong> · somme prévue <strong>{formatFCFA(partiel.d.montant)}</strong>
            </p>
            <label className="champ">
              <span>Somme déjà payée</span>
              <div className="champ-suffixe">
                <input autoFocus type="number" inputMode="numeric" min="1" step="1" value={partiel.paye}
                  onChange={(e) => setPartiel({ ...partiel, paye: e.target.value })} placeholder="ex. 15000" aria-label="Somme déjà payée" />
                <span>FCFA</span>
              </div>
            </label>
            {Number(partiel.paye) > 0 && (
              <p className="aide">
                {Number(partiel.paye) >= partiel.d.montant
                  ? 'Toute la somme est payée : la dépense passera à « Acheté(e) ».'
                  : `Reste à acheter : ${formatFCFA(partiel.d.montant - Number(partiel.paye))}`}
              </p>
            )}
            {erreurPartiel && <p className="message-erreur" role="alert">{erreurPartiel}</p>}
          </form>
        )}
      </Modale>
    </>
  )
}
