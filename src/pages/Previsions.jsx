import { useMemo, useState } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight, Copy, Info, MessageCircle, PackageCheck, Truck, Wheat } from 'lucide-react'
import { ajouterJours, aujourdhui, formatDateFr, formatDateLongue, formatNombre, formatPourcent } from '../lib/format'
import { prevoir, textePlan } from '../lib/prevision'
import { formatQuantite } from '../lib/stock'
import { EnTetePage, Kpi, Vide } from '../components/ui'

const MARGES = [[0, 'Aucune'], [0.05, '+5 %'], [0.1, '+10 %'], [0.15, '+15 %']]
const JOURS = ['dimanches', 'lundis', 'mardis', 'mercredis', 'jeudis', 'vendredis', 'samedis']
const jourSemaine = (iso) => JOURS[new Date(`${iso}T12:00:00`).getDay()]

// Explication du calcul d'une ligne
function explication(l, date) {
  if (l.sansHistorique) return 'Pas encore de ventes connues pour ce produit : indiquez vous-même la quantité.'
  const base = l.methode === 'memes-jours'
    ? `Ventes des ${l.jours.length} derniers ${jourSemaine(date)} : ${l.jours.map((j) => `${formatDateFr(j.date).slice(0, 5)} → ${j.vendu}${j.rupture ? ' (tout vendu)' : ''}`).join(', ')}`
    : `Peu d’historique pour ce jour : moyenne des ${l.jours.length} derniers jours de vente`
  return `${base}.${l.ruptures ? ` Rupture ${l.ruptures} fois : demande réelle sans doute plus forte (+15 % ces jours-là).` : ''}`
}

