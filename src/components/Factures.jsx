import { useEffect, useRef, useState } from 'react'
import { Camera, CircleCheck, Download, Eye, FileText, ImageOff, Link2, Lock, Pencil, Plus, Search, Trash2, TriangleAlert, X } from 'lucide-react'
import { aujourdhui, ecartJours, formatDateFr, formatFCFA, formatNombre } from '../lib/format'
import {
  PHOTOS_MAX, attendFacture, avecFacture, controleFacture, correspond, doublonFacture, envoyerPhoto, facturesParDepense, facturesVue,
  fournisseursConnus, historiqueFacture, lirePhoto, preparerPhoto, referenceSuivante, sansFacture,
} from '../lib/factures'
import { ErreurConnexion, ErreurReseau } from '../lib/api'
import { estCloture } from '../lib/cloture'
import { demander } from '../lib/confirmation'
import { nouvelId } from '../lib/store'
import { Badge, Modale, Vide } from './ui'
import { ListeJournal } from './Journal'

// Le montant de la facture correspond-il aux achats reliés ?
function Controle({ controle, detail = false }) {
  const { ecart, total } = controle
  if (ecart === null) return <Badge ton="avertissement" icone={Link2}>Aucun achat relié</Badge>
  if (ecart === 0) return <Badge ton="succes" icone={CircleCheck}>Montant vérifié</Badge>
  return (
    <span className="controle-facture">
      <Badge ton="danger" icone={TriangleAlert}>Écart de {formatFCFA(Math.abs(ecart))}</Badge>
      {detail && (
        <small className="discret">
          Les achats reliés font {formatFCFA(total)}, soit {formatFCFA(Math.abs(ecart))} de {ecart > 0 ? 'moins' : 'plus'} que la facture.
        </small>
      )}
    </span>
  )
}

// Photo lue sur le serveur (ou tout juste prise : photo.image)
function Photo({ factureId, photo, alt, onAgrandir }) {
  const [lue, setLue] = useState({ image: null, erreur: false })
  const [essai, setEssai] = useState(0)
  const locale = photo.image
  useEffect(() => {
    if (locale) return
    let actif = true
    lirePhoto(factureId, photo.id)
      .then((image) => actif && setLue({ image, erreur: false }))
      .catch(() => actif && setLue({ image: null, erreur: true }))
    return () => { actif = false }
  }, [factureId, photo.id, locale, essai])
  const image = locale || lue.image
  if (image) {
    const img = <img src={image} alt={alt} />
    return onAgrandir ? <button type="button" className="photo-facture" onClick={() => onAgrandir(image)} aria-label={`Agrandir : ${alt}`}>{img}</button> : <span className="photo-facture">{img}</span>
  }
  if (lue.erreur) {
    return (
      <button type="button" className="photo-facture photo-absente" onClick={() => { setLue({ image: null, erreur: false }); setEssai((n) => n + 1) }}>
        <ImageOff size={20} /> <span>Photo non chargée. Vérifiez la connexion, puis touchez pour réessayer.</span>
      </button>
    )
  }
  return <span className="photo-facture photo-absente" role="status">Chargement de la photo…</span>
}

// Photo en plein écran ; un clic l'affiche en grand pour lire les petits caractères
function Visionneuse({ image, nom, onFermer }) {
  const [grand, setGrand] = useState(false)
  useEffect(() => {
    // Échap ferme la photo, pas la fenêtre de la facture derrière
    const touche = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onFermer() } }
    window.addEventListener('keydown', touche, true)
    return () => window.removeEventListener('keydown', touche, true)
  }, [onFermer])
  return (
    <div className="visionneuse" role="dialog" aria-modal="true" aria-label={nom}>
      <div className="visionneuse-barre">
        <strong>{nom}</strong>
        <a className="btn btn-secondaire" href={image} download={`${nom}.jpg`}><Download size={15} /> Télécharger</a>
        <button type="button" className="btn btn-secondaire" onClick={onFermer} autoFocus><X size={15} /> Fermer</button>
      </div>
      <div className="visionneuse-image">
        <img src={image} alt={nom} className={grand ? 'grand' : ''} onClick={() => setGrand((g) => !g)} />
      </div>
    </div>
  )
}

