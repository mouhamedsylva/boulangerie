import { CakeSlice, Layers, Wheat } from 'lucide-react'
import { VUES } from '../lib/activite'

const ICONES = { boulangerie: Wheat, patisserie: CakeSlice, tout: Layers }

// Boulangerie | Pâtisserie | Tout : chiffres de chaque activité, ou le total général
export default function SelecteurActivite({ valeur, onChange }) {
  return (
    <div className="selecteur-activite" role="tablist" aria-label="Activité">
      {VUES.map(({ id, libelle }) => {
        const Icone = ICONES[id]
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={valeur === id}
            className={`selecteur-activite-${id}${valeur === id ? ' actif' : ''}`}
            onClick={() => onChange(id)}
          >
            <Icone size={16} /> {libelle}
          </button>
        )
      })}
    </div>
  )
}
