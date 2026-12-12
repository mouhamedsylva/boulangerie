import { useMemo, useState } from 'react'
import {
  Banknote, ChartColumn, Copy, Download, HandCoins, Lightbulb, MessageCircle, Package, Percent, PiggyBank, Receipt,
  Send, ShoppingBasket, Trash2, TrendingDown, TrendingUp, Truck, Wallet, Minus,
} from 'lucide-react'
import { Carte, EnTetePage, Kpi, Modale, Vide } from '../components/ui'
import { BarresCourbe, BarresEcart, BarresHorizontales, Camembert, Jauge, LegendeActivites } from '../components/Graphiques'
import { COULEURS, COULEURS_ACTIVITE, formatCourt } from '../lib/graphiques'
import { PERIODES_STATS, bornesStats, calculerStatistiques, regrouperParts, texteStatistiques } from '../lib/statistiques'
import { aujourdhui, formatDateFr, formatDateLongue, formatFCFA, formatJourCourt, formatNombre, formatPourcent, libellePeriode } from '../lib/format'
import { formatKg } from '../lib/farine'
import { ACTIVITES, Mots, motArticle, titreActivite } from '../lib/activite'
import { lienWhatsApp } from '../lib/rapport'

const SECTIONS = [
  { id: 'stats-ventes', libelle: 'Ventes' },
  { id: 'stats-produits', libelle: 'Produits' },
  { id: 'stats-production', libelle: 'Production et farine' },
  { id: 'stats-invendus', libelle: 'Invendus et pertes' },
  { id: 'stats-livraisons', libelle: 'Livraisons et clients' },
  { id: 'stats-caisse', libelle: 'Caisse' },
  { id: 'stats-depenses', libelle: 'Dépenses et résultat' },
  { id: 'stats-activites', libelle: 'Boulangerie et Pâtisserie' },
]

const libelleAxe = (date, nbJours) => (nbJours > 10 ? date.slice(8, 10) + '/' + date.slice(5, 7) : formatJourCourt(date))

// « +12 % » par rapport à la période précédente ; bon = la hausse est une bonne nouvelle
function Variation({ valeur, bon = true }) {
  if (valeur == null || !Number.isFinite(valeur)) return null
  const r = Math.round(valeur * 100)
  const Icone = r > 0 ? TrendingUp : r < 0 ? TrendingDown : Minus
  const ton = r === 0 ? 'neutre' : (r > 0) === bon ? 'succes' : 'danger'
  return (
    <span className={`variation variation-${ton}`} title="Par rapport à la période précédente de même durée">
      <Icone size={13} aria-hidden="true" /> {r > 0 ? '+' : ''}{r} %
    </span>
  )
}

function Chiffre({ libelle, valeur, detail, ton }) {
  return (
    <div className={`stats-chiffre${ton ? ` ton-${ton}` : ''}`}>
      <span className="stats-chiffre-libelle">{libelle}</span>
      <strong>{valeur}</strong>
      {detail && <span className="stats-chiffre-detail">{detail}</span>}
    </div>
  )
}

function Section({ id, numero, titre, sousTitre, children }) {
  return (
    <section id={id} className="stats-section" aria-labelledby={`${id}-titre`}>
      <header className="stats-section-entete">
        <span className="stats-numero" aria-hidden="true">{numero}</span>
        <div>
          <h2 id={`${id}-titre`}>{titre}</h2>
          {sousTitre && <p>{sousTitre}</p>}
        </div>
      </header>
      {children}
    </section>
  )
}

