import { useEffect, useState } from 'react'
import {
  ArrowLeft, Banknote, CircleCheck, Minus, Plus, ReceiptText, Search, ShoppingCart, Smartphone, Store, Trash2, TriangleAlert, Undo2, X,
} from 'lucide-react'
import { aujourdhui, formatDateLongue, formatFCFA, formatNombre } from '../lib/format'
import {
  MODES_PAIEMENT, annulerTicket, enregistrerTicket, heureTicket, libelleMode, numeroTicket, prixDuJour, stockDisponible,
} from '../lib/caisse'
import { categorieProduit } from '../lib/produits'
import { nouvelId } from '../lib/store'
import VisuelProduit from './VisuelProduit'
import { CARS, aDeuxCars, carParDefaut } from '../lib/cars'
import { demander } from '../lib/confirmation'

// Montants rapides proposés pour le paiement en espèces
function montantsRapides(total) {
  if (!total) return []
  const arrondi = (pas) => Math.ceil(total / pas) * pas
  return [...new Set([total, arrondi(500), arrondi(1000), arrondi(2000), arrondi(5000), arrondi(10000)])]
    .filter((m) => m >= total)
    .slice(0, 4)
}

// Caisse enregistreuse : vente au comptoir ticket par ticket
// Confirmation avant de fermer la caisse avec un ticket en cours
const ABANDON = { titre: 'Abandonner le ticket', message: 'Un ticket est en cours. Fermer la caisse l’abandonne : rien ne sera enregistré.', confirmer: 'Abandonner le ticket', annuler: 'Continuer la vente', danger: true }

