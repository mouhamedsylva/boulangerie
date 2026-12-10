import { useMemo, useState } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight, Copy, Info, MessageCircle, PackageCheck, Truck, Wheat } from 'lucide-react'
import { ajouterJours, aujourdhui, formatDateFr, formatDateLongue, formatNombre, formatPourcent } from '../lib/format'
import { prevoir, textePlan } from '../lib/prevision'
import { formatKg, libelleSacs } from '../lib/farine'
import { Mots, motArticle } from '../lib/activite'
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
  const mot = motArticle(donnees)
  const [date, setDate] = useState(() => ajouterJours(aujourdhui(), 1))
  const [securite, setSecurite] = useState(() => Number(localStorage.getItem('boulangerie-prevision-marge') ?? 0.05))
  const [copie, setCopie] = useState(false)
  const plan = useMemo(() => prevoir(donnees, date, { securite }), [donnees, date, securite])
  const total = plan.lignes.reduce((t, l) => t + (l.total || 0), 0)
  const totalAPart = plan.lignes.reduce((t, l) => t + l.aPart, 0)
  const f = plan.farine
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
        <Kpi accent libelle={`${Mots(mot)} à produire`} valeur={formatNombre(total)} icone={CalendarRange}
          detail={<span className="discret">{plan.lignes.filter((l) => l.total).length} produits · marge de sécurité {formatPourcent(securite)}</span>} />
        <Kpi libelle="Dont livraisons « à part »" valeur={formatNombre(totalAPart)} icone={Truck}
          detail={<span className="discret">{plan.livraisons.length ? plan.livraisons.map((x) => x.client + (x.saisie ? '' : ' (habituelle)')).join(', ') : 'Aucune livraison prévue'}</span>} />
        <Kpi libelle="Farine nécessaire" valeur={f ? formatKg(Math.round(f.besoin)) : '-'} unite={f ? 'kg' : undefined} icone={Wheat} ton={f?.manque > 0 ? 'danger' : undefined}
          detail={<span className="discret">{!f ? 'Pas encore assez de farine saisie' : f.manque > 0 ? `Manque ${formatKg(Math.ceil(f.manque))} kg dans le stock` : f.stock !== null ? 'Le stock de farine suffit' : libelleSacs(f.besoin)}</span>} />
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
          « Invendus habituels » : part des {mot}s fabriqués restés sans acheteur ces jours-là (en orange au-dessus de 15 % : produisez un peu moins).
          Les livraisons habituelles sans bon (ex. l’école) sont prévues avec leur quantité habituelle.
        </p>
      </section>

      <section className="carte">
        <div className="carte-entete">
          <div>
            <h2>Farine nécessaire</h2>
            <p>Estimée d’après la farine notée ces 4 dernières semaines, comparée au stock de farine.</p>
          </div>
        </div>
        {!f ? (
          <p className="aide carte-corps">Notez chaque jour la farine utilisée (Saisie journalière) : l’estimation apparaîtra après quelques jours.</p>
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau">
              <tbody>
                {f.boulangerie !== null && (
                  <tr>
                    <td><strong>Boulangerie</strong><div className="discret petit">{formatNombre(f.painsPrevus)} pains × {formatKg(Math.round(f.parPain * 1000) / 1000)} kg par pain (moyenne observée)</div></td>
                    <td className="num">{formatKg(Math.round(f.boulangerie))} kg</td>
                  </tr>
                )}
                {f.patisserie !== null && (
                  <tr>
                    <td><strong>Pâtisserie</strong><div className="discret petit">Moyenne d’un jour ({f.joursPat} jour{f.joursPat > 1 ? 's' : ''} noté{f.joursPat > 1 ? 's' : ''})</div></td>
                    <td className="num">{formatKg(Math.round(f.patisserie))} kg</td>
                  </tr>
                )}
                <tr>
                  <td><strong>Total</strong><div className="discret petit">{libelleSacs(f.besoin)}</div></td>
                  <td className="num fort">{formatKg(Math.round(f.besoin))} kg</td>
                </tr>
                <tr>
                  <td><strong>Stock de farine</strong>{!f.matiere && <div className="discret petit">Créez la matière Farine (Stock matières) pour comparer</div>}</td>
                  <td className="num">{f.stock === null ? <span className="discret">{f.matiere ? 'inventaire à faire' : '—'}</span> : `${formatKg(Math.round(f.stock))} kg`}</td>
                </tr>
                {f.manque !== null && (
                  <tr>
                    <td><strong>À acheter</strong></td>
                    <td className={`num fort ${f.manque > 0 ? 'texte-danger' : 'texte-succes'}`}>{f.manque > 0 ? `${formatKg(Math.ceil(f.manque))} kg (${libelleSacs(Math.ceil(f.manque))})` : 'suffisant'}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