// Consultation d'une facture : photo, contrôle, achats couverts et historique
export function DetailFacture({ donnees, setDonnees, facture: f, onModifier, onFermer }) {
  const [agrandie, setAgrandie] = useState(null)
  const controle = controleFacture(donnees, f)
  const verrou = estCloture(donnees.complet || donnees, f.date)
  const historique = historiqueFacture(donnees, f.id)
  const photos = f.photos || []

  async function supprimer() {
    const ok = await demander({
      titre: 'Supprimer la facture',
      message: `Supprimer la facture ${f.reference} de ${f.fournisseur} (${formatFCFA(f.montant)}) ?`,
      details: 'Les dépenses reliées ne changent pas. La suppression est inscrite au journal, et le numéro ne sera pas réutilisé.',
      confirmer: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    setDonnees((d) => sansFacture(d, f))
    onFermer()
  }

  return (
    <>
      <Modale
        ouverte
        large
        titre={`Facture ${f.reference}`}
        onFermer={onFermer}
        pied={
          <>
            {!verrou && <button className="btn btn-secondaire pied-info" onClick={supprimer}><Trash2 size={15} /> Supprimer</button>}
            <button className="btn btn-secondaire" onClick={onFermer}>Fermer</button>
            <button className="btn btn-principal" onClick={onModifier}><Pencil size={15} /> {verrou ? 'Compléter' : 'Modifier'}</button>
          </>
        }
      >
        <div className="detail-facture">
          <div className="detail-facture-photos">
            {photos.length === 0 ? (
              <p className="photo-facture photo-absente"><ImageOff size={20} /> <span>Pas encore de photo. Ajoutez-la avec « {verrou ? 'Compléter' : 'Modifier'} ».</span></p>
            ) : (
              photos.map((p, i) => (
                <Photo key={p.id} factureId={f.id} photo={p} alt={`${f.reference}, photo ${i + 1}`}
                  onAgrandir={(image) => setAgrandie({ image, nom: `${f.reference}${photos.length > 1 ? `_${i + 1}` : ''}` })} />
              ))
            )}
          </div>
          <div className="detail-facture-infos">
            <dl>
              <div><dt>Fournisseur</dt><dd>{f.fournisseur}</dd></div>
              <div><dt>Montant</dt><dd>{formatFCFA(f.montant)}</dd></div>
              <div><dt>Date</dt><dd>{formatDateFr(f.date)}</dd></div>
              <div><dt>Numéro du fournisseur</dt><dd>{f.numero || <span className="discret">Aucun</span>}</dd></div>
            </dl>
            <Controle controle={controle} detail />
            {verrou && <p className="aide"><Lock size={13} className="icone-texte" /> Journée du {formatDateFr(f.date)} clôturée : vous pouvez ajouter une photo ou relier un achat. Pour corriger le reste, rouvrez la journée dans la Saisie journalière.</p>}

            <h3>Achats couverts</h3>
            {controle.depenses.length === 0 ? (
              <p className="discret">Aucun achat relié à cette facture.</p>
            ) : (
              <ul className="achats-facture">
                {controle.depenses.map((d) => (
                  <li key={d.id}>
                    <span><strong>{d.article}</strong> <small className="discret">{formatDateFr(d.date)}{d.quantite ? ` · ${d.quantite}` : ''}</small></span>
                    <span className="num">{formatFCFA(d.montant)}</span>
                  </li>
                ))}
                <li className="achats-total"><span>Total des achats</span><span className="num">{formatFCFA(controle.total)}</span></li>
              </ul>
            )}
            {controle.supprimees > 0 && (
              <p className="aide">{controle.supprimees} achat{controle.supprimees > 1 ? 's' : ''} de cette facture {controle.supprimees > 1 ? 'ont été supprimés' : 'a été supprimé'} des dépenses.</p>
            )}

            {historique.length > 0 && (
              <details>
                <summary>Historique ({historique.length})</summary>
                <ListeJournal entrees={historique} avecJour />
              </details>
            )}
          </div>
        </div>
      </Modale>
      {agrandie && <Visionneuse {...agrandie} onFermer={() => setAgrandie(null)} />}
    </>
  )
}

const ACHATS_VISIBLES = 8

// Création ou modification. depense : achat depuis lequel on ajoute la facture.
// Journée clôturée : on peut seulement compléter (photo, achat relié).
export function FormFacture({ donnees, setDonnees, facture, depense, onFermer }) {
  const tout = donnees.complet || donnees
  const jour = aujourdhui()
  // Identifiant fixé dès l'ouverture : les photos sont envoyées avant la fiche
  const [id] = useState(() => facture?.id || nouvelId())
  const [v, setV] = useState(() => ({
    fournisseur: facture?.fournisseur || '',
    numero: facture?.numero || '',
    date: facture?.date || depense?.date || jour,
    montant: facture ? String(facture.montant) : '',
  }))
  const [choisies, setChoisies] = useState(() => new Set(facture?.depenses || (depense ? [depense.id] : [])))
  const [photos, setPhotos] = useState(() => facture?.photos || [])
  const [erreur, setErreur] = useState('')
  const [echecPhoto, setEchecPhoto] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [toutVoir, setToutVoir] = useState(false)
  const camera = useRef(null)
  const galerie = useRef(null)

  const verrou = !!facture && estCloture(tout, facture.date)
  const reference = facture?.reference || referenceSuivante(tout, v.date || jour)
  const montant = parseInt(v.montant, 10)
  const doublon = doublonFacture(tout, { id, ...v })
  const maj = (champ) => (e) => { setErreur(''); setV((x) => ({ ...x, [champ]: e.target.value })) }

  // Achats proposés : sans facture, ou déjà reliés à celle-ci ; les plus proches de la date d'abord
  const dejaReliees = facturesParDepense(tout)
  const proches = (tout.depenses || [])
    .filter((d) => choisies.has(d.id) || facture?.depenses?.includes(d.id) || (attendFacture(d) && !dejaReliees.has(d.id)))
    .sort((a, b) => Math.abs(ecartJours(v.date || jour, a.date)) - Math.abs(ecartJours(v.date || jour, b.date)) || b.date.localeCompare(a.date))
  const visibles = toutVoir ? proches : proches.filter((d, i) => i < ACHATS_VISIBLES || choisies.has(d.id))
  const controle = controleFacture(tout, { montant: montant || 0, depenses: [...choisies] })

  function basculer(d) {
    setChoisies((c) => {
      const n = new Set(c)
      if (n.has(d.id)) n.delete(d.id)
      else n.add(d.id)
      return n
    })
  }

  async function ajouterPhotos(e) {
    const fichiers = [...(e.target.files || [])]
    e.target.value = ''
    if (!fichiers.length) return
    setErreur('')
    setOccupe(true)
    try {
      const place = PHOTOS_MAX - photos.length
      const neuves = []
      for (const f of fichiers.slice(0, place)) neuves.push({ id: nouvelId(), image: await preparerPhoto(f) })
      setPhotos((p) => [...p, ...neuves])
      if (fichiers.length > place) setErreur(`${PHOTOS_MAX} photos au plus par facture : les dernières n’ont pas été ajoutées.`)
    } catch {
      setErreur('Cette image ne peut pas être lue. Choisissez une photo JPG ou PNG.')
    } finally {
      setOccupe(false)
    }
  }

  async function enregistrer(e, { sansPhoto = false } = {}) {
    e.preventDefault()
    if (occupe) return
    const fournisseur = v.fournisseur.trim().replace(/\s+/g, ' ')
    if (!fournisseur) return setErreur('Indiquez le fournisseur.')
    if (!v.date) return setErreur('Indiquez la date de la facture.')
    if (v.date > jour) return setErreur('La date de la facture ne peut pas être dans le futur.')
    if (!Number.isInteger(montant) || montant <= 0) return setErreur('Indiquez le montant écrit sur la facture (nombre entier, FCFA).')
    if (facture && v.date !== facture.date && estCloture(tout, v.date)) return setErreur(`La journée du ${formatDateFr(v.date)} est clôturée : choisissez une autre date ou rouvrez-la.`)
    if (doublon && !facture && !(await demander({
      titre: 'Facture déjà saisie ?',
      message: `La facture ${doublon.reference} de ${doublon.fournisseur} porte déjà le numéro ${doublon.numero} (${formatFCFA(doublon.montant)}, ${formatDateFr(doublon.date)}).`,
      details: 'Enregistrer quand même crée une deuxième facture avec ce numéro.',
      confirmer: 'Enregistrer quand même',
    }))) return

    setErreur('')
    setEchecPhoto(false)
    setOccupe(true)
    const envoyees = []
    try {
      for (const p of photos) {
        if (!p.image) envoyees.push(p)
        else if (!sansPhoto) envoyees.push(await envoyerPhoto(id, p))
      }
    } catch (err) {
      setEchecPhoto(true)
      setOccupe(false)
      if (err instanceof ErreurConnexion) return setErreur('La photo n’a pas été envoyée : votre session a expiré. Enregistrez sans la photo, reconnectez-vous, puis ajoutez-la.')
      if (err instanceof ErreurReseau) return setErreur('La photo n’a pas été envoyée : le serveur ne répond pas. Réessayez dans une minute, ou enregistrez sans la photo et ajoutez-la plus tard.')
      return setErreur(`La photo a été refusée : ${err.message}`)
    }
    const f = { ...(facture || {}), id, reference, fournisseur, date: v.date, montant, depenses: [...choisies], photos: envoyees }
    const numero = v.numero.trim()
    if (numero) f.numero = numero
    else delete f.numero
    setDonnees((d) => avecFacture(d, f))
    onFermer()
  }

  return (
    <Modale
      ouverte
      titre={facture ? `${verrou ? 'Compléter' : 'Modifier'} la facture ${reference}` : 'Nouvelle facture'}
      onFermer={onFermer}
      pied={
        <>
          <button className="btn btn-secondaire" onClick={onFermer}>Annuler</button>
          {echecPhoto && <button className="btn btn-secondaire" onClick={(e) => enregistrer(e, { sansPhoto: true })} disabled={occupe}>Enregistrer sans la photo</button>}
          <button className="btn btn-principal" type="submit" form="form-facture" disabled={occupe}>{occupe ? 'Envoi…' : facture ? 'Enregistrer' : 'Ajouter la facture'}</button>
        </>
      }
    >
      <form id="form-facture" className="formulaire" onSubmit={enregistrer}>
        {!facture && (
          <p className="reference-facture">Écrivez <strong>{reference}</strong> sur le papier avant de le ranger : c’est son numéro de classement.</p>
        )}
        {verrou && <p className="aide"><Lock size={13} className="icone-texte" /> Journée clôturée : vous pouvez seulement ajouter une photo ou relier un achat.</p>}

        <div className="champ">
          <span>Photo de la facture</span>
          <div className="photos-form">
            {photos.map((p, i) => {
              const ancienne = verrou && facture.photos?.some((x) => x.id === p.id)
              return (
                <div key={p.id} className="photo-form">
                  <Photo factureId={id} photo={p} alt={`Photo ${i + 1}`} />
                  {!ancienne && (
                    <button type="button" className="photo-retirer" onClick={() => setPhotos((l) => l.filter((x) => x.id !== p.id))} aria-label={`Retirer la photo ${i + 1}`}><X size={14} /></button>
                  )}
                </div>
              )
            })}
            {photos.length < PHOTOS_MAX && (
              <div className="photos-ajout">
                <button type="button" className="btn btn-secondaire" onClick={() => camera.current?.click()} disabled={occupe}><Camera size={16} /> Prendre en photo</button>
                <button type="button" className="btn-lien" onClick={() => galerie.current?.click()} disabled={occupe}>Choisir une image</button>
              </div>
            )}
          </div>
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={ajouterPhotos} />
          <input ref={galerie} type="file" accept="image/*" multiple hidden onChange={ajouterPhotos} />
        </div>

        <label className="champ">
          <span>Fournisseur</span>
          <input list="fournisseurs-facture" value={v.fournisseur} onChange={maj('fournisseur')} disabled={verrou} placeholder="Nom écrit en haut de la facture" />
          <datalist id="fournisseurs-facture">{fournisseursConnus(tout).map((x) => <option key={x} value={x} />)}</datalist>
        </label>
        <div className="champs-2">
          <label className="champ">
            <span>Montant de la facture</span>
            <div className="champ-suffixe">
              <input type="number" inputMode="numeric" min="1" step="1" value={v.montant} onChange={maj('montant')} disabled={verrou} />
              <span>FCFA</span>
            </div>
          </label>
          <label className="champ">
            <span>Date</span>
            <input type="date" value={v.date} max={jour} onChange={maj('date')} disabled={verrou} />
          </label>
        </div>
        <label className="champ">
          <span>Numéro du fournisseur <em className="facultatif">facultatif</em></span>
          <input value={v.numero} onChange={maj('numero')} disabled={verrou} maxLength={80} />
        </label>
        {doublon && (
          <p className="aide texte-avert" role="status"><TriangleAlert size={13} className="icone-texte" /> {doublon.fournisseur} a déjà une facture avec ce numéro : {doublon.reference}, {formatFCFA(doublon.montant)}.</p>
        )}

        <fieldset className="champ choix-achats">
          <legend>Achats couverts par cette facture</legend>
          {proches.length === 0 ? (
            <p className="discret">Tous les achats ont déjà une facture.</p>
          ) : (
            <ul>
              {visibles.map((d) => (
                <li key={d.id}>
                  <label>
                    <input type="checkbox" checked={choisies.has(d.id)} onChange={() => basculer(d)} disabled={verrou && facture.depenses?.includes(d.id)} />
                    <span>{d.article} <small className="discret">{formatDateFr(d.date)}{d.quantite ? ` · ${d.quantite}` : ''}</small></span>
                    <span className="num">{formatFCFA(d.montant)}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {visibles.length < proches.length && <button type="button" className="btn-lien" onClick={() => setToutVoir(true)}>Voir tous les achats sans facture ({formatNombre(proches.length)})</button>}
        </fieldset>
        {montant > 0 && <Controle controle={controle} detail />}
        {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
      </form>
    </Modale>
  )
}

const FILTRES = [['mois', 'Ce mois'], ['toutes', 'Toutes'], ['verifier', 'À vérifier']]

// Liste des factures : mois affiché, toutes, ou celles à vérifier ; la recherche porte sur toutes
export function ListeFactures({ donnees, debut, fin, onOuvrir, onAjouter, ajoutPossible }) {
  const [filtre, setFiltre] = useState('mois')
  const [recherche, setRecherche] = useState('')
  const lignes = facturesVue(donnees).map((f) => ({ f, controle: controleFacture(donnees, f) }))
  const aVerifier = lignes.filter(({ controle }) => controle.ecart !== 0)
  const q = recherche.trim()
  const liste = q
    ? lignes.filter(({ f }) => correspond(donnees, f, q))
    : filtre === 'verifier' ? aVerifier : filtre === 'toutes' ? lignes : lignes.filter(({ f }) => f.date >= debut && f.date <= fin)

  return (
    <section className="carte">
      <div className="barre-outils">
        <label className="champ-recherche">
          <Search size={16} aria-hidden="true" />
          <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Fournisseur, numéro ou article" aria-label="Rechercher une facture" />
        </label>
        <div className="segment" role="tablist" aria-label="Factures affichées">
          {FILTRES.map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={!q && filtre === k} onClick={() => { setRecherche(''); setFiltre(k) }}>{l}{k === 'verifier' && aVerifier.length > 0 ? ` (${aVerifier.length})` : ''}</button>
          ))}
        </div>
        <button className="btn btn-principal" onClick={onAjouter} disabled={!ajoutPossible}><Plus size={16} /> Nouvelle facture</button>
      </div>
      {liste.length === 0 ? (
        <Vide
          icone={FileText}
          titre={q ? `Aucune facture pour « ${q} »` : filtre === 'verifier' ? 'Rien à vérifier' : filtre === 'mois' ? 'Aucune facture ce mois-ci' : 'Aucune facture enregistrée'}
          texte={q ? 'La recherche porte sur les factures de tous les mois.' : filtre === 'verifier' ? 'Toutes les factures sont reliées à des achats du même montant.' : 'Prenez vos factures en photo et reliez-les aux achats du mois.'}
        />
      ) : (
        <div className="tableau-conteneur">
          <table className="tableau tableau-produits tableau-factures">
            <thead>
              <tr>
                <th>Fournisseur</th><th>Classement</th><th>Date</th><th>Achats</th><th>Contrôle</th><th className="num">Montant</th>
                <th className="col-actions"><span className="visuellement-cache">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {liste.map(({ f, controle }) => (
                <tr key={f.id}>
                  <td className="col-produit"><span className="nom">{f.fournisseur}</span></td>
                  <td data-label="Classement">{f.reference}{f.numero && <span className="sous-texte discret">n° {f.numero}</span>}</td>
                  <td data-label="Date">{formatDateFr(f.date)}</td>
                  <td data-label="Achats">{controle.depenses.map((d) => d.article).join(', ') || <span className="discret">—</span>}</td>
                  <td data-label="Contrôle"><Controle controle={controle} />{!(f.photos || []).length && <span className="sous-texte discret">Sans photo</span>}</td>
                  <td className="num fort" data-label="Montant">{formatFCFA(f.montant)}</td>
                  <td className="col-actions"><button className="btn-icone" title="Voir la facture" aria-label={`Voir la facture ${f.reference}`} onClick={() => onOuvrir(f)}><Eye size={16} /></button></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={5}>{liste.length} facture{liste.length > 1 ? 's' : ''}</td><td className="num">{formatFCFA(liste.reduce((t, { f }) => t + f.montant, 0))}</td><td className="masque-mobile"></td></tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  )
}
