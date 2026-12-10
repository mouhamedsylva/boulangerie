import { useState } from 'react'
import { formatFCFA, formatJourCourt, formatNombre, formatDateLongue } from '../lib/format'

function maxArrondi(v) {
  if (v <= 0) return 1000
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
}

// Histogramme une série : chiffre d'affaires par jour
export default function Histogramme({ serie, dateMiseEnAvant, mot = 'pain' }) {
  const [survol, setSurvol] = useState(null)
  const max = maxArrondi(Math.max(...serie.map((p) => p.montant)))

  return (
    <div className="histo">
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
                <span className="histo-etiquette" style={{ bottom: `calc(${(p.montant / max) * 100}% + 6px)` }}>
                  {formatNombre(p.montant)}
                </span>
              )}
              <div
                className={`histo-barre${survol === i ? ' survol' : ''}`}
                style={{ height: `${(p.montant / max) * 100}%` }}
              />
              {survol === i && (
                <div className="histo-infobulle" style={{ bottom: `calc(${(p.montant / max) * 100}% + 10px)` }}>
                  <span>{formatDateLongue(p.date)}</span>
                  <strong>{formatFCFA(p.montant)}</strong>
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
      <table className="visuellement-cache">
        <caption>Chiffre d'affaires par jour</caption>
        <tbody>
          {serie.map((p) => (
            <tr key={p.date}><th>{formatDateLongue(p.date)}</th><td>{formatFCFA(p.montant)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