// Production conseillée pour un jour (demain par défaut)
export default function Previsions({ donnees }) {
  const [date, setDate] = useState(() => ajouterJours(aujourdhui(), 1))
  const [securite, setSecurite] = useState(() => Number(localStorage.getItem('boulangerie-prevision-marge') ?? 0.05))
  const [copie, setCopie] = useState(false)
  const plan = useMemo(() => prevoir(donnees, date, { securite }), [donnees, date, securite])
  const total = plan.lignes.reduce((t, l) => t + (l.total || 0), 0)
  const totalAPart = plan.lignes.reduce((t, l) => t + l.aPart, 0)
  const manques = plan.matieres.filter((m) => m.manque > 0)
  const nom = donnees.parametres?.nomBoulangerie || 'Boulangerie'

  function changerMarge(v) {
    setSecurite(v)
    localStorage.setItem('boulangerie-prevision-marge', String(v))
  }
  const texte = textePlan(nom, plan, (d) => formatDateLongue(d).toLowerCase())
  async function copier() {
    try {
      await navigator.clipboard.writeText(texte)
      setCopie(true)
      setTimeout(() => setCopie(false), 2000)
    } catch {
      window.prompt('Copiez le texte :', texte)
    }
  }

  return (
    <>
      <EnTetePage titre="Prévision de production" sousTitre={`Quantités conseillées pour ${formatDateLongue(date).toLowerCase()}`}>
        <div className="navigateur-date">
          <button className="btn-icone" onClick={() => setDate(ajouterJours(date, -1))} disabled={date <= aujourdhui()} aria-label="Jour précédent"><ChevronLeft size={18} /></button>
          <input type="date" value={date} min={aujourdhui()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Jour à prévoir" />
          <button className="btn-icone" onClick={() => setDate(ajouterJours(date, 1))} aria-label="Jour suivant"><ChevronRight size={18} /></button>
        </div>
        <button className="btn btn-secondaire" onClick={copier}><Copy size={16} /> {copie ? 'Copié' : 'Copier'}</button>
        <a className="btn btn-principal" href={`https://wa.me/?text=${encodeURIComponent(texte)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Envoyer au boulanger</a>
      </EnTetePage>

      <div className="grille-kpi">
        <Kpi accent libelle="Pains à produire" valeur={formatNombre(total)} icone={CalendarRange}
          detail={<span className="discret">{plan.lignes.filter((l) => l.total).length} produits · marge de sécurité {formatPourcent(securite)}</span>} />
        <Kpi libelle="Dont livraisons « à part »" valeur={formatNombre(totalAPart)} icone={Truck}
          detail={<span className="discret">{plan.livraisons.length ? plan.livraisons.map((x) => x.client + (x.saisie ? '' : ' (habituelle)')).join(', ') : 'Aucune livraison prévue'}</span>} />
        <Kpi libelle="Matières à acheter" valeur={formatNombre(manques.length)} icone={Wheat} ton={manques.length ? 'danger' : undefined}
          detail={<span className="discret">{manques.length ? manques.map((m) => m.matiere.nom).join(', ') : plan.matieres.length ? 'Le stock suffit' : 'Recettes non définies'}</span>} />
      </div>

      <section className="carte">
        <div className="carte-entete">
          <div>
            <h2>Production conseillée</h2>
            <p>Ventes attendues en boutique + marge de sécurité + livraisons du jour.</p>
          </div>
          <div className="segment" role="tablist" aria-label="Marge de sécurité">
            {MARGES.map(([v, l]) => <button key={v} role="tab" aria-selected={securite === v} onClick={() => changerMarge(v)}>{l}</button>)}
          </div>
        </div>
        {plan.lignes.length === 0 ? (
          <Vide icone={PackageCheck} titre="Aucun produit actif" texte="Ajoutez des produits dans la page Produits." />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau tableau-prevision">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th className="num">Ventes attendues</th>
                  <th className="num">Invendus habituels</th>
                  <th className="num">Livraisons (stock)</th>
                  <th className="num">Pour la boutique</th>
                  <th className="num">Livraisons à part</th>
                  <th className="num">Total à produire</th>
                </tr>
              </thead>
              <tbody>
                {plan.lignes.map((l) => (
                  <tr key={l.produit.id}>
                    <td>
                      <strong>{l.produit.nom}</strong>
                      <div className="discret petit"><Info size={12} aria-hidden="true" /> {explication(l, date)}</div>
                    </td>
                    <td className="num">{l.ventes === null ? '—' : formatNombre(l.ventes)}</td>
                    <td className={`num ${l.tauxInvendus > 0.15 ? 'texte-avertissement' : ''}`}>{l.tauxInvendus === null ? '—' : formatPourcent(l.tauxInvendus)}</td>
                    <td className="num">{l.livStock ? formatNombre(l.livStock) : '—'}</td>
                    <td className="num">{l.conseil === null ? '—' : formatNombre(l.conseil)}</td>
                    <td className="num">{l.aPart ? formatNombre(l.aPart) : '—'}</td>
                    <td className="num fort">{l.total === null ? (l.aPart ? formatNombre(l.aPart) : '—') : formatNombre(l.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={6}><strong>Total</strong></td>
                  <td className="num fort">{formatNombre(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="aide carte-corps">
          « Invendus habituels » : part des pains fabriqués restés sans acheteur ces jours-là (en orange au-dessus de 15 % : produisez un peu moins).
          Les livraisons habituelles sans bon (ex. l’école) sont prévues avec leur quantité habituelle.
        </p>
      </section>

      <section className="carte">
        <div className="carte-entete">
          <div>
            <h2>Matières premières nécessaires</h2>
            <p>D’après les recettes, comparées au stock estimé.</p>
          </div>
        </div>
        {plan.matieres.length === 0 ? (
          <p className="aide carte-corps">Définissez les recettes dans « Coûts et marges » pour connaître les quantités de farine, levure… nécessaires.</p>
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau">
              <thead><tr><th>Matière</th><th className="num">Nécessaire</th><th className="num">Stock estimé</th><th className="num">À acheter</th></tr></thead>
              <tbody>
                {plan.matieres.map((m) => (
                  <tr key={m.matiere.id}>
                    <td><strong>{m.matiere.nom}</strong></td>
                    <td className="num">{formatQuantite(m.besoin)} {m.matiere.unite}</td>
                    <td className="num">{m.stock === null ? <span className="discret">inventaire à faire</span> : `${formatQuantite(m.stock)} ${m.matiere.unite}`}</td>
                    <td className={`num fort ${m.manque > 0 ? 'texte-danger' : 'texte-succes'}`}>{m.manque === null ? '—' : m.manque > 0 ? `${formatQuantite(m.manque)} ${m.matiere.unite}` : 'suffisant'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
