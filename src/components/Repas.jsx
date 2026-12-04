import { Utensils } from 'lucide-react'
import { formatFCFA } from '../lib/format'
import { REPAS, avecRepas, repasDuJour, totalRepas } from '../lib/repas'

// Repas du personnel (facultatif) : somme prise pour le petit-déjeuner et le déjeuner.
// Le total est retiré de la vente totale de pain du jour.
export default function ChampRepas({ donnees, setDonnees, date, verrouille }) {
  const jour = repasDuJour(donnees, date)
  const total = totalRepas(jour)

  const changer = (champ, v) => {
    const n = v === '' ? undefined : Math.max(0, parseInt(v, 10) || 0)
    setDonnees((d) => avecRepas(d, date, champ, n))
  }

  return (
    <section className="carte champ-farine champ-repas">
      <span className="kpi-icone"><Utensils size={18} /></span>
      <div className="champ-farine-lignes">
        {REPAS.map((r) => (
          <div key={r.id} className="ligne-farine">
            <label htmlFor={`repas-${r.id}`}>
              <strong>{r.libelle} du personnel</strong>
              <span className="discret">Somme prise pour le {r.libelle.toLowerCase()} (facultatif)</span>
            </label>
            <div className="champ-suffixe">
              <input
                id={`repas-${r.id}`}
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                placeholder="0"
                disabled={verrouille}
                value={jour[r.id] ?? ''}
                onFocus={(e) => e.target.select()}
                onChange={(e) => changer(r.id, e.target.value)}
              />
              <span>FCFA</span>
            </div>
            <span className="discret champ-farine-aide">{jour[r.id] == null ? 'Non saisi' : 'Retiré de la vente'}</span>
          </div>
        ))}
        {total > 0 && (
          <p className="repas-total">
            Total des repas : <strong>{formatFCFA(total)}</strong>, retiré de la vente totale de pain du jour.
          </p>
        )}
      </div>
    </section>
  )
}
