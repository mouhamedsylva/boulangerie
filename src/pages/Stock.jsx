import { useCallback, useMemo, useState } from 'react'
import { Boxes, ClipboardCheck, PackageMinus, PackagePlus, Pencil, Plus, Scale, Trash2, TriangleAlert, Wallet, Wheat } from 'lucide-react'
import { aujourdhui, formatDateFr, formatFCFA, formatNombre } from '../lib/format'
import { STATUTS_STOCK, TYPES_MOUVEMENT, calculateurStock, formatQuantite } from '../lib/stock'
import { formatCout } from '../lib/matieres'
import { AFFECTATIONS_DEPENSE } from '../lib/activite'
import { nouvelId } from '../lib/store'
import { Badge, EnTetePage, Kpi, Modale, Vide } from '../components/ui'
import FormMatiere from '../components/FormMatiere'
import { demander } from '../lib/confirmation'
import { KG_PAR_SAC } from '../lib/stock'

const nombre = (v) => {
  const x = Number(String(v ?? '').replace(',', '.'))
  return Number.isFinite(x) ? x : NaN
}
const TITRES = { achat: 'Achat (entrée en stock)', inventaire: 'Inventaire (quantité comptée)', perte: 'Perte (casse, périmé…)' }

// Stock des matières premières : achats, inventaires, pertes et consommation calculée
export default function Stock({ donnees, setDonnees, allerA }) {
  const jour = aujourdhui()
  const [mouvement, setMouvement] = useState(null) // formulaire d'un mouvement
  const [matiere, setMatiere] = useState(null)
  const [filtre, setFiltre] = useState('')
  const [erreur, setErreur] = useState('')
  const matieres = useMemo(() => [...(donnees.matieres || [])].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), [donnees.matieres])
  const calc = useMemo(() => calculateurStock(donnees), [donnees])
  const etats = useMemo(() => matieres.map((m) => calc.etat(m, jour)), [matieres, calc, jour])
  const alertes = etats.filter((e) => e.statut === 'rupture' || e.statut === 'bas')
  const valeur = etats.reduce((t, e) => t + e.valeur, 0)

  const mois = jour.slice(0, 7)
  const duMois = calc.mouvements.filter((m) => m.date.startsWith(mois))
  const achatsMois = duMois.filter((m) => m.type === 'achat').reduce((t, m) => t + (m.quantite || 0) * (m.prix ?? matieres.find((x) => x.id === m.matiereId)?.prix ?? 0), 0)
  const ecartsMois = duMois.filter((m) => m.type === 'inventaire').map((m) => calc.ecartInventaire(m)).filter(Boolean)
  const valeurEcarts = ecartsMois.reduce((t, e) => t + e.valeur, 0)

  const historique = [...calc.mouvements].reverse().filter((m) => !filtre || m.matiereId === filtre).slice(0, 60)
  const nomMatiere = (id) => matieres.find((x) => x.id === id)

  // ---------- Formulaire d'un mouvement ----------
  // Achat en sacs : possible pour une matière comptée en kg (la farine par défaut)
  const prixSac = (y, kg = KG_PAR_SAC) => (y?.prix ? String(Math.round(y.prix * kg)) : '')
  function ouvrir(type, m) {
    setErreur('')
    const y = m || matieres.find((x) => x.lieeFarine) || matieres[0]
    setMouvement({
      type, matiereId: y?.id || '', date: jour, quantite: '', prix: String(y?.prix ?? ''), note: '', depense: type === 'achat', activite: y?.lieeFarine ? 'commune' : 'boulangerie', majPrix: true,
      enSacs: y?.unite === 'kg' && !!y?.lieeFarine, sacs: '', kgParSac: String(KG_PAR_SAC), prixSac: prixSac(y),
    })
  }
  const fermer = useCallback(() => setMouvement(null), [])
  const mat = mouvement && nomMatiere(mouvement.matiereId)
  const estimeAvant = mouvement?.type === 'inventaire' && mat ? calc.stockA(mat, mouvement.date).stock : null
  // Achat en sacs : quantité = sacs × kg par sac ; prix du kg = prix du sac ÷ kg par sac
  const enSacs = mouvement?.type === 'achat' && mat?.unite === 'kg' && mouvement.enSacs
  const sacs = enSacs ? nombre(mouvement.sacs) : NaN
  const kgParSac = enSacs ? nombre(mouvement.kgParSac) : NaN
  const prixDuSac = enSacs ? nombre(mouvement.prixSac) : NaN

  function enregistrer(e) {
    e.preventDefault()
    if (enSacs) {
      if (!(sacs > 0)) return setErreur('Indiquez le nombre de sacs achetés.')
      if (!(kgParSac > 0)) return setErreur('Indiquez le poids d’un sac (kg).')
      if (!(prixDuSac >= 0) || String(mouvement.prixSac).trim() === '') return setErreur('Indiquez le prix d’un sac.')
    }
    const x = enSacs ? { ...mouvement, quantite: String(sacs * kgParSac), prix: String(prixDuSac / kgParSac) } : mouvement
    const q = nombre(x.quantite)
    if (!mat) return setErreur('Choisissez une matière première.')
    if (!x.date) return setErreur('Indiquez la date.')
    if (!(q >= 0) || x.quantite.trim() === '' || (x.type !== 'inventaire' && q === 0)) return setErreur('Indiquez une quantité valable.')
    const prix = x.type === 'achat' ? nombre(x.prix) : null
    if (x.type === 'achat' && !(prix >= 0)) return setErreur('Indiquez le prix payé pour une unité.')
    const libelleSacs = enSacs ? `${formatQuantite(sacs)} sac${sacs > 1 ? 's' : ''} de ${formatQuantite(kgParSac)} kg` : null
    const id = nouvelId()
    const depenseId = x.type === 'achat' && x.depense ? nouvelId() : undefined
    const m = { id, date: x.date, matiereId: mat.id, type: x.type, quantite: Math.round(q * 1000) / 1000, le: new Date().toISOString() }
    if (prix !== null) m.prix = Math.round(prix * 100) / 100
    if (x.note.trim()) m.note = x.note.trim()
    if (depenseId) m.depenseId = depenseId
    if (enSacs) Object.assign(m, { sacs, kgParSac, prixSac: prixDuSac })
    setDonnees((d) => {
      let suite = { ...d, mouvements: [...(d.mouvements || []), m] }
      if (depenseId) {
        const dep = { id: depenseId, date: x.date, article: mat.nom, quantite: libelleSacs || `${formatQuantite(q)} ${mat.unite}`, montant: Math.round(enSacs ? sacs * prixDuSac : q * prix), statut: 'achete', activite: x.activite, mouvementId: id }
        suite = { ...suite, depenses: [...(suite.depenses || []), dep] }
      }
      if (x.type === 'achat' && x.majPrix && prix !== mat.prix) {
        suite = { ...suite, matieres: (suite.matieres || []).map((y) => (y.id === mat.id ? { ...y, prix: Math.round(prix * 100) / 100, majLe: new Date().toISOString() } : y)) }
      }
      return suite
    })
    fermer()
  }

  async function supprimer(m) {
    const lie = m.depenseId && (donnees.depenses || []).some((d) => d.id === m.depenseId)
    if (!(await demander({ titre: 'Supprimer le mouvement', message: `Supprimer ce mouvement (${TYPES_MOUVEMENT[m.type].libelle.toLowerCase()} du ${formatDateFr(m.date)}) ?`, details: lie ? 'La dépense créée avec cet achat sera supprimée aussi.' : undefined, confirmer: 'Supprimer', danger: true }))) return
    setDonnees((d) => ({
      ...d,
      mouvements: (d.mouvements || []).filter((x) => x.id !== m.id),
      ...(lie ? { depenses: (d.depenses || []).filter((x) => x.id !== m.depenseId) } : {}),
    }))
  }

  // Supprimer une matière : seulement sans mouvement (l'historique du stock est conservé)
  async function supprimerMatiere(m) {
    const n = (donnees.mouvements || []).filter((x) => x.matiereId === m.id).length
    if (n > 0) {
      await demander({ titre: 'Suppression impossible', message: `${m.nom} a ${n} mouvement${n > 1 ? 's' : ''} de stock (achats, inventaires, pertes).`, details: 'Supprimez d’abord ces mouvements, ou gardez la matière.', confirmer: 'Compris', annuler: null })
      return
    }
    if (!(await demander({ titre: 'Supprimer la matière', message: `Supprimer « ${m.nom} » des matières premières ?`, confirmer: 'Supprimer', danger: true }))) return
    setDonnees((d) => ({ ...d, matieres: (d.matieres || []).filter((x) => x.id !== m.id) }))
  }

  return (
    <>
      <EnTetePage titre="Stock des matières premières" sousTitre="Achats, inventaires et consommation calculée à partir de la production">
        <button className="btn btn-secondaire" onClick={() => ouvrir('inventaire')} disabled={!matieres.length}><ClipboardCheck size={16} /> Inventaire</button>
        <button className="btn btn-principal" onClick={() => ouvrir('achat')} disabled={!matieres.length}><PackagePlus size={16} /> Achat</button>
      </EnTetePage>

      <div className="grille-kpi">
        <Kpi accent libelle="Valeur du stock" valeur={formatNombre(valeur)} unite="FCFA" icone={Wallet}
          detail={<span className="discret">Stock estimé × prix d’achat</span>} />
        <Kpi libelle="Matières en alerte" valeur={formatNombre(alertes.length)} icone={TriangleAlert} ton={alertes.length ? 'danger' : undefined}
          detail={<span className="discret">{alertes.length ? alertes.map((a) => a.matiere.nom).join(', ') : 'Aucune rupture ni stock bas'}</span>} />
        <Kpi libelle="Achats du mois" valeur={formatNombre(achatsMois)} unite="FCFA" icone={PackagePlus}
          detail={<span className="discret">{duMois.filter((m) => m.type === 'achat').length} achat(s) enregistré(s)</span>} />
        <Kpi libelle="Écarts d’inventaire du mois" valeur={formatNombre(valeurEcarts)} unite="FCFA" icone={Scale}
          detail={<span className="discret">{ecartsMois.length ? 'Négatif = matière manquante (gaspillage, perte non notée)' : 'Aucun inventaire ce mois'}</span>} />
      </div>

      {alertes.length > 0 && (
        <div className="alerte alerte-danger" role="alert">
          <TriangleAlert size={18} />
          <div>
            <strong>À racheter</strong>
            <p>{alertes.map((a) => `${a.matiere.nom} : ${formatQuantite(a.stock)} ${a.matiere.unite}${a.joursRestants !== null ? ` (≈ ${Math.floor(a.joursRestants)} jour${a.joursRestants >= 2 ? 's' : ''})` : ''}`).join(' · ')}</p>
          </div>
        </div>
      )}

      <section className="carte">
        <div className="carte-entete">
          <div>
            <h2>Stock estimé aujourd’hui</h2>
            <p>Dernier inventaire + achats − pertes. Farine : moins les kilos notés chaque jour par la boulangerie et la pâtisserie.</p>
          </div>
          <button className="btn btn-secondaire" onClick={() => setMatiere({})}><Plus size={15} /> Nouvelle matière</button>
        </div>
        {matieres.length === 0 ? (
          <Vide icone={Wheat} titre="Aucune matière première" texte="Ajoutez vos matières (farine, levure, sel…), puis faites un inventaire de départ." />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau tableau-stock">
              <thead>
                <tr>
                  <th>Matière</th>
                  <th className="num">Stock estimé</th>
                  <th className="num">Seuil</th>
                  <th className="num">Consommation / jour</th>
                  <th className="num">Jours restants</th>
                  <th className="num">Valeur</th>
                  <th>État</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {etats.map((e) => {
                  const m = e.matiere
                  const s = STATUTS_STOCK[e.statut]
                  return (
                    <tr key={m.id}>
                      <td>
                        <strong>{m.nom}</strong>
                        <div className="discret petit">{formatCout(m.prix)} / {m.unite}{m.lieeFarine ? ' · stock commun boulangerie + pâtisserie' : ''}</div>
                      </td>
                      <td className={`num fort ${e.statut === 'rupture' ? 'texte-danger' : ''}`}>{e.stock === null ? '—' : `${formatQuantite(e.stock)} ${m.unite}`}</td>
                      <td className="num">{e.seuil === null ? <span className="discret">—</span> : `${formatQuantite(e.seuil)} ${m.unite}`}</td>
                      <td className="num">{e.consoJour > 0 ? `${formatQuantite(e.consoJour)} ${m.unite}` : <span className="discret">—</span>}</td>
                      <td className="num">{e.joursRestants === null ? '—' : formatNombre(Math.floor(e.joursRestants))}</td>
                      <td className="num">{formatFCFA(e.valeur)}</td>
                      <td>
                        <Badge ton={s.ton}>{s.libelle}</Badge>
                        {e.inventaire && <div className="discret petit">Inventaire du {formatDateFr(e.inventaire.date)}</div>}
                      </td>
                      <td className="col-actions">
                        <button className="btn-icone" title="Achat" aria-label={`Achat de ${m.nom}`} onClick={() => ouvrir('achat', m)}><PackagePlus size={16} /></button>
                        <button className="btn-icone" title="Inventaire" aria-label={`Inventaire de ${m.nom}`} onClick={() => ouvrir('inventaire', m)}><ClipboardCheck size={16} /></button>
                        <button className="btn-icone" title="Perte" aria-label={`Perte de ${m.nom}`} onClick={() => ouvrir('perte', m)}><PackageMinus size={16} /></button>
                        <button className="btn-icone" title="Modifier" aria-label={`Modifier ${m.nom}`} onClick={() => setMatiere(m)}><Pencil size={16} /></button>
                        <button className="btn-icone btn-icone-danger" title="Supprimer" aria-label={`Supprimer ${m.nom}`} onClick={() => supprimerMatiere(m)}><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="carte">
        <div className="carte-entete">
          <div>
            <h2>Mouvements</h2>
            <p>Achats, inventaires (avec l’écart constaté) et pertes, les plus récents d’abord.</p>
          </div>
          <select value={filtre} onChange={(e) => setFiltre(e.target.value)} aria-label="Filtrer par matière">
            <option value="">Toutes les matières</option>
            {matieres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
          </select>
        </div>
        {historique.length === 0 ? (
          <Vide icone={Boxes} titre="Aucun mouvement" texte="Commencez par un inventaire : comptez ce que vous avez en stock aujourd’hui." />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau">
              <thead><tr><th>Date</th><th>Type</th><th>Matière</th><th className="num">Quantité</th><th className="num">Montant / écart</th><th>Note</th><th></th></tr></thead>
              <tbody>
                {historique.map((m) => {
                  const x = nomMatiere(m.matiereId)
                  const t = TYPES_MOUVEMENT[m.type]
                  const ec = m.type === 'inventaire' ? calc.ecartInventaire(m) : null
                  return (
                    <tr key={m.id}>
                      <td>{formatDateFr(m.date)}</td>
                      <td><Badge ton={t.ton}>{m.auto ? 'Farine restante' : t.libelle}</Badge></td>
                      <td>{x?.nom || <span className="discret">matière supprimée</span>}</td>
                      <td className="num">{m.type === 'perte' ? '− ' : m.type === 'achat' ? '+ ' : ''}{formatQuantite(m.quantite)} {x?.unite}{m.sacs ? <div className="discret petit">{formatQuantite(m.sacs)} sac{m.sacs > 1 ? 's' : ''} × {formatQuantite(m.kgParSac)} kg</div> : null}</td>
                      <td className="num">
                        {m.type === 'achat' && m.prix != null && formatFCFA(m.quantite * m.prix)}
                        {ec && (
                          <span className={Math.abs(ec.ecart) < 1e-9 ? '' : ec.ecart < 0 ? 'texte-danger' : 'texte-succes'} title={`Stock estimé : ${formatQuantite(ec.estime)} ${x?.unite}`}>
                            {ec.ecart > 0 ? '+' : ''}{formatQuantite(ec.ecart)} {x?.unite} ({ec.valeur > 0 ? '+' : ''}{formatFCFA(ec.valeur)})
                          </span>
                        )}
                        {m.type === 'inventaire' && !ec && <span className="discret">inventaire de départ</span>}
                      </td>
                      <td className="discret">{m.note || (m.depenseId ? 'ajouté aux dépenses' : '')}</td>
                      <td className="col-actions">
                        {m.auto
                          ? <button className="btn-icone" title="Modifier dans la Saisie journalière" aria-label="Modifier dans la Saisie journalière" onClick={() => allerA('saisie')}><Pencil size={15} /></button>
                          : <button className="btn-icone btn-icone-danger" aria-label="Supprimer le mouvement" onClick={() => supprimer(m)}><Trash2 size={15} /></button>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modale
        ouverte={!!mouvement}
        titre={mouvement ? TITRES[mouvement.type] : ''}
        onFermer={fermer}
        pied={
          <>
            <button className="btn btn-secondaire" onClick={fermer}>Annuler</button>
            <button className="btn btn-principal" type="submit" form="form-mouvement">Enregistrer</button>
          </>
        }
      >
        {mouvement && (
          <form id="form-mouvement" className="formulaire" onSubmit={enregistrer}>
            <div className="segment" role="tablist" aria-label="Type de mouvement">
              {Object.entries(TYPES_MOUVEMENT).map(([k, v]) => (
                <button type="button" key={k} role="tab" aria-selected={mouvement.type === k} onClick={() => setMouvement({ ...mouvement, type: k, depense: k === 'achat' })}>{v.libelle}</button>
              ))}
            </div>
            <div className="champs-2">
              <label className="champ">
                <span>Matière première</span>
                <select value={mouvement.matiereId} onChange={(e) => {
                  const y = nomMatiere(e.target.value)
                  setMouvement({ ...mouvement, matiereId: e.target.value, prix: String(y?.prix ?? ''), enSacs: y?.unite === 'kg' && !!y?.lieeFarine, prixSac: prixSac(y, nombre(mouvement.kgParSac) || KG_PAR_SAC) })
                }}>
                  {matieres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
                </select>
              </label>
              <label className="champ">
                <span>Date</span>
                <input type="date" value={mouvement.date} max={jour} onChange={(e) => setMouvement({ ...mouvement, date: e.target.value })} />
              </label>
            </div>
            {mouvement.type === 'achat' && mat?.unite === 'kg' && (
              <div className="segment" role="tablist" aria-label="Acheté en">
                <button type="button" role="tab" aria-selected={!!mouvement.enSacs} onClick={() => setMouvement({ ...mouvement, enSacs: true })}>En sacs</button>
                <button type="button" role="tab" aria-selected={!mouvement.enSacs} onClick={() => setMouvement({ ...mouvement, enSacs: false })}>En kg</button>
              </div>
            )}
            {enSacs && (
              <>
                <div className="champs-3">
                  <label className="champ">
                    <span>Nombre de sacs</span>
                    <input autoFocus type="text" inputMode="decimal" value={mouvement.sacs} onChange={(e) => setMouvement({ ...mouvement, sacs: e.target.value })} placeholder="0" />
                  </label>
                  <label className="champ">
                    <span>Poids d’un sac</span>
                    <div className="champ-suffixe">
                      <input type="text" inputMode="decimal" value={mouvement.kgParSac} aria-label="Poids d’un sac"
                        onChange={(e) => setMouvement({ ...mouvement, kgParSac: e.target.value })} />
                      <span>kg</span>
                    </div>
                  </label>
                  <label className="champ">
                    <span>Prix d’un sac</span>
                    <div className="champ-suffixe">
                      <input type="text" inputMode="decimal" value={mouvement.prixSac} aria-label="Prix d’un sac"
                        onChange={(e) => setMouvement({ ...mouvement, prixSac: e.target.value })} />
                      <span>FCFA</span>
                    </div>
                  </label>
                </div>
                <p className="aide">
                  Entrée en stock : <strong>{sacs > 0 && kgParSac > 0 ? `${formatQuantite(sacs * kgParSac)} kg` : '—'}</strong>
                  {' '}· total <strong>{formatFCFA((sacs > 0 ? sacs : 0) * (prixDuSac >= 0 ? prixDuSac : 0))}</strong>
                  {kgParSac > 0 && prixDuSac >= 0 && <> · soit {formatCout(prixDuSac / kgParSac)} le kg</>}
                  {mat.lieeFarine && <>. Ce stock sert à la boulangerie et à la pâtisserie.</>}
                </p>
              </>
            )}
            {!enSacs && <div className="champs-2">
              <label className="champ">
                <span>{mouvement.type === 'inventaire' ? 'Quantité comptée' : mouvement.type === 'achat' ? 'Quantité achetée' : 'Quantité perdue'}</span>
                <div className="champ-suffixe">
                  <input autoFocus type="text" inputMode="decimal" value={mouvement.quantite} aria-label="Quantité"
                    onChange={(e) => setMouvement({ ...mouvement, quantite: e.target.value })} placeholder="0" />
                  <span>{mat?.unite}</span>
                </div>
              </label>
              {mouvement.type === 'achat' && (
                <label className="champ">
                  <span>Prix payé pour une unité</span>
                  <div className="champ-suffixe">
                    <input type="text" inputMode="decimal" value={mouvement.prix} aria-label="Prix d’une unité"
                      onChange={(e) => setMouvement({ ...mouvement, prix: e.target.value })} />
                    <span>FCFA / {mat?.unite}</span>
                  </div>
                </label>
              )}
            </div>}
            {mouvement.type === 'achat' && (
              <>
                {!enSacs && <p className="aide">Total : <strong>{formatFCFA((nombre(mouvement.quantite) || 0) * (nombre(mouvement.prix) || 0))}</strong></p>}
                <label className="case-a-cocher">
                  <input type="checkbox" checked={mouvement.depense} onChange={(e) => setMouvement({ ...mouvement, depense: e.target.checked })} />
                  <span>Ajouter aussi aux dépenses <span className="discret">(décochez si la dépense est déjà notée)</span></span>
                </label>
                {mouvement.depense && (
                  <div className="segment" role="tablist" aria-label="Activité de la dépense">
                    {AFFECTATIONS_DEPENSE.map((a) => (
                      <button type="button" key={a.id} role="tab" aria-selected={mouvement.activite === a.id} onClick={() => setMouvement({ ...mouvement, activite: a.id })}>{a.libelle}</button>
                    ))}
                  </div>
                )}
                {mat && (() => { const nv = enSacs ? Math.round((prixDuSac / kgParSac) * 100) / 100 : nombre(mouvement.prix); return Number.isFinite(nv) && nv !== mat.prix && (enSacs ? String(mouvement.prixSac).trim() !== '' : mouvement.prix.trim() !== '') })() && (
                  <label className="case-a-cocher">
                    <input type="checkbox" checked={mouvement.majPrix} onChange={(e) => setMouvement({ ...mouvement, majPrix: e.target.checked })} />
                    <span>Mettre à jour le prix de {mat.nom} ({formatCout(mat.prix)} → {formatCout(enSacs ? prixDuSac / kgParSac : nombre(mouvement.prix))} / {mat.unite}) <span className="discret">pour la valeur du stock</span></span>
                  </label>
                )}
              </>
            )}
            {mouvement.type === 'inventaire' && mat && (
              <p className="aide">
                Comptez ce qui reste réellement en fin de journée.
                {mat.lieeFarine && ' Vous pouvez aussi entrer le poids de farine en stock depuis la Saisie journalière.'}
                {estimeAvant !== null && mouvement.quantite.trim() !== '' && nombre(mouvement.quantite) >= 0
                  ? <> Stock estimé : <strong>{formatQuantite(estimeAvant)} {mat.unite}</strong> · écart <strong className={nombre(mouvement.quantite) - estimeAvant < 0 ? 'texte-danger' : 'texte-succes'}>{nombre(mouvement.quantite) - estimeAvant > 0 ? '+' : ''}{formatQuantite(nombre(mouvement.quantite) - estimeAvant)} {mat.unite}</strong> ({formatFCFA((nombre(mouvement.quantite) - estimeAvant) * mat.prix)}).</>
                  : estimeAvant !== null ? <> Stock estimé : <strong>{formatQuantite(estimeAvant)} {mat.unite}</strong>.</> : ' Premier inventaire : il sert de point de départ.'}
              </p>
            )}
            <label className="champ">
              <span>Note <em className="facultatif">facultatif</em></span>
              <input value={mouvement.note} onChange={(e) => setMouvement({ ...mouvement, note: e.target.value })} placeholder={mouvement.type === 'perte' ? 'ex. sac mouillé' : 'ex. fournisseur'} />
            </label>
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>

      {matiere && <FormMatiere matiere={matiere} donnees={donnees} setDonnees={setDonnees} onFermer={() => setMatiere(null)} />}
    </>
  )
}
