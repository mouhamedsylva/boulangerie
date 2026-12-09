import { ACTIVITES, activiteDecharge } from '../lib/activite'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CircleCheck, Download, FileSignature, HandCoins, Pencil, Plus, Share2, Trash2, Wallet } from 'lucide-react'
import { PREMIER_JOUR, ajouterJours, aujourdhui, bornesPeriode, formatDateFr, formatFCFA, formatNombre } from '../lib/format'
import { dechargesTriees, enLettres, estSignee, numeroDecharge, sommesPeriode, totauxDecharges } from '../lib/decharges'
import { nouvelId } from '../lib/store'
import { Badge, EnTetePage, Kpi, Modale, Vide } from '../components/ui'
import Signature from '../components/Signature'

const nombre = (v) => (v === '' || v == null ? null : Math.max(0, parseInt(v, 10) || 0))

// Décharges : sommes remises au propriétaire pour une période, avec date et signature
export default function Decharges({ donnees, setDonnees }) {
  const [edition, setEdition] = useState(null)
  // Activité proposée : celle de la vue (Boulangerie en vue « Tout »)
  const activiteParDefaut = donnees.activite === 'patisserie' ? 'patisserie' : 'boulangerie'
  const [erreur, setErreur] = useState('')
  const [suppression, setSuppression] = useState(null)
  const [erreurPDF, setErreurPDF] = useState(false)
  const liste = dechargesTriees(donnees)
  const tous = totauxDecharges(liste)
  const mois = bornesPeriode('mois', aujourdhui())
  const duMois = totauxDecharges(liste.filter((d) => d.date >= mois.debut && d.date <= mois.fin))

  useEffect(() => {
    import('../lib/pdfDecharge').catch(() => {})
  }, [])

  function nouvelle() {
    const derniere = liste[0]
    const debut = derniere ? ajouterJours(derniere.fin, 1) : PREMIER_JOUR
    setErreur('')
    setEdition({
      debut: debut > aujourdhui() ? aujourdhui() : debut,
      fin: aujourdhui(),
      date: aujourdhui(),
      total: '',
      montant: '',
      reste: '',
      resteModifie: false,
      proprietaire: derniere?.proprietaire || '',
      remisPar: derniere?.remisPar || '',
      note: '',
      signature: '',
      activite: activiteParDefaut,
    })
  }
  function modifier(d) {
    setErreur('')
    setEdition({
      ...d,
      total: String(d.total),
      montant: String(d.montant),
      reste: d.reste == null ? '' : String(d.reste),
      resteModifie: d.reste != null && d.reste !== d.total - d.montant,
      proprietaire: d.proprietaire || '',
      remisPar: d.remisPar || '',
      note: d.note || '',
      signature: d.signature || '',
      activite: activiteDecharge(d),
    })
  }
  const fermer = useCallback(() => setEdition(null), [])
  const fermerSuppression = useCallback(() => setSuppression(null), [])

  // Reste en caisse proposé = somme totale − somme remise (modifiable : simple note)
  const total = nombre(edition?.total)
  const montant = nombre(edition?.montant)
  const resteAuto = total != null && montant != null ? Math.max(0, total - montant) : null
  const reste = edition?.resteModifie ? nombre(edition.reste) : resteAuto
  const suggestions = useMemo(
    () => (edition ? sommesPeriode(donnees, edition.debut, edition.fin) : []),
    [donnees, edition?.debut, edition?.fin], // eslint-disable-line react-hooks/exhaustive-deps
  )

  function enregistrer(e) {
    e.preventDefault()
    const x = edition
    if (!x.debut || !x.fin || x.fin < x.debut) return setErreur('Vérifiez la période : la date de fin doit être après la date de début.')
    if (total == null) return setErreur('Indiquez la somme totale de la période.')
    if (montant == null) return setErreur('Indiquez la somme remise au propriétaire.')
    if (!x.date) return setErreur('Indiquez la date de remise.')
    const valeurs = {
      debut: x.debut,
      fin: x.fin,
      date: x.date,
      total,
      montant,
      reste,
      proprietaire: x.proprietaire.trim() || undefined,
      remisPar: x.remisPar.trim() || undefined,
      note: x.note.trim() || undefined,
      signature: x.signature || null,
      activite: x.activite || 'boulangerie',
    }
    setDonnees((d) => {
      const decharges = d.decharges || []
      if (x.id) return { ...d, decharges: decharges.map((y) => (y.id === x.id ? nettoyer({ ...y, ...valeurs }) : y)) }
      return { ...d, decharges: [...decharges, nettoyer({ id: nouvelId(), numero: numeroDecharge(d, x.date), le: new Date().toISOString(), ...valeurs })] }
    })
    fermer()
  }

  function supprimer() {
    const id = suppression.id
    setDonnees((d) => ({ ...d, decharges: (d.decharges || []).filter((x) => x.id !== id) }))
    setSuppression(null)
  }

  async function pdf(d, partager = false) {
    setErreurPDF(false)
    try {
      const m = await import('../lib/pdfDecharge')
      if (partager) await m.partagerPDFDecharge(d, donnees.parametres)
      else m.telechargerPDFDecharge(d, donnees.parametres)
    } catch (e) {
      console.error('PDF de la décharge impossible', e)
      setErreurPDF(true)
    }
  }

  const maj = (champ) => (e) => setEdition((x) => ({ ...x, [champ]: e.target.value }))

  return (
    <>
      <EnTetePage titre="Décharges" sousTitre="Sommes remises au propriétaire, avec la période, la date et sa signature">
        <button className="btn btn-principal" onClick={nouvelle}><Plus size={16} /> Nouvelle décharge</button>
      </EnTetePage>

      <div className="grille-kpi grille-kpi-3">
        <Kpi accent libelle="Remis ce mois-ci" valeur={formatNombre(duMois.remis)} unite="FCFA" icone={HandCoins}
          detail={<span className="discret">{duMois.nombre} décharge{duMois.nombre > 1 ? 's' : ''} ce mois-ci</span>} />
        <Kpi libelle="Total remis" valeur={formatNombre(tous.remis)} unite="FCFA" icone={Wallet}
          detail={<span className="discret">{tous.nombre} décharge{tous.nombre > 1 ? 's' : ''} au total</span>} />
        <Kpi libelle="À signer" valeur={formatNombre(tous.aSigner)} icone={FileSignature} ton={tous.aSigner ? 'danger' : undefined}
          detail={<span className="discret">{tous.aSigner ? 'Décharges sans signature du propriétaire' : 'Toutes les décharges sont signées'}</span>} />
      </div>

      {erreurPDF && <p className="texte-danger" role="alert">Le PDF n’a pas pu être généré. Rechargez la page puis réessayez.</p>}

      <section className="carte">
        {liste.length === 0 ? (
          <Vide icone={FileSignature} titre="Aucune décharge" texte="Enregistrez chaque remise d’argent au propriétaire : période, somme totale, somme remise, date et signature."
            action={<button className="btn btn-principal" onClick={nouvelle}><Plus size={16} /> Nouvelle décharge</button>} />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau tableau-decharges">
              <thead>
                <tr>
                  <th>N°</th><th>Remise le</th><th>Période</th><th className="num">Somme totale</th><th className="num">Remis au propriétaire</th>
                  <th className="num">Reste en caisse</th><th>Signature</th><th className="col-actions"></th>
                </tr>
              </thead>
              <tbody>
                {liste.map((d) => (
                  <tr key={d.id}>
                    <td className="fort">{d.numero}</td>
                    <td>{formatDateFr(d.date)}</td>
                    <td>du {formatDateFr(d.debut)}<br />au {formatDateFr(d.fin)}</td>
                    <td className="num">{formatNombre(d.total)}</td>
                    <td className="num fort">{formatNombre(d.montant)}</td>
                    <td className="num discret">{d.reste == null ? '—' : formatNombre(d.reste)}</td>
                    <td>
                      {estSignee(d)
                        ? <span className="decharge-signature"><img src={d.signature} alt={`Signature ${d.proprietaire || 'du propriétaire'}`} />{d.proprietaire && <small>{d.proprietaire}</small>}</span>
                        : <Badge ton="danger">À signer</Badge>}
                    </td>
                    <td className="col-actions">
                      <button className="btn-icone" title="Télécharger le PDF" aria-label={`Télécharger le PDF de la décharge ${d.numero}`} onClick={() => pdf(d)}><Download size={16} /></button>
                      <button className="btn-icone" title="Partager le PDF" aria-label={`Partager la décharge ${d.numero}`} onClick={() => pdf(d, true)}><Share2 size={16} /></button>
                      <button className="btn-icone" title="Modifier" aria-label={`Modifier la décharge ${d.numero}`} onClick={() => modifier(d)}><Pencil size={16} /></button>
                      <button className="btn-icone btn-icone-danger" title="Supprimer" aria-label={`Supprimer la décharge ${d.numero}`} onClick={() => setSuppression(d)}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>Total ({tous.nombre} décharge{tous.nombre > 1 ? 's' : ''})</td>
                  <td className="num">{formatNombre(tous.total)}</td>
                  <td className="num">{formatNombre(tous.remis)}</td>
                  <td colSpan={3}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <Modale
        ouverte={!!edition}
        large
        titre={edition?.id ? `Modifier la décharge ${edition.numero}` : 'Nouvelle décharge'}
        onFermer={fermer}
        pied={
          <>
            <button className="btn btn-secondaire" onClick={fermer}>Annuler</button>
            <button className="btn btn-principal" type="submit" form="form-decharge"><CircleCheck size={16} /> {edition?.id ? 'Enregistrer' : 'Enregistrer la décharge'}</button>
          </>
        }
      >
        {edition && (
          <form id="form-decharge" className="formulaire form-decharge" onSubmit={enregistrer}>
            <div className="champ">
              <span>Activité</span>
              <div className="segment" role="tablist" aria-label="Activité">
                {ACTIVITES.map((a) => (
                  <button type="button" role="tab" key={a.id} aria-selected={edition.activite === a.id}
                    onClick={() => setEdition({ ...edition, activite: a.id })}>{a.libelle}</button>
                ))}
              </div>
            </div>
            <fieldset className="decharge-bloc">
              <legend>Période</legend>
              <div className="champs-2">
                <label className="champ"><span>Du</span><input type="date" value={edition.debut} max={edition.fin || undefined} onChange={maj('debut')} required /></label>
                <label className="champ"><span>Au</span><input type="date" value={edition.fin} min={edition.debut || undefined} onChange={maj('fin')} required /></label>
              </div>
            </fieldset>

            <fieldset className="decharge-bloc">
              <legend>Sommes</legend>
              <label className="champ">
                <span>Somme totale de la période</span>
                <div className="champ-suffixe">
                  <input type="number" inputMode="numeric" min="0" step="1" placeholder="0" value={edition.total} onChange={maj('total')} aria-label="Somme totale de la période" />
                  <span>FCFA</span>
                </div>
              </label>
              {suggestions.length > 0 && (
                <div className="decharge-suggestions">
                  <span className="discret">Reprendre :</span>
                  {suggestions.map((s) => (
                    <button type="button" key={s.id} className={`puce-suggestion${total === s.montant ? ' active' : ''}`} title={s.aide}
                      onClick={() => setEdition((x) => ({ ...x, total: String(s.montant) }))}>
                      {s.libelle} <strong>{formatFCFA(s.montant)}</strong>
                    </button>
                  ))}
                </div>
              )}
              <div className="champs-2">
                <label className="champ">
                  <span>Somme remise au propriétaire</span>
                  <div className="champ-suffixe">
                    <input type="number" inputMode="numeric" min="0" step="1" placeholder="0" value={edition.montant} onChange={maj('montant')} aria-label="Somme remise au propriétaire" />
                    <span>FCFA</span>
                  </div>
                </label>
                <label className="champ">
                  <span>Reste en caisse <em className="discret">(note)</em></span>
                  <div className="champ-suffixe">
                    <input type="number" inputMode="numeric" min="0" step="1" placeholder="0"
                      value={edition.resteModifie ? edition.reste : resteAuto ?? ''}
                      onChange={(e) => setEdition((x) => ({ ...x, reste: e.target.value, resteModifie: true }))} aria-label="Reste en caisse" />
                    <span>FCFA</span>
                  </div>
                </label>
              </div>
              <p className="aide">
                {montant != null && montant > 0 ? <>En lettres : <strong>{enLettres(montant)} francs CFA</strong>. </> : null}
                Le reste en caisse est proposé (somme totale − somme remise) et reste modifiable : c’est une simple note.
                {edition.resteModifie && <> <button type="button" className="btn-lien" onClick={() => setEdition((x) => ({ ...x, resteModifie: false, reste: '' }))}>Recalculer</button></>}
              </p>
              {total != null && montant != null && montant > total && (
                <p className="texte-danger">La somme remise dépasse la somme totale de la période.</p>
              )}
            </fieldset>

            <fieldset className="decharge-bloc">
              <legend>Remise</legend>
              <div className="champs-3">
                <label className="champ"><span>Date de remise</span><input type="date" value={edition.date} onChange={maj('date')} required /></label>
                <label className="champ"><span>Propriétaire</span><input value={edition.proprietaire} onChange={maj('proprietaire')} maxLength={60} placeholder="Nom du propriétaire" /></label>
                <label className="champ"><span>Remis par <em className="discret">(facultatif)</em></span><input value={edition.remisPar} onChange={maj('remisPar')} maxLength={60} placeholder="ex. le gérant" /></label>
              </div>
              <label className="champ"><span>Note <em className="discret">(facultatif)</em></span><input value={edition.note} onChange={maj('note')} maxLength={200} placeholder="ex. remis en billets de 10 000" /></label>
            </fieldset>

            <fieldset className="decharge-bloc">
              <legend>Signature du propriétaire</legend>
              <Signature valeur={edition.signature} onChange={(s) => setEdition((x) => ({ ...x, signature: s }))} />
            </fieldset>
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>

      <Modale
        ouverte={!!suppression}
        titre="Supprimer la décharge"
        onFermer={fermerSuppression}
        pied={
          <>
            <button className="btn btn-secondaire" onClick={fermerSuppression}>Annuler</button>
            <button className="btn btn-danger" onClick={supprimer}><Trash2 size={15} /> Supprimer définitivement</button>
          </>
        }
      >
        {suppression && (
          <p>
            Supprimer la décharge <strong>{suppression.numero}</strong> du {formatDateFr(suppression.date)} ({formatFCFA(suppression.montant)} remis{suppression.proprietaire ? ` à ${suppression.proprietaire}` : ''}) ?
            Cette action est définitive : téléchargez le PDF avant si vous voulez en garder une trace.
          </p>
        )}
      </Modale>
    </>
  )
}

// Retire les champs vides (undefined) avant l'enregistrement
function nettoyer(o) {
  const r = {}
  for (const [k, v] of Object.entries(o)) if (v !== undefined) r[k] = v
  return r
}
