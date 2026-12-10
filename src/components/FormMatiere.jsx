import { useState } from 'react'
import { Modale } from './ui'
import { UNITES_MATIERE } from '../lib/matieres'
import { nouvelId } from '../lib/store'

const nombre = (v) => {
  const x = Number(String(v ?? '').replace(',', '.'))
  return Number.isFinite(x) ? x : NaN
}

// Ajout / modification d'une matière première (page Stock matières)
// matiere : objet existant, ou {} pour une nouvelle matière
export default function FormMatiere({ matiere, donnees, setDonnees, onFermer }) {
  const [f, setF] = useState(() => ({
    id: matiere.id,
    nom: matiere.nom || '',
    unite: matiere.unite || 'kg',
    prix: matiere.prix != null ? String(matiere.prix) : '',
    seuil: matiere.seuil != null ? String(matiere.seuil) : '',
    lieeFarine: !!matiere.lieeFarine,
  }))
  const [erreur, setErreur] = useState('')
  const matieres = donnees.matieres || []

  function enregistrer(e) {
    e.preventDefault()
    const nom = f.nom.trim().replace(/\s+/g, ' ')
    const prix = nombre(f.prix)
    const seuil = f.seuil.trim() === '' ? null : nombre(f.seuil)
    if (!nom) return setErreur('Indiquez le nom de la matière première.')
    if (f.prix.trim() === '' || !(prix >= 0)) return setErreur('Indiquez le prix d’achat pour une unité (nombre positif).')
    if (seuil !== null && !(seuil >= 0)) return setErreur('Le seuil d’alerte doit être un nombre positif.')
    if (matieres.some((x) => x.id !== f.id && x.nom.toLowerCase() === nom.toLowerCase())) return setErreur('Cette matière première existe déjà.')
    if (f.lieeFarine && matieres.some((x) => x.id !== f.id && x.lieeFarine)) return setErreur('Une autre matière est déjà liée à la farine saisie chaque jour.')
    const valeurs = { nom, unite: f.unite, prix: Math.round(prix * 100) / 100, seuil, lieeFarine: f.lieeFarine || undefined, majLe: new Date().toISOString() }
    if (valeurs.seuil === null) delete valeurs.seuil
    if (!valeurs.lieeFarine) delete valeurs.lieeFarine
    setDonnees((d) => ({
      ...d,
      matieres: f.id
        ? (d.matieres || []).map((x) => {
            if (x.id !== f.id) return x
            const suite = { ...x, ...valeurs }
            if (valeurs.seuil === undefined) delete suite.seuil
            if (!valeurs.lieeFarine) delete suite.lieeFarine
            return suite
          })
        : [...(d.matieres || []), { id: nouvelId(), ...valeurs }],
    }))
    onFermer()
  }

  const farineCompatible = ['kg', 'g', 'sac'].includes(f.unite)
  return (
    <Modale
      ouverte
      titre={f.id ? 'Modifier la matière première' : 'Nouvelle matière première'}
      onFermer={onFermer}
      pied={
        <>
          <button className="btn btn-secondaire" onClick={onFermer}>Annuler</button>
          <button className="btn btn-principal" type="submit" form="form-matiere">Enregistrer</button>
        </>
      }
    >
      <form id="form-matiere" className="formulaire" onSubmit={enregistrer}>
        <label className="champ">
          <span>Nom</span>
          <input autoFocus value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} placeholder="ex. Farine de blé" />
        </label>
        <div className="champs-2">
          <label className="champ">
            <span>Unité</span>
            <select value={f.unite} onChange={(e) => setF({ ...f, unite: e.target.value })}>
              {UNITES_MATIERE.map((u) => <option key={u}>{u}</option>)}
            </select>
          </label>
          <label className="champ">
            <span>Prix d’une unité</span>
            <div className="champ-suffixe">
              <input type="text" inputMode="decimal" value={f.prix} onChange={(e) => setF({ ...f, prix: e.target.value })} placeholder="ex. 360" aria-label="Prix d’une unité" />
              <span>FCFA / {f.unite}</span>
            </div>
          </label>
        </div>
        <label className="champ">
          <span>Seuil d’alerte <em className="facultatif">facultatif</em></span>
          <div className="champ-suffixe">
            <input type="text" inputMode="decimal" value={f.seuil} onChange={(e) => setF({ ...f, seuil: e.target.value })} placeholder="ex. 100" aria-label="Seuil d’alerte" />
            <span>{f.unite}</span>
          </div>
          <span className="sous-texte">Sous cette quantité, le stock est signalé « bas » (tableau de bord et page Stock).</span>
        </label>
        <label className="case-a-cocher">
          <input type="checkbox" checked={f.lieeFarine} disabled={!farineCompatible} onChange={(e) => setF({ ...f, lieeFarine: e.target.checked })} />
          <span>
            C’est la farine saisie chaque jour
            <span className="discret"> (les kilos notés dans la Saisie journalière servent de consommation réelle{farineCompatible ? '' : ' : unité kg, g ou sac'})</span>
          </span>
        </label>
        <p className="aide">Astuce : achetée en sac de 50 kg à 18 000 FCFA, la farine coûte 18 000 ÷ 50 = 360 FCFA le kg.</p>
        {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
      </form>
    </Modale>
  )
}
