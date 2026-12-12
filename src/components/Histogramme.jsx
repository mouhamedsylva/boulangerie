import { useState } from 'react'
import { formatFCFA, formatJourCourt, formatNombre, formatDateLongue } from '../lib/format'

function maxArrondi(v) {
  if (v <= 0) return 1000
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
}

// Chiffre d'affaires par jour. p.parts = [{ id, libelle, montant }] (vue « Tout ») :
// la barre est empilée, une part par activité ; sans parts, une seule couleur.
export default function Histogramme({ serie, dateMiseEnAvant, mot = 'pain' }) {
  const [survol, setSurvol] = useState(null)
  // Une part négative (repas supérieurs aux ventes) ne se dessine pas
  const hauteur = (p) => (p.parts ? p.parts.reduce((t, a) => t + Math.max(0, a.montant), 0) : Math.max(0, p.montant))
  const max = maxArrondi(Math.max(...serie.map(hauteur)))
  const parts = serie[0]?.parts

  return (
    <div className="histo">
      {parts && (
        <div className="legende-activites histo-legende">
          {parts.map((a) => <span key={a.id}><span className={`point-activite point-${a.id}`} aria-hidden="true" />{a.libelle}</span>)}
        </div>
      )}
      <div className="histo-zone" role="img" aria-label="Chiffre d'affaires des 7 derniers jours">
        {[1, 0.5, 0].map((t) => (
          <div key={t} className="histo-grille" style={{ bottom: `${t * 100}%` }}>
            <span>{formatNombre(max * t)}</span>
          </div>
        ))}
        <div className="histo-barres">
          {serie.map((p, i) => (
            <div
              key={p.date}
              className="histo-col"
              tabIndex={0}
              onMouseEnter={() => setSurvol(i)}
              onMouseLeave={() => setSurvol(null)}
              onFocus={() => setSurvol(i)}
              onBlur={() => setSurvol(null)}
            >
              {p.date === dateMiseEnAvant && p.montant > 0 && survol !== i && (
                <span className="histo-etiquette" style={{ bottom: `calc(${(hauteur(p) / max) * 100}% + 6px)` }}>
                  {formatNombre(p.montant)}
                </span>
              )}
              <div
                className={`histo-barre${p.parts ? ' histo-pile' : ''}${survol === i ? ' survol' : ''}`}
                style={{ height: `${(hauteur(p) / max) * 100}%` }}
              >
                {p.parts?.filter((a) => a.montant > 0).map((a) => (
                  <span key={a.id} className={`histo-part part-${a.id}`} style={{ flexGrow: a.montant }} />
                ))}
              </div>
              {survol === i && (
                <div className="histo-infobulle" style={{ bottom: `calc(${(hauteur(p) / max) * 100}% + 10px)` }}>
                  <span>{formatDateLongue(p.date)}</span>
                  <strong>{formatFCFA(p.montant)}</strong>
                  {p.parts?.map((a) => (
                    <span key={a.id}><span className={`point-activite point-${a.id}`} aria-hidden="true" />{a.libelle} : {formatFCFA(a.montant)}</span>
                  ))}
                  <span>{formatNombre(p.vendu)} {mot}s vendus</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="histo-axe-x">
        {serie.map((p) => (
          <span key={p.date} className={p.date === dateMiseEnAvant ? 'actif' : ''}>{formatJourCourt(p.date)}</span>
        ))}
      </div>
      <div className="visuellement-cache">
      <table>
        <caption>Chiffre d'affaires par jour</caption>
        <tbody>
          {serie.map((p) => (
            <tr key={p.date}><th>{formatDateLongue(p.date)}</th><td>{formatFCFA(p.montant)}</td>{p.parts?.map((a) => <td key={a.id}>{a.libelle} : {formatFCFA(a.montant)}</td>)}</tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  )
}
