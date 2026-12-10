import { useCallback, useMemo, useState } from 'react'
import { Calculator, ChevronLeft, ChevronRight, Coins, PackageOpen, Pencil, Percent, Plus, Trash2, TrendingUp, Wheat } from 'lucide-react'
import { PREMIER_MOIS, ajouterMois, aujourdhui, bornesPeriode, formatFCFA, formatMois, formatNombre, formatPourcent } from '../lib/format'
import { UNITES_MATIERE, coutRecette, formatCout, margeUnitaire, margesPeriode, produitsUtilisant } from '../lib/couts'
import { nouvelId } from '../lib/store'
import { EnTetePage, Kpi, Modale, Vide } from '../components/ui'
import { demander } from '../lib/confirmation'

const nombre = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}
const tonTaux = (t) => (t === null ? '' : t < 0 ? 'texte-danger' : t < 0.2 ? 'texte-avertissement' : 'texte-succes')

// Coût de revient des produits (recettes + matières premières) et marge brute du mois
export default function Couts({ donnees, setDonnees }) {
  const [mois, setMois] = useState(() => aujourdhui().slice(0, 8) + '01')
  const [recette, setRecette] = useState(null) // { produitId, rendement, autresFrais, ingredients: [{ matiereId, quantite }] }
  const [matiere, setMatiere] = useState(null) // { id?, nom, unite, prix }
  const [erreur, setErreur] = useState('')
  const matieres = useMemo(() => [...(donnees.matieres || [])].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), [donnees.matieres])

  const { debut, fin } = bornesPeriode('mois', mois)
  const m = useMemo(() => margesPeriode(donnees, debut, fin), [donnees, debut, fin])
  const lignes = m.lignes
    .filter((l) => l.produit && (l.produit.actif || l.ventes > 0))
    .sort((a, b) => (b.marge ?? -Infinity) - (a.marge ?? -Infinity) || a.nom.localeCompare(b.nom, 'fr'))
  const estMoisCourant = mois.slice(0, 7) === aujourdhui().slice(0, 7)

  // ---------- Recette ----------
  function ouvrirRecette(p) {
    setErreur('')
    const r = p.recette || {}
    setRecette({
      produitId: p.id,
      rendement: r.rendement != null ? String(r.rendement) : '',
      autresFrais: r.autresFrais != null ? String(r.autresFrais) : '',
      ingredients: (r.ingredients?.length ? r.ingredients : [{ matiereId: matieres[0]?.id || '', quantite: '' }]).map((x) => ({ matiereId: x.matiereId, quantite: String(x.quantite ?? '') })),
    })
  }
  const fermerRecette = useCallback(() => setRecette(null), [])
  const produitRecette = recette && donnees.produits.find((p) => p.id === recette.produitId)
  const apercu = recette && coutRecette({
    rendement: nombre(recette.rendement),
    autresFrais: nombre(recette.autresFrais) || 0,
    ingredients: recette.ingredients.filter((x) => x.matiereId).map((x) => ({ matiereId: x.matiereId, quantite: nombre(x.quantite) || 0 })),
  }, matieres)

  function changerIngredient(i, champ, valeur) {
    setRecette((r) => ({ ...r, ingredients: r.ingredients.map((x, j) => (j === i ? { ...x, [champ]: valeur } : x)) }))
  }

  function enregistrerRecette(e) {
    e.preventDefault()
    const rendement = nombre(recette.rendement)
    if (!(rendement > 0)) return setErreur('Indiquez combien de pièces donne cette recette (nombre supérieur à 0).')
    const autresFrais = recette.autresFrais.trim() === '' ? 0 : nombre(recette.autresFrais)
    if (!(autresFrais >= 0)) return setErreur('Les autres frais doivent être un nombre positif.')
    const ingredients = recette.ingredients.filter((x) => x.matiereId && String(x.quantite).trim() !== '')
    if (ingredients.some((x) => !(nombre(x.quantite) > 0))) return setErreur('Chaque quantité doit être un nombre supérieur à 0.')
    if (new Set(ingredients.map((x) => x.matiereId)).size !== ingredients.length) return setErreur('Une même matière apparaît deux fois : regroupez les quantités.')
    if (!ingredients.length && autresFrais === 0) return setErreur('Ajoutez au moins une matière première ou des frais.')
    const valeur = { rendement, autresFrais, ingredients: ingredients.map((x) => ({ matiereId: x.matiereId, quantite: nombre(x.quantite) })) }
    const id = recette.produitId
    setDonnees((d) => ({ ...d, produits: d.produits.map((p) => (p.id === id ? { ...p, recette: valeur } : p)) }))
    fermerRecette()
  }

  async function supprimerRecette() {
    if (!(await demander({ titre: 'Retirer la recette', message: `Retirer la recette de ${produitRecette.nom} ?`, details: 'Son coût de revient ne sera plus calculé.', confirmer: 'Retirer', danger: true }))) return
    const id = recette.produitId
    setDonnees((d) => ({
      ...d,
      produits: d.produits.map((p) => {
        if (p.id !== id) return p
        const copie = { ...p }
        delete copie.recette
        return copie
      }),
    }))
    fermerRecette()
  }

  // ---------- Matières premières ----------
  function ouvrirMatiere(x) {
    setErreur('')
    setMatiere(x ? { id: x.id, nom: x.nom, unite: x.unite, prix: String(x.prix) } : { nom: '', unite: 'kg', prix: '' })
  }
  const fermerMatiere = useCallback(() => setMatiere(null), [])

  function enregistrerMatiere(e) {
    e.preventDefault()
    const nom = matiere.nom.trim().replace(/\s+/g, ' ')
    const prix = nombre(matiere.prix)
    if (!nom) return setErreur('Indiquez le nom de la matière première.')
    if (!(prix >= 0) || matiere.prix.trim() === '') return setErreur('Indiquez le prix d’achat pour une unité (nombre positif).')
    if (matieres.some((x) => x.id !== matiere.id && x.nom.toLowerCase() === nom.toLowerCase())) return setErreur('Cette matière première existe déjà.')
    const valeurs = { nom, unite: matiere.unite, prix: Math.round(prix * 100) / 100, majLe: new Date().toISOString() }
    setDonnees((d) => ({
      ...d,
      matieres: matiere.id
        ? (d.matieres || []).map((x) => (x.id === matiere.id ? { ...x, ...valeurs } : x))
        : [...(d.matieres || []), { id: nouvelId(), ...valeurs }],
    }))
    fermerMatiere()
  }

  async function supprimerMatiere(x) {
    const utilise = produitsUtilisant(donnees.complet || donnees, x.id)
    if (utilise.length) {
      window.alert(`${x.nom} est utilisé dans la recette de : ${utilise.map((p) => p.nom).join(', ')}.\n\nRetirez-le de ces recettes avant de le supprimer.`)
      return
    }
    if (!(await demander({ titre: 'Supprimer la matière première', message: `Supprimer ${x.nom} ?`, confirmer: 'Supprimer', danger: true }))) return
    setDonnees((d) => ({ ...d, matieres: (d.matieres || []).filter((y) => y.id !== x.id) }))
    fermerMatiere()
  }

  const t = m.total
  return (
    <>
      <EnTetePage titre="Coûts et marges" sousTitre="Coût de revient de chaque produit et marge brute réelle">
        <div className="navigateur-date">
          <button className="btn-icone" onClick={() => setMois(ajouterMois(mois, -1))} disabled={mois <= PREMIER_MOIS} aria-label="Mois précédent"><ChevronLeft size={18} /></button>
          <span className="mois-affiche">{formatMois(mois)}</span>
          <button className="btn-icone" onClick={() => setMois(ajouterMois(mois, 1))} disabled={estMoisCourant} aria-label="Mois suivant"><ChevronRight size={18} /></button>
        </div>
      </EnTetePage>

      <div className="grille-kpi">
        <Kpi accent libelle="Marge brute" valeur={formatNombre(t.marge)} unite="FCFA" icone={TrendingUp}
          detail={<span className="discret">Ventes − coût de production · {formatMois(mois).toLowerCase()}</span>} />
        <Kpi libelle="Taux de marge" valeur={t.taux === null ? '—' : formatPourcent(t.taux)} icone={Percent}
          detail={<span className="discret">Part des ventes qui reste après les matières et frais</span>} />
        <Kpi libelle="Ventes (produits chiffrés)" valeur={formatNombre(t.ventes)} unite="FCFA" icone={Coins}
          detail={<span className="discret">{m.sansRecette.nombre ? `+ ${formatFCFA(m.sansRecette.ventes)} de produits sans recette` : 'Tous les produits ont une recette'}</span>} />
        <Kpi libelle="Coût de production" valeur={formatNombre(t.cout)} unite="FCFA" icone={Calculator}
          detail={<span className="discret">Pains fabriqués et livrés à part, invendus compris</span>} />
      </div>

      {m.sansRecette.noms.length > 0 && (
        <div className="alerte alerte-avertissement" role="status">
          <Wheat size={18} />
          <div>
            <strong>{m.sansRecette.noms.length} produit{m.sansRecette.noms.length > 1 ? 's' : ''} sans recette</strong>
            <p>{m.sansRecette.noms.join(', ')} : leur coût n’est pas encore calculé. Ajoutez d’abord vos matières premières, puis la recette de chaque produit.</p>
          </div>
        </div>
      )}

      <section className="carte">
        <div className="carte-entete">
          <h2>Marge par produit</h2>
          <p className="discret">Coût d’une pièce selon sa recette, et marge réalisée sur {formatMois(mois).toLowerCase()}.</p>
        </div>
        {lignes.length === 0 ? (
          <Vide icone={PackageOpen} titre="Aucun produit" texte="Ajoutez des produits dans la page Produits." />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau tableau-couts">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th className="num">Prix</th>
                  <th className="num">Coût / pièce</th>
                  <th className="num">Marge / pièce</th>
                  <th className="num">Produits</th>
                  <th className="num">Ventes</th>
                  <th className="num">Coût</th>
                  <th className="num">Marge brute</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => {
                  const mu = margeUnitaire(l.produit, matieres)
                  return (
                    <tr key={l.id}>
                      <td><strong>{l.nom}</strong>{!l.produit.actif && <span className="discret"> (désactivé)</span>}</td>
                      <td className="num">{formatFCFA(l.prix)}</td>
                      <td className="num">{mu ? formatCout(mu.cout) : <span className="discret">pas de recette</span>}</td>
                      <td className={`num ${mu ? tonTaux(mu.taux) : ''}`}>{mu ? <>{formatCout(mu.marge)} <small>({mu.taux === null ? '—' : formatPourcent(mu.taux)})</small></> : '—'}</td>
                      <td className="num">{formatNombre(l.produits)}</td>
                      <td className="num">{formatFCFA(l.ventes)}</td>
                      <td className="num">{l.cout === null ? '—' : formatCout(l.cout)}</td>
                      <td className={`num fort ${tonTaux(l.taux)}`}>{l.marge === null ? '—' : <>{formatCout(l.marge)}{l.taux !== null && <small> ({formatPourcent(l.taux)})</small>}</>}</td>
                      <td className="col-actions">
                        <button className="btn btn-secondaire btn-compact" onClick={() => ouvrirRecette(l.produit)} disabled={!matieres.length && !l.produit.recette}
                          title={!matieres.length ? 'Ajoutez d’abord une matière première' : undefined}>
                          <Pencil size={14} /> {l.produit.recette ? 'Recette' : 'Ajouter la recette'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5}><strong>Total des produits avec recette</strong></td>
                  <td className="num">{formatFCFA(t.ventes)}</td>
                  <td className="num">{formatCout(t.cout)}</td>
                  <td className={`num fort ${tonTaux(t.taux)}`}>{formatCout(t.marge)}{t.taux !== null && <small> ({formatPourcent(t.taux)})</small>}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="aide carte-corps">
          Marge brute = ventes − coût des pains produits (fabriqués pour la boutique et livrés « à part »). Les invendus coûtent sans rapporter : ils sont compris dans le coût.
          Le calcul utilise les prix actuels des matières. Les dépenses générales (loyer, salaires fixes…) restent dans « Dépenses » et le résultat du tableau de bord.
        </p>
      </section>

      <section className="carte">
        <div className="carte-entete carte-entete-actions">
          <div>
            <h2>Matières premières</h2>
            <p className="discret">Prix d’achat pour une unité. Mettez-le à jour quand le prix change : tous les coûts sont recalculés.</p>
          </div>
          <button className="btn btn-principal" onClick={() => ouvrirMatiere(null)}><Plus size={16} /> Nouvelle matière</button>
        </div>
        {matieres.length === 0 ? (
          <Vide icone={Wheat} titre="Aucune matière première" texte="Ajoutez la farine, la levure, le sel, le sucre… avec leur prix d’achat (ex. Farine : 1 sac de 50 kg = 18 000 FCFA → 360 FCFA le kg)." />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau">
              <thead><tr><th>Matière</th><th>Unité</th><th className="num">Prix d’une unité</th><th className="num">Utilisée dans</th><th></th></tr></thead>
              <tbody>
                {matieres.map((x) => {
                  const n = produitsUtilisant(donnees.complet || donnees, x.id).length
                  return (
                    <tr key={x.id}>
                      <td><strong>{x.nom}</strong></td>
                      <td>{x.unite}</td>
                      <td className="num">{formatCout(x.prix)} <span className="discret">/ {x.unite}</span></td>
                      <td className="num">{n ? `${n} recette${n > 1 ? 's' : ''}` : <span className="discret">aucune</span>}</td>
                      <td className="col-actions">
                        <button className="btn-icone" onClick={() => ouvrirMatiere(x)} aria-label={`Modifier ${x.nom}`}><Pencil size={16} /></button>
                        <button className="btn-icone btn-icone-danger" onClick={() => supprimerMatiere(x)} aria-label={`Supprimer ${x.nom}`}><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---------- Recette d'un produit ---------- */}
      <Modale
        ouverte={!!recette}
        large
        titre={produitRecette ? `Recette : ${produitRecette.nom}` : 'Recette'}
        onFermer={fermerRecette}
        pied={
          <>
            {produitRecette?.recette && <button className="btn btn-secondaire btn-danger-texte pied-gauche" onClick={supprimerRecette}><Trash2 size={15} /> Retirer la recette</button>}
            <button className="btn btn-secondaire" onClick={fermerRecette}>Annuler</button>
            <button className="btn btn-principal" type="submit" form="form-recette">Enregistrer la recette</button>
          </>
        }
      >
        {recette && (
          <form id="form-recette" className="formulaire" onSubmit={enregistrerRecette}>
            <p className="aide">Indiquez les quantités utilisées pour une fournée (ou un pétrin), et le nombre de pièces obtenues. Exemple : 50 kg de farine, 1 kg de levure, 1 kg de sel → 600 pains.</p>
            <div className="champ">
              <span>Matières premières utilisées</span>
              <div className="lignes-recette">
                {recette.ingredients.map((x, i) => {
                  const mat = matieres.find((y) => y.id === x.matiereId)
                  const cout = mat ? (nombre(x.quantite) || 0) * mat.prix : 0
                  return (
                    <div className="ligne-recette" key={i}>
                      <select value={x.matiereId} onChange={(e) => changerIngredient(i, 'matiereId', e.target.value)} aria-label="Matière première">
                        {!mat && <option value="">{x.matiereId ? 'Matière supprimée' : 'Choisir…'}</option>}
                        {matieres.map((y) => <option key={y.id} value={y.id}>{y.nom}</option>)}
                      </select>
                      <div className="champ-suffixe">
                        <input type="text" inputMode="decimal" placeholder="Quantité" value={x.quantite} aria-label="Quantité"
                          onChange={(e) => changerIngredient(i, 'quantite', e.target.value)} />
                        <span>{mat?.unite || ''}</span>
                      </div>
                      <span className="num">{formatCout(cout)}</span>
                      <button type="button" className="btn-icone" aria-label="Retirer la matière" disabled={recette.ingredients.length === 1}
                        onClick={() => setRecette((r) => ({ ...r, ingredients: r.ingredients.filter((_, j) => j !== i) }))}><Trash2 size={16} /></button>
                    </div>
                  )
                })}
              </div>
              <div>
                <button type="button" className="btn-lien" disabled={!matieres.length}
                  onClick={() => setRecette((r) => ({ ...r, ingredients: [...r.ingredients, { matiereId: matieres.find((y) => !r.ingredients.some((z) => z.matiereId === y.id))?.id || matieres[0]?.id || '', quantite: '' }] }))}>
                  <Plus size={14} /> Ajouter une matière
                </button>
              </div>
            </div>
            <div className="champs-2">
              <label className="champ">
                <span>Autres frais de la fournée <em className="facultatif">facultatif</em></span>
                <div className="champ-suffixe">
                  <input type="text" inputMode="decimal" placeholder="0" value={recette.autresFrais} onChange={(e) => setRecette({ ...recette, autresFrais: e.target.value })} />
                  <span>FCFA</span>
                </div>
                <span className="sous-texte">Gaz, électricité, main-d’œuvre payée à la fournée…</span>
              </label>
              <label className="champ">
                <span>Pièces obtenues</span>
                <div className="champ-suffixe">
                  <input type="text" inputMode="numeric" placeholder="ex. 600" value={recette.rendement} onChange={(e) => setRecette({ ...recette, rendement: e.target.value })} />
                  <span>pièces</span>
                </div>
              </label>
            </div>
            {apercu && (
              <div className="apercu-cout">
                <div><span className="discret">Coût de la fournée</span><strong>{formatCout(apercu.total)}</strong></div>
                <div><span className="discret">Coût d’une pièce</span><strong>{formatCout(apercu.unitaire)}</strong></div>
                {produitRecette && apercu.unitaire !== null && (
                  <div>
                    <span className="discret">Marge sur une pièce à {formatFCFA(produitRecette.prix)}</span>
                    <strong className={tonTaux(produitRecette.prix > 0 ? (produitRecette.prix - apercu.unitaire) / produitRecette.prix : null)}>
                      {formatCout(produitRecette.prix - apercu.unitaire)}{produitRecette.prix > 0 && ` (${formatPourcent((produitRecette.prix - apercu.unitaire) / produitRecette.prix)})`}
                    </strong>
                  </div>
                )}
              </div>
            )}
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>

      {/* ---------- Matière première ---------- */}
      <Modale
        ouverte={!!matiere}
        titre={matiere?.id ? 'Modifier la matière première' : 'Nouvelle matière première'}
        onFermer={fermerMatiere}
        pied={
          <>
            <button className="btn btn-secondaire" onClick={fermerMatiere}>Annuler</button>
            <button className="btn btn-principal" type="submit" form="form-matiere">Enregistrer</button>
          </>
        }
      >
        {matiere && (
          <form id="form-matiere" className="formulaire" onSubmit={enregistrerMatiere}>
            <label className="champ">
              <span>Nom</span>
              <input autoFocus value={matiere.nom} onChange={(e) => setMatiere({ ...matiere, nom: e.target.value })} placeholder="ex. Farine de blé" />
            </label>
            <div className="champs-2">
              <label className="champ">
                <span>Unité</span>
                <select value={matiere.unite} onChange={(e) => setMatiere({ ...matiere, unite: e.target.value })}>
                  {UNITES_MATIERE.map((u) => <option key={u}>{u}</option>)}
                </select>
              </label>
              <label className="champ">
                <span>Prix d’une unité</span>
                <div className="champ-suffixe">
                  <input type="text" inputMode="decimal" value={matiere.prix} onChange={(e) => setMatiere({ ...matiere, prix: e.target.value })} placeholder="ex. 360" />
                  <span>FCFA / {matiere.unite}</span>
                </div>
              </label>
            </div>
            <p className="aide">Astuce : achetée en sac de 50 kg à 18 000 FCFA, la farine coûte 18 000 ÷ 50 = 360 FCFA le kg.</p>
            {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
          </form>
        )}
      </Modale>
    </>
  )
}