export default function Caisse({ donnees, setDonnees, onFermer }) {
  const date = aujourdhui()
  const [panier, setPanier] = useState([]) // [{ produitId, quantite }]
  const [recherche, setRecherche] = useState('')
  const [categorie, setCategorie] = useState('Tous')
  const [mode, setMode] = useState('especes')
  const [recu, setRecu] = useState('')
  const [ticketValide, setTicketValide] = useState(null)
  const [vueMobile, setVueMobile] = useState('produits')
  const [historique, setHistorique] = useState(false)
  // Car du matin / du soir : les ventes des produits à deux cars vont sur ce car
  const [car, setCar] = useState(carParDefaut)

  const produits = donnees.produits.filter((p) => p.actif).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  const avecCars = produits.some(aDeuxCars)
  const categories = ['Tous', ...new Set(produits.map(categorieProduit))]
  const q = recherche.trim().toLowerCase()
  const visibles = produits.filter(
    (p) => (categorie === 'Tous' || categorieProduit(p) === categorie) && (!q || p.nom.toLowerCase().includes(q)),
  )

  const lignes = panier.map((x) => {
    const p = donnees.produits.find((pp) => pp.id === x.produitId)
    const prix = prixDuJour(donnees, date, p)
    const dispo = stockDisponible(donnees, date, p.id, car)
    return { ...x, p, prix, sousTotal: prix * x.quantite, depasse: dispo != null && x.quantite > dispo, dispo }
  })
  const total = lignes.reduce((t, l) => t + l.sousTotal, 0)
  const articles = lignes.reduce((t, l) => t + l.quantite, 0)
  const montantRecu = parseInt(recu, 10) || 0
  const rendu = montantRecu - total
  const paiementOk = total > 0 && (mode !== 'especes' || !recu || montantRecu >= total)

  const ticketsDuJour = (donnees.ventes || []).filter((t) => t.date === date).sort((a, b) => b.le.localeCompare(a.le))
  const nbTickets = ticketsDuJour.filter((t) => !t.annule).length
  const caisseDuJour = ticketsDuJour.filter((t) => !t.annule).reduce((s, t) => s + t.total, 0)

  // Fermeture : Échap, avec confirmation si un ticket est en cours
  async function fermer() {
    if (panier.length && !(await demander(ABANDON))) return
    onFermer()
  }
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])
  useEffect(() => {
    const touche = async (e) => {
      if (e.key !== 'Escape' || document.querySelector('.confirmation')) return
      if (panier.length && !(await demander(ABANDON))) return
      onFermer()
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [panier.length, onFermer])

  function ajouter(produitId, n = 1) {
    setTicketValide(null)
    setPanier((pa) => {
      const ex = pa.find((x) => x.produitId === produitId)
      if (!ex) return n > 0 ? [...pa, { produitId, quantite: n }] : pa
      return pa
        .map((x) => (x.produitId === produitId ? { ...x, quantite: x.quantite + n } : x))
        .filter((x) => x.quantite > 0)
    })
  }
  function fixerQuantite(produitId, valeur) {
    const n = Math.max(0, parseInt(valeur, 10) || 0)
    setPanier((pa) => pa.map((x) => (x.produitId === produitId ? { ...x, quantite: n } : x)))
  }
  const retirer = (produitId) => setPanier((pa) => pa.filter((x) => x.produitId !== produitId))
  function vider() {
    setPanier([])
    setRecu('')
  }

  function encaisser() {
    const lignesTicket = lignes
      .filter((l) => l.quantite > 0)
      .map((l) => ({ produitId: l.p.id, nom: l.p.nom, quantite: l.quantite, prix: l.prix }))
    if (!lignesTicket.length) return
    const ticket = {
      id: nouvelId(),
      numero: numeroTicket(donnees, date),
      date,
      le: new Date().toISOString(),
      lignes: lignesTicket,
      total,
      mode,
      recu: mode === 'especes' && montantRecu ? montantRecu : null,
      annule: false,
      ...(lignesTicket.some((x) => aDeuxCars(donnees.produits.find((p) => p.id === x.produitId))) ? { car } : {}),
    }
    setDonnees((d) => enregistrerTicket(d, ticket))
    setTicketValide(ticket)
    setPanier([])
    setRecu('')
    setMode('especes')
    setVueMobile('ticket')
  }

  async function annuler(t) {
    if (!(await demander({ titre: 'Annuler le ticket', message: `Annuler le ticket ${t.numero} (${formatFCFA(t.total)}) ?`, details: 'Les quantités seront retirées des ventes du jour.', confirmer: 'Annuler le ticket', annuler: 'Garder le ticket', danger: true }))) return
    setDonnees((d) => annulerTicket(d, t.id))
  }

  const qtePanier = (id) => panier.find((x) => x.produitId === id)?.quantite || 0

  return (
    <div className="caisse-fond" onMouseDown={(e) => e.target === e.currentTarget && fermer()}>
      <div className={`caisse vue-${vueMobile}`} role="dialog" aria-modal="true" aria-label="Caisse">
        {/* ---------- Produits ---------- */}
        <section className="caisse-produits">
          <header className="caisse-entete">
            <div className="caisse-titre">
              <span className="caisse-logo"><Store size={20} /></span>
              <div>
                <h2>Caisse</h2>
                <p>{formatDateLongue(date)} · {nbTickets} ticket{nbTickets > 1 ? 's' : ''} · {formatFCFA(caisseDuJour)}</p>
              </div>
            </div>
            {avecCars && (
              <div className="segment caisse-car" role="tablist" aria-label="Car">
                {CARS.map((c) => (
                  <button type="button" role="tab" key={c.id} aria-selected={car === c.id} onClick={() => setCar(c.id)}>{c.libelle}</button>
                ))}
              </div>
            )}
            <button className="btn-icone caisse-fermer" onClick={fermer} aria-label="Fermer la caisse"><X size={20} /></button>
          </header>

          <div className="caisse-filtres">
            <label className="champ-recherche">
              <Search size={17} aria-hidden="true" />
              <input placeholder="Rechercher un produit…" value={recherche} onChange={(e) => setRecherche(e.target.value)} aria-label="Rechercher un produit" />
            </label>
            {categories.length > 2 && (
              <div className="puces-articles">
                {categories.map((c) => (
                  <button key={c} type="button" className={`puce${categorie === c ? ' active' : ''}`} onClick={() => setCategorie(c)}>{c}</button>
                ))}
              </div>
            )}
          </div>

          <div className="caisse-grille">
            {visibles.map((p) => {
              const dispo = stockDisponible(donnees, date, p.id, car)
              const n = qtePanier(p.id)
              const reste = dispo == null ? null : dispo - n
              return (
                <button key={p.id} type="button" className={`tuile-produit${n ? ' choisie' : ''}`} onClick={() => ajouter(p.id)}>
                  {n > 0 && <span className="tuile-quantite">{n}</span>}
                  <span className="tuile-visuel"><VisuelProduit produit={p} /></span>
                  <span className="tuile-nom">{p.nom}</span>
                  <span className="tuile-bas">
                    <strong>{formatFCFA(prixDuJour(donnees, date, p))}</strong>
                    {reste != null && (
                      <span className={`tuile-stock${reste < 0 ? ' alerte' : reste <= 5 ? ' bas' : ''}`}>
                        {reste < 0 ? 'Stock dépassé' : `${formatNombre(reste)} en stock`}
                      </span>
                    )}
                  </span>
                </button>
              )
            })}
            {visibles.length === 0 && <p className="discret caisse-vide-liste">Aucun produit ne correspond.</p>}
          </div>

          {/* Barre de bas d'écran (téléphone) */}
          <button className="caisse-barre-mobile" onClick={() => setVueMobile('ticket')} disabled={!panier.length && !ticketValide}>
            <span><ShoppingCart size={18} /> {articles} article{articles > 1 ? 's' : ''}</span>
            <strong>{formatFCFA(total)}</strong>
            <span className="caisse-barre-action">Payer →</span>
          </button>
        </section>

        {/* ---------- Ticket ---------- */}
        <aside className="caisse-ticket">
          <header className="caisse-ticket-entete">
            <button className="btn-icone caisse-retour" onClick={() => setVueMobile('produits')} aria-label="Retour aux produits"><ArrowLeft size={18} /></button>
            <h3><ReceiptText size={18} /> {historique ? 'Tickets du jour' : 'Ticket en cours'}</h3>
            <button className="btn-lien" onClick={() => setHistorique(!historique)}>
              {historique ? 'Retour au ticket' : `Tickets du jour (${ticketsDuJour.length})`}
            </button>
          </header>

          {historique ? (
            <div className="caisse-historique">
              {ticketsDuJour.length === 0 && <p className="discret">Aucune vente encaissée aujourd’hui.</p>}
              {ticketsDuJour.map((t) => (
                <div key={t.id} className={`ticket-passe${t.annule ? ' annule' : ''}`}>
                  <div>
                    <strong>{t.numero}</strong>
                    <span className="discret"> · {heureTicket(t.le)} · {libelleMode(t.mode)}</span>
                    <p>{t.lignes.map((l) => `${l.quantite} ${l.nom}`).join(', ')}</p>
                  </div>
                  <div className="ticket-passe-droite">
                    <strong>{formatFCFA(t.total)}</strong>
                    {t.annule ? <span className="discret">Annulé</span> : (
                      <button className="btn-lien texte-danger" onClick={() => annuler(t)}><Undo2 size={13} /> Annuler</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : ticketValide && !panier.length ? (
            <div className="caisse-succes">
              <span className="caisse-succes-icone"><CircleCheck size={34} /></span>
              <h3>Vente enregistrée</h3>
              <p className="discret">Ticket {ticketValide.numero} · {heureTicket(ticketValide.le)} · {libelleMode(ticketValide.mode)}</p>
              <strong className="caisse-succes-total">{formatFCFA(ticketValide.total)}</strong>
              {ticketValide.recu != null && ticketValide.recu > ticketValide.total && (
                <p className="caisse-rendu-succes">Monnaie à rendre : <strong>{formatFCFA(ticketValide.recu - ticketValide.total)}</strong></p>
              )}
              <ul className="caisse-succes-lignes">
                {ticketValide.lignes.map((l) => (
                  <li key={l.produitId}><span>{l.quantite} × {l.nom}</span><span>{formatFCFA(l.quantite * l.prix)}</span></li>
                ))}
              </ul>
              <button className="btn btn-principal btn-large" onClick={() => { setTicketValide(null); setVueMobile('produits') }}>
                <Plus size={18} /> Nouvelle vente
              </button>
            </div>
          ) : panier.length === 0 ? (
            <div className="caisse-panier-vide">
              <span className="vide-icone"><ShoppingCart size={22} /></span>
              <strong>Ticket vide</strong>
              <p className="discret">Touchez un produit pour l’ajouter. Touchez-le encore pour augmenter la quantité.</p>
            </div>
          ) : (
            <>
              <ul className="caisse-lignes">
                {lignes.map((l) => (
                  <li key={l.produitId} className={l.depasse ? 'depasse' : ''}>
                    <VisuelProduit produit={l.p} className="miniature-produit" />
                    <div className="caisse-ligne-info">
                      <strong>{l.p.nom}</strong>
                      <span className="discret">{formatFCFA(l.prix)} l’unité</span>
                      {l.depasse && <span className="texte-avert"><TriangleAlert size={12} /> Stock : {formatNombre(Math.max(0, l.dispo))}</span>}
                    </div>
                    <div className="compteur">
                      <button type="button" onClick={() => ajouter(l.produitId, -1)} aria-label={`Retirer un ${l.p.nom}`}><Minus size={15} /></button>
                      <input type="number" inputMode="numeric" min="0" value={l.quantite || ''} onFocus={(e) => e.target.select()}
                        onChange={(e) => fixerQuantite(l.produitId, e.target.value)} aria-label={`Quantité ${l.p.nom}`} />
                      <button type="button" onClick={() => ajouter(l.produitId, 1)} aria-label={`Ajouter un ${l.p.nom}`}><Plus size={15} /></button>
                    </div>
                    <span className="caisse-ligne-total">{formatFCFA(l.sousTotal)}</span>
                    <button className="btn-icone" onClick={() => retirer(l.produitId)} aria-label={`Supprimer ${l.p.nom}`}><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>

              <div className="caisse-paiement">
                <div className="caisse-total">
                  <span>Total · {articles} article{articles > 1 ? 's' : ''}</span>
                  <strong>{formatFCFA(total)}</strong>
                </div>

                <div className="modes-paiement" role="radiogroup" aria-label="Mode de paiement">
                  {MODES_PAIEMENT.map((m) => (
                    <button key={m.id} type="button" role="radio" aria-checked={mode === m.id}
                      className={`mode-paiement mode-${m.id}${mode === m.id ? ' actif' : ''}`} onClick={() => setMode(m.id)}>
                      {m.id === 'especes' ? <Banknote size={16} /> : <Smartphone size={16} />} {m.libelle}
                    </button>
                  ))}
                </div>

                {mode === 'especes' && (
                  <div className="caisse-especes">
                    <label className="champ">
                      <span>Montant reçu <em className="facultatif">facultatif</em></span>
                      <div className="champ-suffixe">
                        <input type="number" inputMode="numeric" min="0" placeholder={String(total)} value={recu} onChange={(e) => setRecu(e.target.value)} />
                        <span>FCFA</span>
                      </div>
                    </label>
                    <div className="montants-rapides">
                      {montantsRapides(total).map((m) => (
                        <button key={m} type="button" className={`puce${montantRecu === m ? ' active' : ''}`} onClick={() => setRecu(String(m))}>
                          {m === total ? 'Compte juste' : formatNombre(m)}
                        </button>
                      ))}
                    </div>
                    {recu && (
                      <div className={`caisse-rendu${rendu < 0 ? ' manque' : ''}`}>
                        <span>{rendu < 0 ? 'Il manque' : 'Monnaie à rendre'}</span>
                        <strong>{formatFCFA(Math.abs(rendu))}</strong>
                      </div>
                    )}
                  </div>
                )}

                <div className="caisse-actions">
                  <button className="btn btn-secondaire" onClick={vider}>Vider</button>
                  <button className="btn btn-principal btn-large" onClick={encaisser} disabled={!paiementOk}>
                    <CircleCheck size={18} /> Encaisser {formatFCFA(total)}
                  </button>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
