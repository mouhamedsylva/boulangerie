import { useCallback, useMemo, useState } from 'react'
import {
  Boxes, ArrowDownRight, ArrowRight, ArrowUpRight, Banknote, ClipboardPen, Package, ShoppingBasket, TriangleAlert, CalendarDays, CalendarClock, ChevronLeft, ChevronRight, CircleX, Wallet, Truck, HandCoins, Store, Lock, Send,
} from 'lucide-react'
import { PREMIER_JOUR, ajouterJours, aujourdhui, bornerJour, bornesPeriode, formatDateFr, formatDateLongue, formatFCFA, formatMois, formatNombre, formatPourcent } from '../lib/format'
import { calculerInventaire } from '../lib/inventaire'
import { etatAbonnement } from '../lib/abonnements'
import { depensesPeriode, totalDepenses } from '../lib/depenses'
import { enRetard, quantiteLivraison, relevesEnAttente } from '../lib/livraisons'
import { livraisonsManquantes } from '../lib/habitudes'
import { alertesStock, formatQuantite } from '../lib/stock'
import { Badge, Carte, EnTetePage, Kpi, Vide } from '../components/ui'
import Histogramme from '../components/Histogramme'
import Caisse from '../components/Caisse'
import TotalCaisse from '../components/TotalCaisse'
import ClotureJournee from '../components/ClotureJournee'
import ModaleRapport from '../components/EnvoiRapport'
import { clotureDu } from '../lib/cloture'
import { ACTIVITES, Mots, activiteProduit, avecPatisserie, libelleActivite, motArticle, vueActivite } from '../lib/activite'
import { heureTicket } from '../lib/caisse'
import { moisAEnvoyer } from '../lib/rapport'

function Tendance({ actuel, precedent, libelle }) {
  if (!precedent) return <span className="discret">Pas de donnée la veille</span>
  const ecart = (actuel - precedent) / precedent
  const hausse = ecart >= 0
  return (
    <>
      <Badge ton={hausse ? 'succes' : 'danger'} icone={hausse ? ArrowUpRight : ArrowDownRight}>
        {hausse ? '+' : ''}{Math.round(ecart * 100)} %
      </Badge>
      <span className="discret">vs {libelle}</span>
    </>
  )
}

