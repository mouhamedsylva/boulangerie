import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowDownRight, ArrowUpRight, Banknote, ChevronLeft, Download, TriangleAlert, ChevronRight, Pencil, Plus, Receipt, Scale, ShoppingCart, Trash2, Wallet,
} from 'lucide-react'
import { ajouterMois, aujourdhui, bornesPeriode, formatDateFr, formatFCFA, formatMois, formatNombre, formatPourcent } from '../lib/format'
import { calculerInventaire } from '../lib/inventaire'
import { depensesPeriode, normaliserArticle, repartitionParArticle, suggestionsArticles, totalDepenses } from '../lib/depenses'
import { nouvelId } from '../lib/store'
import { Badge, Carte, EnTetePage, Kpi, Modale, Vide } from '../components/ui'

const VIDE = { date: '', article: '', quantite: '', montant: '' }

function Evolution({ actuel, precedent }) {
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
  const [mois, setMois] = useState(jour.slice(0, 8) + '01')
  const [edition, setEdition] = useState(null)
  const [erreur, setErreur] = useState('')

  const estMoisCourant = mois === jour.slice(0, 8) + '01'
  const { debut, fin } = bornesPeriode('mois', mois)
  const precedent = bornesPeriode('mois', ajouterMois(mois, -1))

  const { liste, total, totalPrecedent, ventes, repartition } = useMemo(() => {
    const l = depensesPeriode(donnees, debut, fin).sort((a, b) => b.date.localeCompare(a.date))
    return {
      liste: l,
      total: totalDepenses(l),
      totalPrecedent: totalDepenses(depensesPeriode(donnees, precedent.debut, precedent.fin)),
      ventes: calculerInventaire(donnees, debut, fin).total.montant,
      repartition: repartitionParArticle(l),
    }
  }, [donnees, debut, fin, precedent.debut, precedent.fin])

  const resultat = ventes - total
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
        depenses: [...liste].sort((a, b) => a.date.localeCompare(b.date)),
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
        ? { id: d.id, date: d.date, article: d.article, quantite: d.quantite || '', montant: String(d.montant) }
        : { ...VIDE, date: estMoisCourant ? jour : debut },
    )
  }
  const fermer = useCallback(() => setEdition(null), [setEdition])

  function enregistrer(e, continuer = false) {
    e.preventDefault()
    const article = normaliserArticle(edition.article)
    const montant = parseInt(edition.montant, 10)
    if (!edition.date) return setErreur('Indiquez la date de la dépense.')
    if (!article) return setErreur('Indiquez l’article ou la nature de la dépense.')
    if (!Number.isInteger(montant) || montant <= 0) return setErreur('La somme doit être un nombre entier positif (FCFA).')
    const valeurs = { date: edition.date, article, quantite: edition.quantite.trim(), montant }
    setDonnees((d) => ({
      ...d,
      depenses: edition.id
        ? (d.depenses || []).map((x) => (x.id === edition.id ? { ...x, ...valeurs } : x))
        : [...(d.depenses || []), { id: nouvelId(), ...valeurs }],
    }))
    if (continuer) {
      setErreur('')
      setEdition({ ...VIDE, date: edition.date })
    } else {
      fermer()
    }
  }

  function supprimer(d) {
    if (!confirm(`Supprimer la dépense « ${d.article} » de ${formatFCFA(d.montant)} ?`)) return
    setDonnees((x) => ({ ...x, depenses: (x.depenses || []).filter((y) => y.id !== d.id) }))
  }

  return (
    <>
      <EnTetePage titre="Dépenses" sousTitre="Achats de matières premières et charges, mois par mois">
        <div className="navigateur-date">
          <button className="btn-icone" onClick={() => setMois(ajouterMois(mois, -1))} aria-label="Mois précédent">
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
          detail={<Evolution actuel={total} precedent={totalPrecedent} />} />
        <Kpi libelle="Ventes du mois" valeur={formatNombre(ventes)} unite="FCFA" icone={Banknote}
          detail={<span className="discret">Chiffre d’affaires des pains</span>} />
        <Kpi libelle="Résultat" valeur={`${resultat > 0 ? '+' : ''}${formatNombre(resultat)}`} unite="FCFA" icone={Scale}
          detail={
            <Badge ton={resultat >= 0 ? 'succes' : 'danger'}>{resultat >= 0 ? 'Bénéfice' : 'Déficit'}</Badge>
          } />
        <Kpi libelle="Achats enregistrés" valeur={formatNombre(liste.length)} icone={ShoppingCart}
          detail={<span className="discret">{repartition.length} article{repartition.length > 1 ? 's' : ''} différent{repartition.length > 1 ? 's' : ''}</span>} />
      </div>

      <div className="grille-dashboard">
        <section className="carte">
          <div className="carte-entete">
            <div>
              <h2>Détail des dépenses</h2>
              <p>{formatMois(mois)} · {liste.length} achat{liste.length > 1 ? 's' : ''}</p>
            </div>
          </div>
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
                    <th>Date</th>
                    <th>Quantité</th>
                    <th className="num">Somme</th>
                    <th className="col-actions"><span className="visuellement-cache">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {liste.map((d) => (
                    <tr key={d.id}>
                      <td className="col-produit">
                        <div className="cellule-produit">
                          <span className="avatar-produit" aria-hidden="true">{d.article.charAt(0).toUpperCase()}</span>
                          <span className="nom">{d.article}</span>
                        </div>
                      </td>
                      <td data-label="Date">{formatDateFr(d.date)}</td>
                      <td data-label="Quantité">{d.quantite || <span className="discret">—</span>}</td>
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
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total du mois</td>
                    <td className="masque-mobile"></td>
                    <td className="masque-mobile"></td>
                    <td className="num">{formatFCFA(total)}</td>
                    <td className="masque-mobile"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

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
      </div>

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
            <label className="champ">
              <span>Article</span>
              <input
                autoFocus
                list="articles-depense"
                value={edition.article}
                onChange={(e) => setEdition({ ...edition, article: e.target.value })}
                placeholder="ex. Farine, améliorant, sel, sucre…"
              />
              <datalist id="articles-depense">
                {suggestions.map((a) => <option key={a} value={a} />)}
              </datalist>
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
            <label className="champ">
              <span>Quantité <em className="facultatif">facultatif</em></span>
              <input value={edition.quantite} onChange={(e) => setEdition({ ...edition, quantite: e.target.value })} placeholder="ex. 2 sacs de 50 kg" />
            </label>
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>
    </>
  )
}
