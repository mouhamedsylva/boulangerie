import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export function EnTetePage({ titre, sousTitre, children }) {
  return (
    <header className="entete-page">
      <div>
        <h1>{titre}</h1>
        {sousTitre && <p>{sousTitre}</p>}
      </div>
      {children && <div className="entete-actions">{children}</div>}
    </header>
  )
}

export function Kpi({ libelle, valeur, unite, icone: Icone, detail, accent, ton }) {
  return (
    <div className={`kpi${accent ? ' kpi-accent' : ''}${ton ? ` kpi-${ton}` : ''}`}>
      <div className="kpi-haut">
        <span className="kpi-libelle">{libelle}</span>
        {Icone && <span className="kpi-icone"><Icone size={18} strokeWidth={2} /></span>}
      </div>
      <div className="kpi-valeur">
        {valeur}
        {unite && <span className="kpi-unite">{unite}</span>}
      </div>
      {detail && <div className="kpi-detail">{detail}</div>}
    </div>
  )
}

export function Badge({ ton = 'neutre', icone: Icone, children }) {
  return (
    <span className={`badge badge-${ton}`}>
      {Icone && <Icone size={13} strokeWidth={2.5} aria-hidden="true" />}
      {children}
    </span>
  )
}

export function Carte({ titre, sousTitre, actions, children, className = '', sansMarge }) {
  return (
    <section className={`carte ${className}`}>
      {(titre || actions) && (
        <div className="carte-entete">
          <div>
            {titre && <h2>{titre}</h2>}
            {sousTitre && <p>{sousTitre}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={sansMarge ? '' : 'carte-corps'}>{children}</div>
    </section>
  )
}

export function Vide({ icone: Icone, titre, texte, action }) {
  return (
    <div className="vide">
      {Icone && <span className="vide-icone"><Icone size={22} /></span>}
      <strong>{titre}</strong>
      {texte && <p>{texte}</p>}
      {action}
    </div>
  )
}

export function Modale({ ouverte, titre, onFermer, children, pied, large }) {
  const fenetre = useRef(null)
  useEffect(() => {
    if (!ouverte) return
    // Une fenêtre de confirmation ouverte au-dessus garde la touche Échap pour elle
    const touche = (e) => {
      if (e.key !== 'Escape') return
      if (document.querySelector('.confirmation') && !fenetre.current?.querySelector('.confirmation')) return
      onFermer()
    }
    // Fenêtres empilées : on rend le défilement tel qu'il était avant
    const avant = document.body.style.overflow
    window.addEventListener('keydown', touche)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', touche)
      document.body.style.overflow = avant
    }
  }, [ouverte, onFermer])

  if (!ouverte) return null
  return (
    <div className="modale-fond" onMouseDown={(e) => e.target === e.currentTarget && onFermer()}>
      <div ref={fenetre} className={`modale${large ? ' modale-large' : ''}`} role="dialog" aria-modal="true" aria-label={titre}>
        <div className="modale-entete">
          <h2>{titre}</h2>
          <button className="btn-icone" onClick={onFermer} aria-label="Fermer"><X size={18} /></button>
        </div>
        <div className="modale-corps">{children}</div>
        {pied && <div className="modale-pied">{pied}</div>}
      </div>
    </div>
  )
}
