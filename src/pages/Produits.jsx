import { useCallback, useMemo, useRef, useState } from 'react'
import { ImageOff, ImagePlus, PackageOpen, Pencil, Plus, Power, Search, ShoppingBasket, Sparkles, Trash2, TriangleAlert } from 'lucide-react'
import { aujourdhui, bornesPeriode, formatFCFA, formatNombre } from '../lib/format'
import { calculerInventaire } from '../lib/inventaire'
import { CATEGORIES, IMAGES_CATALOGUE, categorieProduit, historiqueProduit, redimensionnerImage } from '../lib/produits'
import { nouvelId } from '../lib/store'
import { ACTIVITES, activiteParCategorie, activiteProduit, libelleActivite } from '../lib/activite'
import { EnTetePage, Modale, Vide } from '../components/ui'
import { formatCout, margeUnitaire } from '../lib/couts'
import VisuelProduit from '../components/VisuelProduit'

const FILTRES = [
  ['tous', 'Tous'],
  ['actifs', 'Actifs'],
  ['inactifs', 'Désactivés'],
]

// Catalogue : ajouter, modifier, désactiver ou supprimer un produit
export default function Produits({ donnees, setDonnees, activite = 'tout' }) {
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState('tous')
  const [edition, setEdition] = useState(null) // null | { id?, nom, prix, categorie, image }
  const [erreur, setErreur] = useState('')
  const [suppression, setSuppression] = useState(null) // produit à supprimer
  const champFichier = useRef(null)

  const ventesMois = useMemo(() => {
    const { debut, fin } = bornesPeriode('mois', aujourdhui())
    return new Map(calculerInventaire(donnees, debut, fin).lignes.map((l) => [l.id, l]))
  }, [donnees])

  const q = recherche.trim().toLowerCase()
  // Produits de l'activité choisie dans le sélecteur (Boulangerie | Pâtisserie | Tout)
  const produitsVue = donnees.produits.filter((p) => activite === 'tout' || activiteProduit(p) === activite)
  const liste = produitsVue
    .filter((p) => (filtre === 'actifs' ? p.actif : filtre === 'inactifs' ? !p.actif : true))
    .filter((p) => !q || p.nom.toLowerCase().includes(q) || categorieProduit(p).toLowerCase().includes(q))
    .sort((a, b) => Number(b.actif) - Number(a.actif) || a.nom.localeCompare(b.nom, 'fr'))

  const nbActifs = produitsVue.filter((p) => p.actif).length
  const libelleVue = activite === 'tout' ? '' : ` en ${libelleActivite(activite).toLowerCase()}`

  function ouvrir(p) {
    setErreur('')
    setEdition(
      p
        ? { id: p.id, nom: p.nom, prix: String(p.prix), categorie: categorieProduit(p), activite: activiteProduit(p), image: p.image }
        : { nom: '', prix: '', categorie: activite === 'patisserie' ? 'Pâtisserie' : 'Pain', activite: activite === 'patisserie' ? 'patisserie' : 'boulangerie', image: undefined },
    )
  }
  const fermer = useCallback(() => setEdition(null), [])

  async function importerPhoto(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    try {
      const image = await redimensionnerImage(fichier)
      setEdition((x) => ({ ...x, image }))
      setErreur('')
    } catch {
      setErreur('Cette image ne peut pas être lue. Choisissez une photo JPG ou PNG.')
    }
  }

  function enregistrer(e) {
    e.preventDefault()
    const nom = edition.nom.trim()
    const prix = parseInt(edition.prix, 10)
    if (!nom) return setErreur('Indiquez le nom du produit.')
    if (!Number.isInteger(prix) || prix <= 0) return setErreur('Le prix doit être un nombre entier positif.')
    if (donnees.produits.some((p) => p.id !== edition.id && p.nom.toLowerCase() === nom.toLowerCase())) {
      return setErreur('Un produit porte déjà ce nom.')
    }
    const valeurs = { nom, prix, categorie: edition.categorie, activite: edition.activite, image: edition.image }
    setDonnees((d) => ({
      ...d,
      produits: edition.id
        ? d.produits.map((p) => (p.id === edition.id ? { ...p, ...valeurs } : p))
        : [...d.produits, { id: nouvelId(), ...valeurs, actif: true }],
    }))
    fermer()
  }

  const fermerSuppression = useCallback(() => setSuppression(null), [])
  function demanderSuppression(p) {
    setEdition(null)
    setSuppression(p)
  }
  function supprimer() {
    const id = suppression.id
    setDonnees((d) => ({ ...d, produits: d.produits.filter((p) => p.id !== id) }))
    setSuppression(null)
  }
  const histo = suppression ? historiqueProduit(donnees, suppression.id) : null

  function basculerActif(id) {
    setDonnees((d) => ({
      ...d,
      produits: d.produits.map((p) => (p.id === id ? { ...p, actif: !p.actif } : p)),
    }))
  }

  // Aperçu de l'image dans le formulaire (même règle que la carte)
  const apercu = edition && { nom: edition.nom || '?', image: edition.image }
  const choixImage = edition?.image === undefined ? 'auto' : edition?.image === '' ? 'aucune' : edition?.image

  return (
    <>
      <EnTetePage
        titre={activite === 'tout' ? 'Produits' : `Produits · ${libelleActivite(activite)}`}
        sousTitre={`${nbActifs} produit${nbActifs > 1 ? 's' : ''} actif${nbActifs > 1 ? 's' : ''} sur ${produitsVue.length}${libelleVue}`}
      >
        <button className="btn btn-principal" onClick={() => ouvrir(null)}>
          <Plus size={16} /> Nouveau produit
        </button>
      </EnTetePage>

      <section className="carte barre-catalogue">
        <label className="champ-recherche">
          <Search size={18} aria-hidden="true" />
          <input
            placeholder="Rechercher un produit…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            aria-label="Rechercher un produit"
          />
        </label>
        <div className="segment" role="tablist">
          {FILTRES.map(([v, l]) => (
            <button key={v} role="tab" aria-selected={filtre === v} onClick={() => setFiltre(v)}>{l}</button>
          ))}
        </div>
      </section>

      {liste.length === 0 ? (
        <section className="carte">
          <Vide icone={PackageOpen} titre="Aucun produit" texte={produitsVue.length === 0 ? `Aucun produit${libelleVue} pour l’instant : ajoutez-en un, ou passez en vue Tout pour changer l’activité d’un produit existant.` : 'Aucun produit ne correspond à votre recherche.'} />
        </section>
      ) : (
        <div className="grille-catalogue">
          {liste.map((p) => {
            const v = ventesMois.get(p.id)
            const mu = margeUnitaire(p, donnees.matieres || [])
            return (
              <article key={p.id} className={`carte-produit${p.actif ? '' : ' inactive'}`}>
                <div className="carte-produit-visuel">
                  <VisuelProduit produit={p} />
                  {!p.actif && <span className="etiquette-inactif">Désactivé</span>}
                </div>
                <div className="carte-produit-corps">
                  <div className="carte-produit-titre">
                    <h3>{p.nom}</h3>
                    <span className="pastille-categorie">{activite === 'tout' ? `${libelleActivite(activiteProduit(p))} · ` : ''}{categorieProduit(p)}</span>
                  </div>
                  <strong className="carte-produit-prix">{formatFCFA(p.prix)}</strong>
                  {mu && (
                    <p className="carte-produit-cout">Coût de revient {formatCout(mu.cout)} · marge {formatCout(mu.marge)}{mu.taux !== null && ` (${Math.round(mu.taux * 100)} %)`}</p>
                  )}
                  <p className="carte-produit-info">
                    <ShoppingBasket size={14} aria-hidden="true" />
                    {formatNombre(v?.sortis || 0)} vendus ce mois · {formatFCFA(v?.montant || 0)}
                  </p>
                </div>
                <div className="carte-produit-boutons">
                  <button className="btn btn-secondaire btn-compact" onClick={() => ouvrir(p)} aria-label={`Modifier ${p.nom}`}>
                    <Pencil size={14} /> Modifier
                  </button>
                  <button className="btn-icone" onClick={() => basculerActif(p.id)} title={p.actif ? 'Désactiver' : 'Réactiver'} aria-label={`${p.actif ? 'Désactiver' : 'Réactiver'} ${p.nom}`}>
                    <Power size={16} />
                  </button>
                  <button className="btn-icone btn-icone-danger" onClick={() => demanderSuppression(p)} title="Supprimer" aria-label={`Supprimer ${p.nom}`}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modale
        ouverte={!!edition}
        titre={edition?.id ? 'Modifier le produit' : 'Nouveau produit'}
        onFermer={fermer}
        pied={
          <>
            {edition?.id && (
              <button className="btn btn-secondaire btn-danger-texte pied-gauche" onClick={() => demanderSuppression(donnees.produits.find((p) => p.id === edition.id))}>
                <Trash2 size={15} /> Supprimer
              </button>
            )}
            <button className="btn btn-secondaire" onClick={fermer}>Annuler</button>
            <button className="btn btn-principal" type="submit" form="form-produit">
              {edition?.id ? 'Enregistrer' : 'Ajouter le produit'}
            </button>
          </>
        }
      >
        {edition && (
          <form id="form-produit" className="formulaire" onSubmit={enregistrer}>
            <div className="choix-image">
              <div className="choix-image-apercu"><VisuelProduit produit={apercu} /></div>
              <div className="choix-image-options" role="group" aria-label="Image du produit">
                <button type="button" className={`vignette${choixImage === 'auto' ? ' active' : ''}`} title="Automatique (selon le nom)"
                  onClick={() => setEdition({ ...edition, image: undefined })}>
                  <Sparkles size={18} /><span>Auto</span>
                </button>
                {IMAGES_CATALOGUE.map((i) => (
                  <button type="button" key={i.src} className={`vignette${choixImage === i.src ? ' active' : ''}`} title={i.libelle}
                    onClick={() => setEdition({ ...edition, image: i.src })}>
                    <img src={i.src} alt={i.libelle} />
                  </button>
                ))}
                {edition.image?.startsWith('data:') && (
                  <button type="button" className="vignette active" title="Photo importée"><img src={edition.image} alt="Photo importée" /></button>
                )}
                <button type="button" className="vignette" title="Importer une photo" onClick={() => champFichier.current?.click()}>
                  <ImagePlus size={18} /><span>Photo</span>
                </button>
                <button type="button" className={`vignette${choixImage === 'aucune' ? ' active' : ''}`} title="Sans image"
                  onClick={() => setEdition({ ...edition, image: '' })}>
                  <ImageOff size={18} /><span>Aucune</span>
                </button>
                <input ref={champFichier} type="file" accept="image/*" hidden onChange={importerPhoto} />
              </div>
            </div>
            <label className="champ">
              <span>Nom du produit</span>
              <input autoFocus value={edition.nom} onChange={(e) => setEdition({ ...edition, nom: e.target.value })} placeholder="ex. Pain long" />
            </label>
            <div className="champs-2">
              <label className="champ">
                <span>Prix unitaire</span>
                <div className="champ-suffixe">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={edition.prix}
                    onChange={(e) => setEdition({ ...edition, prix: e.target.value })}
                    placeholder="150"
                  />
                  <span>FCFA</span>
                </div>
              </label>
              <label className="champ">
                <span>Catégorie</span>
                <select value={edition.categorie} onChange={(e) => setEdition({ ...edition, categorie: e.target.value, ...(edition.id ? {} : { activite: activiteParCategorie(e.target.value) }) })}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="champ">
                <span>Activité</span>
                <select value={edition.activite} onChange={(e) => setEdition({ ...edition, activite: e.target.value })} aria-label="Activité">
                  {ACTIVITES.map((a) => <option key={a.id} value={a.id}>{a.libelle}</option>)}
                </select>
              </label>
            </div>
            {edition.id && (
              <p className="aide">Un changement de prix s’applique aux prochaines ventes uniquement : l’historique est conservé.</p>
            )}
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>

      <Modale
        ouverte={!!suppression}
        titre={histo?.utilise ? 'Suppression impossible' : 'Supprimer le produit'}
        onFermer={fermerSuppression}
        pied={
          histo?.utilise ? (
            <>
              <button className="btn btn-secondaire" onClick={fermerSuppression}>Fermer</button>
              {suppression?.actif && (
                <button className="btn btn-principal" onClick={() => { basculerActif(suppression.id); fermerSuppression() }}>
                  <Power size={15} /> Désactiver le produit
                </button>
              )}
            </>
          ) : (
            <>
              <button className="btn btn-secondaire" onClick={fermerSuppression}>Annuler</button>
              <button className="btn btn-danger" onClick={supprimer}><Trash2 size={15} /> Supprimer définitivement</button>
            </>
          )
        }
      >
        {suppression && (histo.utilise ? (
          <div className="suppression-produit">
            <div className="alerte alerte-avertissement" role="alert"><TriangleAlert size={18} /> <span><strong>{suppression.nom}</strong> a déjà été utilisé : le supprimer effacerait ses chiffres des inventaires, des rapports et des clôtures passés.</span></div>
            <ul>
              {histo.jours > 0 && <li>{histo.jours} journée{histo.jours > 1 ? 's' : ''} de production ou de vente</li>}
              {histo.tickets > 0 && <li>{histo.tickets} ticket{histo.tickets > 1 ? 's' : ''} de caisse</li>}
              {histo.livraisons > 0 && <li>{histo.livraisons} livraison{histo.livraisons > 1 ? 's' : ''}</li>}
              {histo.invendus > 0 && <li>{histo.invendus} relevé{histo.invendus > 1 ? 's' : ''} d’invendus</li>}
            </ul>
            <p className="discret">
              {suppression.actif
                ? 'Désactivez-le plutôt : il disparaît de la saisie et de la vente, mais son historique est conservé. Vous pourrez le réactiver à tout moment.'
                : 'Il est déjà désactivé : il n’apparaît plus dans la saisie ni dans la vente, et son historique est conservé.'}
            </p>
          </div>
        ) : (
          <p>
            Supprimer <strong>{suppression.nom}</strong> ({formatFCFA(suppression.prix)}) du catalogue ? Ce produit n’a jamais été utilisé : aucune donnée n’est perdue.
            Cette action est définitive.
          </p>
        ))}
      </Modale>
    </>
  )
}