export default function TableauDeBord({ donnees, setDonnees, allerA }) {
  const [caisse, setCaisse] = useState(false)
  const fermerCaisse = useCallback(() => setCaisse(false), [])
  // Jour affiché (aujourd’hui par défaut) ; les alertes restent celles d’aujourd’hui
  const auj = aujourdhui()
  const [jour, setJour] = useState(auj)
  const estAujourdhui = jour === auj
  const [fenetre, setFenetre] = useState(null) // 'cloture' | { type, date } (rapport)
  const fermerFenetre = useCallback(() => setFenetre(null), [])
  const cloture = clotureDu(donnees, jour)
  const aujourdhuiCloture = !!clotureDu(donnees, auj)
  // Fin de mois : rapport du mois précédent à envoyer
  const moisRapport = moisAEnvoyer(donnees, auj)
  const hier = ajouterJours(jour, -1)

  const vueTout = !donnees.activite || donnees.activite === 'tout'
  const mot = motArticle(donnees)
  const { invJour, totHier, totMois, depMois, serie, parActivite } = useMemo(() => {
    const mois = bornesPeriode('mois', jour)
    const complet = donnees.complet || donnees
    // Vue « Tout » avec pâtisserie : chiffres séparés par activité (mois et 7 derniers jours)
    const vues = (!donnees.activite || donnees.activite === 'tout') && avecPatisserie(complet)
      ? ACTIVITES.map((a) => ({ id: a.id, libelle: a.libelle, vue: vueActivite(complet, a.id) }))
      : null
    const ventesParActivite = (debut, fin) => vues?.map(({ id, libelle, vue }) => ({ id, libelle, montant: calculerInventaire(vue, debut, fin).total.montant })) || null
    return {
      parActivite: ventesParActivite(mois.debut, mois.fin),
      invJour: calculerInventaire(donnees, jour, jour),
      totHier: calculerInventaire(donnees, hier, hier).total,
      totMois: calculerInventaire(donnees, mois.debut, mois.fin).total,
      depMois: totalDepenses(depensesPeriode(donnees, mois.debut, mois.fin)),
      serie: Array.from({ length: 7 }, (_, i) => {
        const d = ajouterJours(jour, i - 6)
        const t = calculerInventaire(donnees, d, d).total
        return { date: d, montant: t.montant, vendu: t.sortis, parts: ventesParActivite(d, d) }
      }),
    }
  }, [donnees, jour, hier])

  const t = invJour.total
  // Vue « Tout » avec deux activités : une caisse par activité, côte à côte
  const caissesActivites = useMemo(() => {
    const complet = donnees.complet || donnees
    if (!vueTout || !avecPatisserie(complet)) return null
    return ACTIVITES.map((a) => {
      const vue = vueActivite(complet, a.id)
      const tot = calculerInventaire(vue, jour, jour).total
      return { id: a.id, vue, ventesBoutique: tot.montant - tot.montantLivre }
    })
  }, [donnees, vueTout, jour])
  // Produits de pâtisserie colorés dans la liste du jour (vue « Tout »)
  const idsPatisserie = useMemo(() => caissesActivites
    ? new Set((donnees.complet || donnees).produits.filter((p) => activiteProduit(p) === 'patisserie').map((p) => p.id))
    : null, [caissesActivites, donnees])
  const aucuneSaisie = t.fabrique === 0 && t.sortis === 0
  const alertes = invJour.lignes.filter((l) => l.restant < 0)
  const lignesActives = invJour.lignes.filter((l) => l.fabrique > 0 || l.sortis > 0)

  const livraisons = donnees.livraisons || []
  const livRetard = livraisons.filter((l) => enRetard(l, auj))
  // Relevés des mois passés pas encore réglés (paiement en fin de mois)
  const aEncaisser = relevesEnAttente(donnees, auj)
  const totalAEncaisser = aEncaisser.reduce((t, r) => t + r.reste, 0)
  function voirReleves() {
    sessionStorage.setItem('livraisons-vue', 'releves')
    if (aEncaisser[0]) sessionStorage.setItem('livraisons-mois', aEncaisser[0].mois)
    allerA('livraisons')
  }
  const livAFaire = livraisons.filter((l) => l.statut === 'a-livrer' && l.date === auj)
  // Clients habituels sans bon (oubli de saisie ?) — aujourd'hui exclu : la livraison peut encore être saisie
  const manquantes = livraisonsManquantes(donnees, auj).filter((m) => !m.aujourdhui)
  // Matières premières en rupture ou sous le seuil (stock commun aux deux activités)
  const stockBas = useMemo(() => alertesStock(donnees.complet || donnees, auj), [donnees, auj])

  const abonnements = (donnees.abonnements || []).map((a) => ({ a, etat: etatAbonnement(a, auj) }))
  const abosTermines = abonnements.filter(({ etat }) => etat.statut === 'termine')
  const abosBientot = abonnements
    .filter(({ etat }) => etat.statut === 'bientot')
    .sort((x, y) => x.etat.solde.painsRestants - y.etat.solde.painsRestants)
  const nomsAbonnes = (liste) => liste.map(({ a }) => a.nom).join(', ')

  return (
    <>
      <EnTetePage titre="Tableau de bord" sousTitre={formatDateLongue(jour)}>
        <div className="navigateur-date">
          <button className="btn-icone" onClick={() => setJour(ajouterJours(jour, -1))} disabled={jour <= PREMIER_JOUR} aria-label="Jour précédent">
            <ChevronLeft size={18} />
          </button>
          <input
            type="date"
            value={jour}
            min={PREMIER_JOUR}
            max={auj}
            onChange={(e) => e.target.value && setJour(bornerJour(e.target.value))}
            aria-label="Date affichée"
          />
          <button className="btn-icone" onClick={() => setJour(ajouterJours(jour, 1))} disabled={estAujourdhui} aria-label="Jour suivant">
            <ChevronRight size={18} />
          </button>
          {!estAujourdhui && (
            <button className="btn btn-secondaire" onClick={() => setJour(auj)}>Aujourd’hui</button>
          )}
        </div>
        <button className="btn btn-secondaire" onClick={() => allerA('saisie')}>
          <ClipboardPen size={16} /> Saisir la journée
        </button>
        <button
          className="btn btn-principal btn-vendre"
          onClick={() => (aujourdhuiCloture ? window.alert('La journée d’aujourd’hui est clôturée : rouvrez-la dans « Saisie journalière » pour vendre.') : setCaisse(true))}
        >
          <Store size={17} /> Vendre
        </button>
      </EnTetePage>

      {caisse && <Caisse donnees={donnees} setDonnees={setDonnees} onFermer={fermerCaisse} />}
      {fenetre === 'cloture' && <ClotureJournee donnees={donnees} setDonnees={setDonnees} date={jour} onFermer={fermerFenetre} allerA={allerA} />}
      {fenetre?.type && <ModaleRapport donnees={donnees} setDonnees={setDonnees} type={fenetre.type} date={fenetre.date} onFermer={fermerFenetre} allerA={allerA} />}

      {moisRapport && (
        <div className="alerte alerte-info alerte-action" role="status">
          <Send size={18} />
          <div>
            <strong>Rapport de {formatMois(moisRapport).toLowerCase()} prêt</strong>
            <p>Le mois est terminé : envoyez le bilan au gérant ou au propriétaire par WhatsApp.</p>
          </div>
          <button className="btn btn-secondaire" onClick={() => setFenetre({ type: 'mois', date: moisRapport })}>Envoyer</button>
        </div>
      )}

      {abosTermines.length > 0 && (
        <div className="alerte alerte-danger alerte-action" role="alert">
          <CircleX size={18} />
          <div>
            <strong>
              {abosTermines.length === 1
                ? `L’abonnement de ${abosTermines[0].a.nom} est terminé`
                : `${abosTermines.length} abonnements sont terminés`}
            </strong>
            <p>
              {abosTermines.length === 1
                ? `Tous les pains payés sont pris${abosTermines[0].etat.dernierePrise ? ` (dernier pris le ${formatDateLongue(abosTermines[0].etat.dernierePrise).toLowerCase()})` : ''}. Pensez à le renouveler.`
                : `${nomsAbonnes(abosTermines)}. Pensez à les renouveler.`}
            </p>
          </div>
          <button className="btn btn-secondaire" onClick={() => allerA('abonnements')}>Gérer</button>
        </div>
      )}

      {abosBientot.length > 0 && (
        <div className="alerte alerte-avertissement alerte-action" role="status">
          <CalendarClock size={18} />
          <div>
            <strong>Abonnement{abosBientot.length > 1 ? 's' : ''} bientôt terminé{abosBientot.length > 1 ? 's' : ''}</strong>
            <p>
              {abosBientot
                .map(({ a, etat }) => `${a.nom} (reste ${etat.solde.painsRestants} ${etat.solde.type.nom})`)
                .join(' · ')}
            </p>
          </div>
          <button className="btn btn-secondaire" onClick={() => allerA('abonnements')}>Voir</button>
        </div>
      )}

      {aEncaisser.length > 0 && (
        <div className="alerte alerte-avertissement alerte-action" role="status">
          <HandCoins size={18} />
          <div>
            <strong>Livraisons à encaisser : {formatFCFA(totalAEncaisser)}</strong>
            <p>
              {aEncaisser.map((r) => `${r.client} (${formatMois(r.mois).toLowerCase()}) : ${formatFCFA(r.reste)}`).join(' · ')}
            </p>
          </div>
          <button className="btn btn-secondaire" onClick={voirReleves}>Relevés</button>
        </div>
      )}

      {stockBas.length > 0 && (
        <div className="alerte alerte-danger alerte-action" role="alert">
          <Boxes size={18} />
          <div>
            <strong>Matières premières à racheter</strong>
            <p>{stockBas.map((e) => `${e.matiere.nom} : ${formatQuantite(e.stock)} ${e.matiere.unite}${e.statut === 'rupture' ? ' (rupture)' : ''}`).join(' · ')}</p>
          </div>
          <button className="btn btn-secondaire" onClick={() => allerA('stock')}>Stock</button>
        </div>
      )}

      {manquantes.length > 0 && (
        <div className="alerte alerte-avertissement alerte-action" role="status">
          <Truck size={18} />
          <div>
            <strong>{manquantes.length} livraison{manquantes.length > 1 ? 's' : ''} habituelle{manquantes.length > 1 ? 's' : ''} non saisie{manquantes.length > 1 ? 's' : ''}</strong>
            <p>{manquantes.slice(0, 4).map((m) => `${m.client} le ${formatDateFr(m.date)}`).join(' · ')}{manquantes.length > 4 ? ' …' : ''}. Vérifiez s’il s’agit d’un oubli.</p>
          </div>
          <button className="btn btn-secondaire" onClick={() => allerA('livraisons')}>Vérifier</button>
        </div>
      )}

      {livRetard.length > 0 && (
        <div className="alerte alerte-danger alerte-action" role="alert">
          <Truck size={18} />
          <div>
            <strong>{livRetard.length} livraison{livRetard.length > 1 ? 's' : ''} en retard</strong>
            <p>{livRetard.map((l) => `${l.client}, prévue le ${formatDateFr(l.date)}`).join(' · ')}. {livRetard.length > 1 ? 'Marquez-les livrées ou annulez-les.' : 'Marquez-la livrée ou annulez-la.'}</p>
          </div>
          <button className="btn btn-secondaire" onClick={() => allerA('livraisons')}>Voir</button>
        </div>
      )}

      {livAFaire.length > 0 && (
        <div className="alerte alerte-info alerte-action" role="status">
          <Truck size={18} />
          <div>
            <strong>{livAFaire.length} livraison{livAFaire.length > 1 ? 's' : ''} à faire aujourd’hui</strong>
            <p>
              {livAFaire
                .sort((a, b) => (a.heure || '99').localeCompare(b.heure || '99'))
                .map((l) => `${l.heure ? l.heure + ' ' : ''}${l.client} : ${formatNombre(quantiteLivraison(l))} ${mot}s`)
                .join(' · ')}
            </p>
          </div>
          <button className="btn btn-secondaire" onClick={() => allerA('livraisons')}>Livraisons</button>
        </div>
      )}

      {alertes.length > 0 && (
        <div className="alerte alerte-avertissement" role="alert">
          <TriangleAlert size={18} />
          <div>
            <strong>Ventes supérieures au stock</strong>
            <p>{alertes.map((l) => l.nom).join(', ')} : vérifiez les quantités saisies {estAujourdhui ? 'aujourd’hui' : 'ce jour-là'}.</p>
          </div>
        </div>
      )}

      <div className="grille-kpi">
        <Kpi
          accent
          libelle={estAujourdhui ? 'Chiffre d’affaires du jour' : `Chiffre d’affaires du ${formatDateFr(jour)}`}
          valeur={formatNombre(t.montant)}
          unite="FCFA"
          icone={Banknote}
          detail={
            <>
              <Tendance actuel={t.montant} precedent={totHier.montant} libelle={estAujourdhui ? 'hier' : 'la veille'} />
              {t.repas > 0 && <span className="discret">· après {formatFCFA(t.repas)} de repas</span>}
              {t.wave > 0 && <span className="discret">· dont {formatFCFA(t.wave)} par Wave</span>}
            </>
          }
        />
        <Kpi
          libelle={`${Mots(mot)} vendus`}
          valeur={formatNombre(t.vendu)}
          unite={`/ ${formatNombre(t.fabrique)}`}
          icone={ShoppingBasket}
          detail={
            <span className="discret">
              {t.livre ? `+ ${formatNombre(t.livre)} livrés · ` : ''}Écoulement {formatPourcent(t.fabrique ? Math.min(1, (t.vendu + t.livreBoutique) / t.fabrique) : 0)}
            </span>
          }
        />
        <Kpi
          libelle="Stock restant"
          valeur={formatNombre(t.restant)}
          unite={`${mot}s`}
          icone={Package}
          detail={<span className="discret">Fabriqué − vendu (table de vente)</span>}
        />
        <Kpi
          libelle="Chiffre d’affaires du mois"
          valeur={formatNombre(totMois.montant)}
          unite="FCFA"
          icone={CalendarDays}
          detail={<span className="discret">{formatMois(jour)} · {formatNombre(totMois.sortis)} {mot}s vendus{totMois.livre ? ` (dont ${formatNombre(totMois.livre)} livrés)` : ''}</span>}
        />
      </div>

      <div className={`alerte alerte-action bandeau-fin-journee ${cloture ? 'alerte-succes' : 'alerte-neutre'}`} role="status">
        <span className="bandeau-icone"><Lock size={18} /></span>
        <div>
          <strong>{cloture ? `Journée clôturée à ${heureTicket(cloture.le)}` : 'Journée non clôturée'}</strong>
          <p>
            {cloture
              ? 'Chiffres verrouillés. Le rapport peut être envoyé par WhatsApp.'
              : 'En fin de journée : notez les invendus, comptez la caisse, puis clôturez pour verrouiller les chiffres et envoyer le rapport.'}
          </p>
        </div>
        <div className="actions">
          {cloture ? (
            <button className="btn btn-secondaire" onClick={() => setFenetre({ type: 'jour', date: jour })}><Send size={15} /> Rapport du jour</button>
          ) : (
            <button className="btn btn-principal" onClick={() => setFenetre('cloture')}><Lock size={15} /> Clôturer la journée</button>
          )}
        </div>
      </div>

      <section className="carte bilan-mois">
        <div className="bilan-titre">
          <span className="kpi-icone"><Wallet size={18} /></span>
          <div>
            <h2>Bilan de {formatMois(jour).toLowerCase()}{vueTout ? '' : ` · ${libelleActivite(donnees.activite)}`}</h2>
            <p className="discret">{vueTout ? 'Ventes et livraisons − toutes les dépenses du mois' : 'Ventes et livraisons de cette activité − ses dépenses (hors dépenses communes)'}</p>
          </div>
        </div>
        <dl className="bilan-chiffres">
          <div>
            <dt>Ventes</dt>
            <dd>{formatFCFA(totMois.montant)}</dd>
            {parActivite && (
              <small className="bilan-activites">{[...parActivite.map((a) => `${a.libelle} ${formatFCFA(a.montant)}`), ...(totMois.wave > 0 ? [`dont Wave ${formatFCFA(totMois.wave)}`] : [])].join(' · ')}</small>
            )}
          </div>
          <div><dt>Dépenses</dt><dd>{formatFCFA(depMois)}</dd></div>
          {(
            <div>
              <dt>Résultat</dt>
              <dd className={totMois.montant - depMois >= 0 ? 'texte-succes' : 'texte-danger'}>
                {totMois.montant - depMois > 0 ? '+' : ''}{formatFCFA(totMois.montant - depMois)}
              </dd>
            </div>
          )}
        </dl>
        <div className="bilan-liens">
          <button className="btn-lien" onClick={() => setFenetre({ type: 'mois', date: jour })}>Rapport du mois <Send size={14} /></button>
          <button className="btn-lien" onClick={() => allerA('depenses')}>Dépenses <ArrowRight size={14} /></button>
        </div>
      </section>

      {caissesActivites ? (
        <div className="caisses-activites">
          {caissesActivites.map((c) => (
            <TotalCaisse key={`${c.id}-${jour}`} estAujourdhui={estAujourdhui} verrouille={!!cloture} donnees={c.vue} setDonnees={setDonnees} jour={jour} ventesBoutique={c.ventesBoutique} />
          ))}
        </div>
      ) : (
        <TotalCaisse key={jour} estAujourdhui={estAujourdhui} verrouille={!!cloture} donnees={donnees} setDonnees={setDonnees} jour={jour} ventesBoutique={t.montant - t.montantLivre} />
      )}

      <div className="grille-dashboard">
        <Carte
          titre="Chiffre d’affaires — 7 derniers jours"
          sousTitre={`Total ${formatMois(jour).toLowerCase()} : ${formatFCFA(totMois.montant)}`}
        >
          <Histogramme serie={serie} dateMiseEnAvant={jour} mot={mot} />
        </Carte>

        <Carte
          titre={`${t.livre ? 'Ventes et livraisons' : 'Ventes par produit'} ${estAujourdhui ? 'du jour' : `du ${formatDateFr(jour)}`}`}
          actions={
            <button className="btn-lien" onClick={() => allerA('inventaire')}>
              Inventaire <ArrowRight size={14} />
            </button>
          }
        >
          {aucuneSaisie ? (
            <Vide
              icone={ClipboardPen}
              titre={estAujourdhui ? 'Aucune saisie aujourd’hui' : `Aucune saisie le ${formatDateFr(jour)}`}
              texte="Enregistrez la production et les ventes pour suivre la journée."
              action={<button className="btn btn-secondaire" onClick={() => allerA('saisie')}>Commencer la saisie</button>}
            />
          ) : (
            <ul className="liste-produits-jour">
              {lignesActives
                .sort((a, b) => b.montant - a.montant)
                .map((l) => {
                  // Sortis de la boutique : vendus + livrés depuis le stock de la boutique
                  const taux = l.fabrique ? Math.min(1, (l.vendu + l.livreBoutique) / l.fabrique) : 0
                  const aPart = l.livre - l.livreBoutique
                  return (
                    <li key={l.id} className={idsPatisserie?.has(l.id) ? 'ligne-patisserie' : undefined}>
                      <div className="ligne-produit-jour">
                        <span className="nom">{l.nom}</span>
                        <span className="montant">{formatFCFA(l.montant)}</span>
                      </div>
                      <div className="progression" aria-hidden="true">
                        <span style={{ width: `${taux * 100}%` }} />
                      </div>
                      <div className="ligne-produit-jour discret">
                        <span>
                          {formatNombre(l.vendu)} vendus{l.livreBoutique ? ` + ${formatNombre(l.livreBoutique)} livrés` : ''} sur {formatNombre(l.fabrique)}{aPart > 0 ? ` · ${formatNombre(aPart)} livrés à part` : ''}
                        </span>
                        <span>{formatPourcent(taux)}</span>
                      </div>
                    </li>
                  )
                })}
            </ul>
          )}
        </Carte>
      </div>
    </>
  )
}