// Versé, emporté et laissé, jour par jour, depuis le premier jour d'activité
function ChronologieCaisse({ c, deuxCaisses }) {
  const vide = <span className="discret">—</span>
  return (
    <Carte titre="Chronologie de la caisse" sousTitre={`Depuis le ${formatDateFr(c.debut)} jusqu’au ${formatDateFr(c.fin)}, quelle que soit la période choisie en haut`}>
      <div className="stats-chiffres">
        <Chiffre libelle="Total versé par le propriétaire" valeur={formatFCFA(c.verse)} detail={`${c.joursVerses} jour${c.joursVerses > 1 ? 's' : ''} avec un versement`} />
        <Chiffre libelle="Total emporté de la caisse" valeur={formatFCFA(c.emporte)} detail={`${c.fermetures} fermeture${c.fermetures > 1 ? 's' : ''}`} />
        <Chiffre libelle="Dernière somme laissée" valeur={c.dernierLaisse === null ? '—' : formatFCFA(c.dernierLaisse)}
          detail={c.derniers.length === 0 ? 'Non notée' : deuxCaisses
            ? c.derniers.map((l) => <span key={l.activite} className="ligne-caisse">{l.libelle} : {formatNombre(l.laisse)}</span>)
            : `le ${formatDateFr(c.derniers[0].date)}`} />
      </div>
      {c.lignes.length === 0 ? (
        <p className="graphe-vide">Aucun comptage ni versement pour l’instant.</p>
      ) : (
        <div className="tableau-conteneur chronologie-caisse" tabIndex={0} role="region" aria-label="Chronologie de la caisse">
          <table className="tableau">
            <thead>
              <tr>
                <th>Date</th>
                {deuxCaisses && <th>Caisse</th>}
                <th className="num">Versé par le propriétaire</th>
                <th className="num">Compté</th>
                <th className="num">Emporté</th>
                <th className="num">Laissé</th>
                <th>Emporté par</th>
              </tr>
            </thead>
            <tbody>
              {c.lignes.map((l) => (
                <tr key={`${l.date}-${l.activite}`} className={deuxCaisses && l.activite === 'patisserie' ? 'ligne-patisserie' : undefined}>
                  <td className="nom">{formatDateFr(l.date)}</td>
                  {deuxCaisses && <td>{l.libelle}</td>}
                  <td className="num">{l.verse ? formatFCFA(l.verse) : vide}</td>
                  <td className="num">{l.compte === null ? vide : formatFCFA(l.compte)}</td>
                  <td className="num">{l.emporte === null ? vide : <span className="puce-emporte">{formatFCFA(l.emporte)}</span>}</td>
                  <td className="num">{l.laisse === null ? (l.compte === null ? vide : <span className="discret">Non noté</span>) : <span className="puce-laisse">{formatFCFA(l.laisse)}</span>}</td>
                  <td>{l.emportePar || vide}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={deuxCaisses ? 2 : 1}>Total</td>
                <td className="num">{formatFCFA(c.verse)}</td>
                <td />
                <td className="num">{formatFCFA(c.emporte)}</td>
                <td />
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Carte>
  )
}

export default function Statistiques({ donnees, allerA }) {
  const auj = aujourdhui()
  const [type, setType] = useState('mois')
  const [debutPerso, setDebutPerso] = useState(auj.slice(0, 8) + '01')
  const [finPerso, setFinPerso] = useState(auj)
  const [envoi, setEnvoi] = useState(false)
  const [copie, setCopie] = useState(false)
  const [generation, setGeneration] = useState(false)
  const { debut, fin } = bornesStats(type, debutPerso, finPerso, auj)
  const s = useMemo(() => calculerStatistiques(donnees, debut, fin), [donnees, debut, fin])
  // « pain » en Boulangerie, « produit » en Pâtisserie
  const mot = motArticle(donnees)
  const Mot = Mots(mot)
  const pains = (n, m = mot) => `${formatNombre(n)} ${m}${Math.abs(n) > 1 ? 's' : ''}`
  const complet = donnees.complet || donnees
  const nom = complet.parametres.nomBoulangerie
  const titreAct = titreActivite(s.activite)
  const texte = useMemo(() => texteStatistiques(s, nom), [s, nom])
  const nbJours = s.jours.length
  const c = s.comparaison

  // vide(j) : pas de donnée ce jour-là (pas de barre, la courbe s'interrompt)
  const pointsJour = (cle, lignes, vide = () => false) => s.parJour.map((j) => ({
    cle: j.date,
    libelle: libelleAxe(j.date, nbJours),
    titre: formatDateLongue(j.date),
    valeur: vide(j) ? null : j[cle] ?? 0,
    lignes: lignes?.(j),
    parts: j.parts?.[cle], // vue « Tout » : part de chaque activité
  }))

  async function pdf() {
    setGeneration(true)
    try {
      const m = await import('../lib/pdfStatistiques')
      m.telechargerPDFStatistiques(s, complet.parametres)
    } catch (e) {
      console.error('PDF des statistiques impossible', e)
    } finally {
      setGeneration(false)
    }
  }
  async function copier() {
    try {
      await navigator.clipboard.writeText(texte)
      setCopie(true)
      setTimeout(() => setCopie(false), 2000)
    } catch {
      window.prompt('Copiez le résumé :', texte)
    }
  }

  const aucuneDonnee = s.nbActifs === 0 && s.ventes.total === 0
  const destinataires = complet.parametres.destinataires || []

  return (
    <>
      <EnTetePage titre="Statistiques" sousTitre={`${titreAct} · ${libellePeriode(debut, fin)} · ${s.nbActifs} jour${s.nbActifs > 1 ? 's' : ''} d’activité`}>
        <button className="btn btn-secondaire" onClick={pdf} disabled={generation || aucuneDonnee}><Download size={16} /> {generation ? 'Création…' : 'PDF'}</button>
        <button className="btn btn-principal btn-whatsapp" onClick={() => setEnvoi(true)} disabled={aucuneDonnee}><MessageCircle size={16} /> WhatsApp</button>
      </EnTetePage>

      <section className="carte barre-periode">
        <div className="segment" role="tablist" aria-label="Période">
          {PERIODES_STATS.map((p) => (
            <button key={p.id} role="tab" aria-selected={type === p.id} onClick={() => setType(p.id)}>{p.libelle}</button>
          ))}
        </div>
        {type === 'perso' ? (
          <div className="plage-dates">
            <label className="champ-en-ligne">Du <input type="date" value={debutPerso} max={auj} onChange={(e) => e.target.value && setDebutPerso(e.target.value)} /></label>
            <label className="champ-en-ligne">Au <input type="date" value={finPerso} max={auj} onChange={(e) => e.target.value && setFinPerso(e.target.value)} /></label>
          </div>
        ) : (
          <span className="discret">{c ? `Comparé au ${formatDateFr(c.debut)} – ${formatDateFr(c.fin)}` : 'Pas de période précédente à comparer'}</span>
        )}
      </section>

      {aucuneDonnee ? (
        <Carte><Vide icone={ChartColumn} titre="Aucune donnée sur cette période" texte="Choisissez une autre période, ou saisissez la production et les ventes du jour." /></Carte>
      ) : (
        <>
          <div className="grille-kpi stats-kpis">
            <Kpi accent libelle="Chiffre d’affaires" valeur={formatNombre(s.ventes.total)} unite="FCFA" icone={Banknote}
              detail={<><Variation valeur={c?.ventes} /><span className="discret">{formatFCFA(s.ventes.moyenne)} / jour</span></>} />
            {s.depenses.visible ? (
              <Kpi libelle="Résultat (ventes − dépenses)" valeur={`${s.depenses.resultat > 0 ? '+' : ''}${formatNombre(s.depenses.resultat)}`} unite="FCFA" icone={PiggyBank}
                ton={s.depenses.resultat < 0 ? 'danger' : undefined}
                detail={<><Variation valeur={c?.resultat} /><span className="discret">Dépenses {formatFCFA(s.depenses.total)}{s.depenses.horsCommunes ? ' · hors dépenses communes' : ''}</span></>} />
            ) : (
              <Kpi libelle="Résultat" valeur="—" icone={PiggyBank} detail={<span className="discret">Dépenses communes : voir « Tout »</span>} />
            )}
            <Kpi libelle={`${Mot} vendus`} valeur={formatNombre(s.ventes.vendu)} unite={`/ ${formatNombre(s.production.fabrique)}`} icone={ShoppingBasket}
              detail={<><Variation valeur={c?.vendu} /><span className="discret">Écoulement {s.ventes.ecoulement == null ? '—' : formatPourcent(s.ventes.ecoulement)}</span></>} />
            <Kpi libelle="Pertes (jetés + donnés)" valeur={formatNombre(s.invendus.valeurPerdue)} unite="FCFA" icone={Trash2}
              detail={<><Variation valeur={c?.pertes} bon={false} /><span className="discret">{formatPourcent(s.invendus.tauxPerte)} des {mot}s fabriqués</span></>} />
          </div>

          <nav className="stats-sommaire" aria-label="Sections des statistiques">
            {SECTIONS.filter((x) => x.id !== 'stats-activites' || s.activites).map((x, i) => (
              <a key={x.id} href={`#${x.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(x.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
                <span aria-hidden="true">{i + 1}</span> {x.libelle}
              </a>
            ))}
          </nav>

          {/* ---------- 1. Ventes ---------- */}
          <Section id="stats-ventes" numero={1} titre="Ventes et chiffre d’affaires" sousTitre="Ce que la boulangerie a vendu chaque jour, et d’où vient l’argent">
            <div className="stats-grille stats-grille-2-1">
              <Carte titre="Chiffre d’affaires par jour" sousTitre={`Moyenne ${formatFCFA(s.ventes.moyenne)} par jour d’activité · la courbe relie les sommets`}>
                <BarresCourbe titre="Chiffre d’affaires par jour" points={pointsJour('ventes', (j) => [pains(j.vendu) + ' vendus', ...(j.livre ? [pains(j.livre) + ' livrés'] : [])], (j) => !j.actif)} moyenne={s.ventes.moyenne} />
              </Carte>
              <Carte titre="D’où vient l’argent" sousTitre={s.ventes.repas > 0 ? `Avant ${formatFCFA(s.ventes.repas)} de repas du personnel` : 'Répartition du chiffre d’affaires'}>
                <Camembert anneau titre="Origine du chiffre d’affaires" parts={s.ventes.composition.map((p, i) => ({ ...p, couleur: COULEURS[i] }))} centre={{ valeur: formatCourt(s.ventes.composition.reduce((t, p) => t + p.valeur, 0)), libelle: 'FCFA' }} />
                {s.caisse.wave > 0 && s.caisse.waveParActivite && (
                  <p className="stats-wave">
                    <strong>Dont Wave</strong>
                    {s.caisse.waveParActivite.map((a) => <span key={a.id}><span className={`point-activite point-${a.id}`} aria-hidden="true" />{a.libelle} : {formatFCFA(a.montant)}</span>)}
                  </p>
                )}
              </Carte>
            </div>
            <div className="stats-grille stats-grille-2-1">
              <Carte titre="Moyenne par jour de la semaine" sousTitre={s.ventes.meilleurJourSemaine ? `Le ${s.ventes.meilleurJourSemaine.libelle.toLowerCase()} vend le plus en moyenne` : 'Plus précis après quelques semaines'}>
                <BarresCourbe titre="Ventes moyennes par jour de la semaine" pic={false}
                  points={s.ventes.semaine.map((j) => ({ cle: j.libelle, libelle: j.libelle.slice(0, 3) + '.', titre: j.libelle, valeur: j.jours ? j.moyenne : null, parts: j.parts, lignes: [`${j.jours} jour${j.jours > 1 ? 's' : ''} compté${j.jours > 1 ? 's' : ''}`] }))} />
              </Carte>
              <Carte titre="Jours marquants">
                <div className="stats-chiffres">
                  {s.ventes.meilleur && <Chiffre libelle="Meilleur jour" valeur={formatFCFA(s.ventes.meilleur.ventes)} detail={formatDateLongue(s.ventes.meilleur.date)} ton="succes" />}
                  {s.ventes.plusFaible && <Chiffre libelle="Jour le plus faible" valeur={formatFCFA(s.ventes.plusFaible.ventes)} detail={formatDateLongue(s.ventes.plusFaible.date)} />}
                  <Chiffre libelle="Jours d’activité" valeur={`${s.nbActifs} / ${nbJours}`} detail="jours avec production ou ventes" />
                  {c && <Chiffre libelle="Période précédente" valeur={formatFCFA(c.avant.ventes)} detail={`du ${formatDateFr(c.debut)} au ${formatDateFr(c.fin)}`} />}
                </div>
              </Carte>
            </div>
          </Section>

          {/* ---------- 2. Produits ---------- */}
          <Section id="stats-produits" numero={2} titre="Produits" sousTitre="Les produits qui rapportent le plus et ceux à ajuster">
            <div className="stats-grille stats-grille-1-1">
              <Carte titre="Part de chaque produit" sousTitre="Dans le chiffre d’affaires (ventes + livraisons + revente)">
                <Camembert titre="Part de chaque produit dans le chiffre d’affaires" parts={regrouperParts(s.produits.map((p) => ({ libelle: p.nom, valeur: p.montant })))} />
              </Carte>
              <Carte titre="Classement des produits" sousTitre="Montant rapporté sur la période">
                {s.produits.some((p) => p.activite) && <LegendeActivites parts={ACTIVITES} />}
                <BarresHorizontales titre="Classement des produits" lignes={s.produits.map((p) => ({ libelle: p.nom, valeur: p.montant, couleur: COULEURS_ACTIVITE[p.activite], detail: `${pains(p.vendu)} vendus${p.livre ? ` · ${formatNombre(p.livre)} livrés` : ''} · ${formatNombre(p.fabrique)} fabriqués` }))} />
              </Carte>
            </div>
            <Carte titre="Écoulement par produit" sousTitre={`Part des ${mot}s fabriqués qui sont vendus ou livrés depuis la boutique`}>
              <div className="stats-jauges">
                {s.produits.filter((p) => p.fabrique > 0).map((p) => (
                  <div key={p.id} className="stats-jauge">
                    <Jauge valeur={p.ecoulement} libelle={`Écoulement ${p.nom}`} />
                    <strong>{p.nom}</strong>
                    <span className="discret">{formatNombre(p.vendu)} vendus{p.livre ? ` · ${formatNombre(p.livre)} livrés` : ''} · reste {formatNombre(p.restant)}</span>
                  </div>
                ))}
              </div>
              {s.conseils.length > 0 && (
                <ul className="stats-conseils">
                  {s.conseils.map((x) => (
                    <li key={x.produit} className={`ton-${x.ton}`}><Lightbulb size={16} aria-hidden="true" /><span><strong>{x.produit}</strong> : {x.texte}.</span></li>
                  ))}
                </ul>
              )}
            </Carte>
          </Section>

          {/* ---------- 3. Production et farine ---------- */}
          <Section id="stats-production" numero={3} titre="Production et farine" sousTitre={`${Mot} fabriqués, farine utilisée et rendement`}>
            <div className="stats-grille stats-grille-2-1">
              <Carte titre={`${Mot} fabriqués par jour`} sousTitre={`Moyenne ${pains(s.production.moyenne)} par jour d’activité`}>
                <BarresCourbe titre={`${Mot} fabriqués par jour`} format={formatNombre} unite={` ${mot}s`} moyenne={s.production.moyenne}
                  points={pointsJour('fabrique', (j) => [`${formatNombre(j.vendu)} vendus`], (j) => !j.actif)} />
              </Carte>
              <Carte titre="Farine">
                <div className="stats-chiffres">
                  <Chiffre libelle="Farine utilisée" valeur={`${formatKg(s.production.farineKg)} kg`} detail={s.production.kgParJour ? `${formatKg(Math.round(s.production.kgParJour * 10) / 10)} kg par jour en moyenne` : 'Non saisie'} />
                  <Chiffre libelle="Rendement" valeur={s.production.rendement ? `${formatKg(Math.round(s.production.rendement * 10) / 10)} ${mot}s / kg` : '—'} detail={`${mot}s fabriqués par kg de farine`} />
                  <Chiffre libelle="Farine restante" valeur={s.production.restant != null ? `${formatKg(s.production.restant)} kg` : '—'} detail={s.production.dateRestant ? `au ${formatDateFr(s.production.dateRestant)}` : 'Non saisie'} />
                  <Chiffre libelle="Il reste environ" valeur={s.production.joursRestants == null ? '—' : s.production.joursRestants < 1 ? 'Moins d’un jour' : `${s.production.joursRestants} jour${s.production.joursRestants > 1 ? 's' : ''}`} detail="au rythme moyen de la période" ton={s.production.joursRestants != null && s.production.joursRestants <= 3 ? 'danger' : undefined} />
                </div>
              </Carte>
            </div>
            <Carte titre="Farine utilisée par jour" sousTitre="En kilos (jours où elle est saisie)">
              <BarresCourbe titre="Farine utilisée par jour" format={(v) => formatKg(v)} unite=" kg" points={pointsJour('farine', null, (j) => j.farine == null)} />
            </Carte>
          </Section>

          {/* ---------- 4. Invendus et pertes ---------- */}
          <Section id="stats-invendus" numero={4} titre="Invendus et pertes" sousTitre={`Ce que deviennent les ${mot}s restants, et ce qu’ils coûtent`}>
            <div className="stats-grille stats-grille-1-2">
              <Carte titre="Que deviennent les invendus" sousTitre={`${pains(s.invendus.restant)} restants${s.invendus.nonRenseigne ? ` · ${formatNombre(s.invendus.nonRenseigne)} sans destination` : ''}`}>
                <Camembert anneau titre="Destination des invendus" format={(v) => pains(v)}
                  parts={[...s.invendus.destinations.map((d, i) => ({ libelle: d.libelle, valeur: d.valeur, couleur: COULEURS[i] })), { libelle: 'Sans destination', valeur: s.invendus.nonRenseigne, autres: true }]}
                  centre={{ valeur: formatNombre(s.invendus.restant), libelle: `${mot}s restants` }} />
              </Carte>
              <Carte titre="Valeur perdue par jour" sousTitre={`${formatFCFA(s.invendus.valeurPerdue)} perdus (jetés + donnés)`}>
                <BarresCourbe titre="Valeur perdue par jour" points={pointsJour('pertes', null, (j) => !j.actif)} />
              </Carte>
            </div>
            {s.invendus.parProduit.length > 0 && (
              <Carte titre="Pertes par produit">
                <BarresHorizontales titre="Pertes par produit" lignes={s.invendus.parProduit.map((p) => ({ libelle: p.nom, valeur: p.pertes, ton: 'danger', detail: `${formatNombre(p.jete)} jetés · ${formatNombre(p.donne)} donnés · ${formatNombre(p.revendu)} mis en sac · ${formatNombre(p.transforme)} transformés` }))} />
              </Carte>
            )}
          </Section>

          {/* ---------- 5. Livraisons et clients ---------- */}
          <Section id="stats-livraisons" numero={5} titre="Livraisons et clients" sousTitre={`${s.livraisons.nombre} livraison${s.livraisons.nombre > 1 ? 's' : ''} · ${pains(s.livraisons.pains)} livrés`}>
            {s.livraisons.nombre === 0 ? (
              <Carte><Vide icone={Truck} titre="Aucune livraison sur la période" /></Carte>
            ) : (
              <>
                <div className="grille-kpi grille-kpi-compacte">
                  <Kpi libelle="Montant des livraisons" valeur={formatNombre(s.livraisons.montant)} unite="FCFA" icone={Truck} />
                  <Kpi libelle="Encaissé" valeur={formatNombre(s.livraisons.encaisse)} unite="FCFA" icone={HandCoins} />
                  <Kpi libelle="À encaisser (fin de mois)" valeur={formatNombre(s.livraisons.aEncaisser)} unite="FCFA" icone={Receipt} ton={s.livraisons.aEncaisser > 0 ? 'avert' : undefined} />
                  <Kpi libelle={`${Mot} pris en boutique`} valeur={formatNombre(s.livraisons.painsBoutique)} unite={`/ ${formatNombre(s.livraisons.pains)}`} icone={Package} detail={<span className="discret">{formatNombre(s.livraisons.painsAPart)} produits à part</span>} />
                </div>
                <div className="stats-grille stats-grille-1-1">
                  <Carte titre={`${Mot} livrés par client`}>
                    <Camembert titre={`${Mot} livrés par client`} format={(v) => pains(v)} parts={regrouperParts(s.livraisons.clients.map((x) => ({ libelle: x.client, valeur: x.pains })))} />
                  </Carte>
                  <Carte titre="Meilleurs clients" sousTitre="Montant des livraisons">
                    <BarresHorizontales titre="Meilleurs clients" lignes={s.livraisons.clients.slice(0, 8).map((x) => ({ libelle: x.client, valeur: x.montant, detail: `${pains(x.pains)} · ${x.livraisons} livraison${x.livraisons > 1 ? 's' : ''}${x.aEncaisser ? ` · ${formatFCFA(x.aEncaisser)} à encaisser` : ''}` }))} />
                  </Carte>
                </div>
              </>
            )}
          </Section>

          {/* ---------- 6. Caisse ---------- */}
          <Section id="stats-caisse" numero={6} titre="Caisse" sousTitre="Différence entre l’argent encaissé et l’argent attendu, jour par jour">
              <Carte titre="Différence de caisse par jour" sousTitre={`${s.caisse.joursComptes} jour${s.caisse.joursComptes > 1 ? 's' : ''} compté${s.caisse.joursComptes > 1 ? 's' : ''} · au-dessus de 0 : surplus, en dessous : manque`}>
                <BarresEcart titre="Différence de caisse par jour" points={s.parJour.map((j) => ({ cle: j.date, libelle: libelleAxe(j.date, nbJours), titre: formatDateLongue(j.date), valeur: j.caisse ? j.caisse.ecart : null }))} />
              </Carte>
              <Carte titre="Bilan de la caisse">
                <div className="stats-chiffres">
                  <Chiffre libelle="Différence cumulée" valeur={`${s.caisse.ecartTotal > 0 ? '+' : ''}${formatFCFA(s.caisse.ecartTotal)}`} ton={s.caisse.ecartTotal < 0 ? 'danger' : s.caisse.ecartTotal > 0 ? 'succes' : undefined}
                    detail={`${s.caisse.joursJuste} juste${s.caisse.joursJuste > 1 ? 's' : ''} · ${s.caisse.joursManque} en manque · ${s.caisse.joursSurplus} en surplus`} />
                  {s.caisse.plusGrosManque && <Chiffre libelle="Plus gros manque" valeur={formatFCFA(s.caisse.plusGrosManque.caisse.ecart)} detail={formatDateLongue(s.caisse.plusGrosManque.date)} ton="danger" />}
                  <Chiffre libelle="Emporté de la caisse" valeur={formatFCFA(s.caisse.emporte)} detail={`${s.caisse.fermetures} fermeture${s.caisse.fermetures > 1 ? 's' : ''} · laissé ${formatFCFA(s.caisse.laisse)}`} />
                  <Chiffre libelle="Payé par Wave" valeur={formatFCFA(s.caisse.wave)} detail={s.caisse.partWave != null ? `${formatPourcent(s.caisse.partWave)} de l’argent encaissé` : 'Part non calculée'} />
                  {s.caisse.waveParActivite?.map((a) => (
                    <Chiffre key={a.id} libelle={<><span className={`point-activite point-${a.id}`} aria-hidden="true" />Wave {a.libelle}</>} valeur={formatFCFA(a.montant)}
                      detail={a.part == null ? undefined : `${formatPourcent(a.part)} du total Wave`} />
                  ))}
                  <Chiffre libelle="Versé par le propriétaire" valeur={formatFCFA(s.caisse.versements)} detail="sur la période choisie" />
                  <Chiffre libelle="Remis au propriétaire" valeur={formatFCFA(s.caisse.decharges.remis)} detail={`${s.caisse.decharges.nombre} décharge${s.caisse.decharges.nombre > 1 ? 's' : ''}`} />
                </div>
              </Carte>
              <ChronologieCaisse c={s.caisse.chronologie} deuxCaisses={s.activite === 'tout' && !!s.activites} />
          </Section>

          {/* ---------- 7. Dépenses et résultat ---------- */}
          <Section id="stats-depenses" numero={7} titre="Dépenses et résultat" sousTitre="Où part l’argent, et ce qu’il reste">
            {!s.depenses.visible ? (
              <Carte><Vide icone={Wallet} titre="Dépenses communes aux deux activités" texte="Choisissez « Tout » en haut de la page pour voir les dépenses et le résultat." /></Carte>
            ) : (
              <>
                <div className="grille-kpi grille-kpi-compacte">
                  <Kpi libelle="Ventes" valeur={formatNombre(s.ventes.total)} unite="FCFA" icone={Banknote} />
                  <Kpi libelle="Dépenses payées" valeur={formatNombre(s.depenses.total)} unite="FCFA" icone={Wallet} detail={<span className="discret">{s.depenses.nombre} achat{s.depenses.nombre > 1 ? 's' : ''}</span>} />
                  <Kpi libelle="Résultat" valeur={`${s.depenses.resultat > 0 ? '+' : ''}${formatNombre(s.depenses.resultat)}`} unite="FCFA" icone={PiggyBank} ton={s.depenses.resultat < 0 ? 'danger' : 'succes'}
                    detail={<span className="discret">{s.depenses.resultat < 0 ? 'Déficit : les dépenses dépassent les ventes' : s.depenses.marge != null ? `${formatPourcent(s.depenses.marge)} des ventes` : ''}</span>} />
                  <Kpi libelle="Repas du personnel" valeur={formatNombre(s.depenses.repas)} unite="FCFA" icone={Percent} detail={<span className="discret">retirés des ventes</span>} />
                </div>
                <div className="stats-grille stats-grille-1-1">
                  <Carte titre="Dépenses par poste">
                    <Camembert anneau titre="Dépenses par poste" parts={regrouperParts(s.depenses.parArticle.map((a) => ({ libelle: a.article, valeur: a.montant })))} centre={{ valeur: formatCourt(s.depenses.total), libelle: 'FCFA' }} />
                  </Carte>
                  <Carte titre="Plus grosses dépenses">
                    <BarresHorizontales titre="Plus grosses dépenses" lignes={s.depenses.plusGrosses.map((d) => ({ libelle: d.article, valeur: d.montant, detail: formatDateFr(d.date) }))} />
                  </Carte>
                </div>
                <Carte titre="Dépenses payées par jour" sousTitre="Au survol : les ventes du même jour">
                  <BarresCourbe titre="Dépenses par jour" courbe={false} points={pointsJour('depenses', (j) => [`Ventes du jour ${formatFCFA(j.ventes)}`])} />
                </Carte>
              </>
            )}
          </Section>

          {/* ---------- 8. Boulangerie et Pâtisserie ---------- */}
          {s.activites && (
            <Section id="stats-activites" numero={8} titre="Boulangerie et Pâtisserie" sousTitre="Part de chaque activité">
              <div className="stats-grille stats-grille-1-1">
                <Carte titre="Part des ventes">
                  <Camembert anneau titre="Part de chaque activité" parts={s.activites.map((a) => ({ libelle: a.libelle, valeur: a.ventes, couleur: COULEURS_ACTIVITE[a.id] }))} />
                </Carte>
                <Carte titre="Comparaison">
                  <BarresHorizontales titre="Ventes par activité" lignes={s.activites.map((a) => ({ libelle: a.libelle, valeur: a.ventes, couleur: COULEURS_ACTIVITE[a.id], detail: `${pains(a.vendu, motArticle(null, a.id))} vendus sur ${formatNombre(a.fabrique)}` }))} />
                </Carte>
              </div>
            </Section>
          )}
        </>
      )}

      <Modale ouverte={envoi} titre={`Statistiques · ${libellePeriode(debut, fin)}`} onFermer={() => setEnvoi(false)} large>
        <pre className="rapport-apercu">{texte}</pre>
        <div className="rapport-envoi">
          {destinataires.length === 0 && <p className="discret">Ajoutez le gérant ou le propriétaire dans <strong>Paramètres → Rapports WhatsApp</strong> pour l’envoyer en un clic.</p>}
          <div className="actions">
            {destinataires.map((d) => (
              <a key={d.id} className="btn btn-principal btn-whatsapp" href={lienWhatsApp(d.telephone, texte)} target="_blank" rel="noreferrer"><Send size={15} /> {d.nom}{d.role ? ` (${d.role})` : ''}</a>
            ))}
            <a className="btn btn-secondaire" href={lienWhatsApp('', texte)} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Autre contact</a>
            <button type="button" className="btn btn-secondaire" onClick={copier}><Copy size={15} /> {copie ? 'Copié' : 'Copier'}</button>
            <button type="button" className="btn btn-secondaire" onClick={pdf} disabled={generation}><Download size={15} /> PDF</button>
            {destinataires.length === 0 && allerA && <button type="button" className="btn btn-secondaire" onClick={() => allerA('parametres')}>Paramètres</button>}
          </div>
        </div>
      </Modale>
    </>
  )
}
