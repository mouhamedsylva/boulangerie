import { useState } from 'react'
import { Banknote, Trash2, Check, HandCoins, Wallet } from 'lucide-react'
import { formatDateFr, formatFCFA, formatNombre } from '../lib/format'
import { nouvelId } from '../lib/store'
import { ACTIVITES, activiteComptage, avecPatisserie, libelleActivite } from '../lib/activite'
import { avecWave, waveDuJour } from '../lib/wave'
import { avecVersement, versementDuJour } from '../lib/versements'
import { avecRetrait, dernierComptage, emporteursConnus, fondVeille } from '../lib/fondCaisse'
import { livraisonsEncaissees } from '../lib/livraisons'
import { demander } from '../lib/confirmation'

const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// Comptage de la caisse : on note le montant réellement présent dans la caisse,
// autant de fois que voulu dans la journée. Le dernier comptage fait foi.
// comptages : [{ id, date, le (ISO), montant, note, activite }] : une caisse par activité
// (boulangerie, pâtisserie). En vue « Tout », le montant en caisse additionne le dernier
// comptage de chaque activité.
// Wave : un total par jour, commun aux deux activités (lib/wave.js). Encaissé = espèces + Wave.
export default function TotalCaisse({ donnees, setDonnees, jour, ventesBoutique, estAujourdhui = true, verrouille = false }) {
  const [montant, setMontant] = useState('')
  const [note, setNote] = useState('')
  // Fermeture sans comptage préalable : compté + laissé + emporté par, en une fois
  const [fCompte, setFCompte] = useState('')
  const [fLaisse, setFLaisse] = useState('')
  const [fPar, setFPar] = useState('')
  const vueTout = !donnees.activite || donnees.activite === 'tout'
  const complet = donnees.complet || donnees
  const plusieursActivites = avecPatisserie(complet)
  const [activiteChoisie, setActiviteChoisie] = useState('boulangerie')
  const activite = vueTout ? activiteChoisie : donnees.activite
  const comptages = (donnees.comptages || []).filter((c) => c.date === jour).sort((a, b) => b.le.localeCompare(a.le))
  // Dernier comptage de chaque activité, additionnés
  const derniers = ACTIVITES.map((a) => comptages.find((c) => activiteComptage(c) === a.id)).filter(Boolean)
  const dernier = derniers.length ? { le: derniers[0].le, montant: derniers.reduce((s, c) => s + c.montant, 0) } : null
  const valeur = Number(montant)
  const valide = montant !== '' && Number.isFinite(valeur) && valeur >= 0

  // Wave du jour (commun) : compté avec les espèces dans « Tout », ou s'il n'y a qu'une activité
  const wave = waveDuJour(complet, jour)
  const inclureWave = vueTout || (!plusieursActivites && activite === 'boulangerie')
  // En vue « Tout » avec deux activités : différence globale seulement quand chaque caisse est comptée
  const toutesComptees = derniers.length === ACTIVITES.length
  const comparer = dernier && (!vueTout || !plusieursActivites || toutesComptees)
  const encaisse = dernier ? dernier.montant + (inclureWave ? wave || 0 : 0) : null
  // Versé par le propriétaire (commun, même règle que le Wave) : pas une vente, mais dans la caisse
  const versement = versementDuJour(complet, jour)
  const versementCompte = inclureWave ? versement || 0 : 0
  // Monnaie laissée dans la caisse le jour précédent : déjà dans la caisse, donc attendue
  const fond = fondVeille(donnees, jour)
  // Livraisons payées à la livraison ce jour : l'argent est dans la caisse
  const livraisons = livraisonsEncaissees(donnees, jour)
  const attendu = ventesBoutique + versementCompte + fond.montant + livraisons.montant
  // ventesBoutique contient déjà le Wave (quand il est compté) : on le montre à part
  const waveAttendu = inclureWave ? wave || 0 : 0
  const lignesAttendu = [
    [`Ventes à la table de vente (après repas)`, ventesBoutique - waveAttendu],
    ...(waveAttendu > 0 ? [['Payé par Wave', waveAttendu]] : []),
    ...(livraisons.montant > 0 ? [[`Livraisons payées (${livraisons.liste.map((l) => l.client).join(', ')})`, livraisons.montant, livraisons.liste.map((l) => `${l.numero} · ${l.client} : ${formatFCFA(l.montant)}`).join('\n')]] : []),
    ...(versementCompte > 0 ? [['Versé par le propriétaire', versementCompte]] : []),
    ...(fond.montant > 0 ? [[`Fond laissé la veille (${formatDateFr(fond.details[0].date)})`, fond.montant]] : []),
  ]
  // Fermeture : la somme laissée se note sur le dernier comptage de la caisse choisie
  const cible = dernierComptage(complet, jour, activite)
  const ecart = comparer ? encaisse - attendu : 0

  const fCompteN = Number(fCompte)
  const fLaisseN = fLaisse === '' ? 0 : Number(fLaisse)
  const fValide = fCompte !== '' && Number.isFinite(fCompteN) && fCompteN >= 0 && Number.isFinite(fLaisseN) && fLaisseN >= 0 && fLaisseN <= fCompteN

  function enregistrerFermeture(e) {
    e.preventDefault()
    if (!fValide) return
    const c = { id: nouvelId(), date: jour, le: new Date().toISOString(), montant: Math.round(fCompteN), note: 'Fermeture de la caisse', activite, laisse: Math.round(fLaisseN) }
    if (fPar.trim()) c.emportePar = fPar.trim().slice(0, 60)
    setDonnees((d) => ({ ...d, comptages: [...(d.comptages || []), c] }))
    setFCompte('')
    setFLaisse('')
    setFPar('')
  }

  function enregistrer(e) {
    e.preventDefault()
    if (!valide) return
    const c = { id: nouvelId(), date: jour, le: new Date().toISOString(), montant: Math.round(valeur), note: note.trim(), activite }
    setDonnees((d) => ({ ...d, comptages: [...(d.comptages || []), c] }))
    setMontant('')
    setNote('')
  }

  async function supprimer(c) {
    const ok = await demander({
      titre: 'Supprimer ce comptage',
      message: `Supprimer le comptage de ${formatFCFA(c.montant)} fait à ${heure(c.le)} ?`,
      details: 'La différence de caisse sera recalculée avec le comptage précédent (ou sans comptage).',
      confirmer: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    const id = c.id
    setDonnees((d) => ({ ...d, comptages: (d.comptages || []).filter((c) => c.id !== id) }))
  }

  function changerVersement(v) {
    const n = v === '' ? undefined : Math.max(0, parseInt(v, 10) || 0)
    setDonnees((d) => avecVersement(d, jour, n))
  }

  function changerLaisse(v) {
    if (!cible) return
    setDonnees((d) => avecRetrait(d, cible.id, { laisse: v === '' ? null : Math.max(0, parseInt(v, 10) || 0) }))
  }

  function changerEmportePar(v) {
    if (!cible) return
    setDonnees((d) => avecRetrait(d, cible.id, { emportePar: v.slice(0, 60) }))
  }

  function changerWave(v) {
    const n = v === '' ? undefined : Math.max(0, parseInt(v, 10) || 0)
    setDonnees((d) => avecWave(d, jour, n))
  }

  return (
    <section className="carte total-caisse">
      <div className="total-caisse-gauche">
        <div className="bilan-titre">
          <span className="kpi-icone"><Banknote size={18} /></span>
          <div>
            <h2>Total de caisse{vueTout ? '' : ` · ${libelleActivite(activite)}`}</h2>
            <p className="discret">{estAujourdhui ? 'Notez l’argent présent dans la caisse en ce moment' : `Comptages du ${formatDateFr(jour)} (vous pouvez en ajouter un)`}</p>
          </div>
        </div>

        {verrouille && <p className="discret">Journée clôturée : comptages verrouillés.</p>}
        <form className="total-caisse-form" onSubmit={enregistrer} hidden={verrouille}>
          {vueTout && (
            <label className="champ">
              <span>Caisse</span>
              <select value={activiteChoisie} onChange={(e) => setActiviteChoisie(e.target.value)} aria-label="Caisse de l’activité">
                {ACTIVITES.map((a) => <option key={a.id} value={a.id}>{a.libelle}</option>)}
              </select>
            </label>
          )}
          <label className="champ">
            <span>Montant compté <em className="discret">(espèces)</em></span>
            <div className="champ-suffixe">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                placeholder="0"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                aria-label="Montant en caisse"
              />
              <span>FCFA</span>
            </div>
          </label>
          <label className="champ">
            <span>Note <em className="discret">(facultatif)</em></span>
            <input type="text" placeholder="Ex. : fin de matinée" value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} />
          </label>
          <button className="btn btn-principal" type="submit" disabled={!valide}>
            <Check size={16} /> Enregistrer
          </button>
        </form>

        <div className="champ-wave">
          <img className="wave-icone" src="/wave.png" alt="Wave" width="40" height="40" />
          <label htmlFor={`wave-${jour}`}>
            <strong>Reçu par Wave</strong>
            <span className="discret">
              Total du jour lu dans l’application Wave{plusieursActivites ? ' · commun aux deux activités' : ''}
            </span>
          </label>
          <div className="champ-suffixe">
            <input
              id={`wave-${jour}`}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              placeholder="0"
              disabled={verrouille}
              value={wave ?? ''}
              onFocus={(e) => e.target.select()}
              onChange={(e) => changerWave(e.target.value)}
              aria-label="Montant reçu par Wave"
            />
            <span>FCFA</span>
          </div>
        </div>

        <div className="champ-wave champ-versement">
          <span className="versement-icone" aria-hidden="true"><HandCoins size={19} /></span>
          <label htmlFor={`versement-${jour}`}>
            <strong>Versé par le propriétaire</strong>
            <span className="discret">
              Somme mise dans la caisse (monnaie, fond de caisse) · pas une vente{plusieursActivites ? ' · commun' : ''}
            </span>
          </label>
          <div className="champ-suffixe">
            <input
              id={`versement-${jour}`}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              placeholder="0"
              disabled={verrouille}
              value={versement ?? ''}
              onFocus={(e) => e.target.select()}
              onChange={(e) => changerVersement(e.target.value)}
              aria-label="Somme versée par le propriétaire"
            />
            <span>FCFA</span>
          </div>
        </div>
        <div className="fermeture-caisse">
          <div className="fermeture-titre">
            <span className="versement-icone" aria-hidden="true"><Wallet size={19} /></span>
            <div>
              <strong>Fermeture de la caisse{plusieursActivites ? ` · ${libelleActivite(activite)}` : ''}</strong>
              <span className="discret">Monnaie laissée dans la caisse pour le lendemain ; le reste est emporté</span>
            </div>
          </div>
          {!cible ? (
            <form className="fermeture-champs fermeture-nouvelle" onSubmit={enregistrerFermeture} hidden={verrouille}>
              <label className="champ">
                <span>Montant compté <em className="discret">(espèces)</em></span>
                <div className="champ-suffixe">
                  <input type="number" inputMode="numeric" min="0" step="1" placeholder="0" value={fCompte}
                    onChange={(e) => setFCompte(e.target.value)} aria-label="Montant compté à la fermeture" />
                  <span>FCFA</span>
                </div>
              </label>
              <label className="champ">
                <span>Laissé dans la caisse</span>
                <div className="champ-suffixe">
                  <input type="number" inputMode="numeric" min="0" step="1" placeholder="0" value={fLaisse}
                    onChange={(e) => setFLaisse(e.target.value)} aria-label="Somme laissée dans la caisse" />
                  <span>FCFA</span>
                </div>
              </label>
              <label className="champ">
                <span>Emporté par <em className="discret">(facultatif)</em></span>
                <input type="text" list="emporteurs-caisse" placeholder="Ex. : le propriétaire" value={fPar} maxLength={60}
                  onChange={(e) => setFPar(e.target.value)} aria-label="Personne qui emporte l’argent" />
                <datalist id="emporteurs-caisse">
                  {emporteursConnus(complet).map((n) => <option key={n} value={n} />)}
                </datalist>
              </label>
              <div className={`fermeture-resultat${fValide ? '' : ' fermeture-vide'}`}>
                <span className="discret">Emporté</span>
                <strong>{fValide ? formatFCFA(fCompteN - fLaisseN) : '—'}</strong>
                <small className={fCompte !== '' && fLaisseN > fCompteN ? 'texte-danger' : 'discret'}>
                  {fCompte !== '' && fLaisseN > fCompteN ? 'Le laissé dépasse le montant compté' : 'Compté − laissé'}
                </small>
              </div>
              <button className="btn btn-principal" type="submit" disabled={!fValide}><Check size={16} /> Enregistrer la fermeture</button>
            </form>
          ) : (
            <div className="fermeture-champs">
              <label className="champ">
                <span>Laissé dans la caisse</span>
                <div className="champ-suffixe">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max={cible.montant}
                    step="1"
                    placeholder="0"
                    disabled={verrouille}
                    value={cible.laisse ?? ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => changerLaisse(e.target.value)}
                    aria-label="Somme laissée dans la caisse"
                  />
                  <span>FCFA</span>
                </div>
              </label>
              <label className="champ">
                <span>Emporté par <em className="discret">(facultatif)</em></span>
                <input
                  type="text"
                  list="emporteurs-caisse"
                  placeholder="Ex. : le propriétaire"
                  disabled={verrouille}
                  value={cible.emportePar || ''}
                  onChange={(e) => changerEmportePar(e.target.value)}
                  aria-label="Personne qui emporte l’argent"
                />
                <datalist id="emporteurs-caisse">
                  {emporteursConnus(complet).map((n) => <option key={n} value={n} />)}
                </datalist>
              </label>
              <div className={`fermeture-resultat${cible.laisse == null ? ' fermeture-vide' : ''}`}>
                <span className="discret">Emporté</span>
                <strong>{cible.laisse == null ? '—' : formatFCFA(cible.montant - cible.laisse)}</strong>
                <small className="discret">Compté {formatFCFA(cible.montant)} à {heure(cible.le)}{cible.laisse != null && <> · <span className="puce-laisse">laissé {formatFCFA(cible.laisse)}</span></>}</small>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="total-caisse-droite">
        {dernier || wave !== null ? (
          <>
            <div className="total-caisse-actuel">
              <span className="discret">
                {inclureWave && wave !== null
                  ? 'Encaissé (espèces + Wave)'
                  : vueTout && derniers.length > 1 ? 'En caisse (les deux activités)' : dernier ? `En caisse (compté à ${heure(dernier.le)})` : 'En caisse'}
              </span>
              <strong>{formatNombre((dernier?.montant || 0) + (inclureWave ? wave || 0 : 0))} <small>FCFA</small></strong>
            </div>
            <dl className="total-caisse-compare">
              {inclureWave && wave !== null && !comparer && (
                <>
                  <div><dt>Espèces{dernier ? ` (${heure(dernier.le)})` : ''}</dt><dd>{dernier ? formatFCFA(dernier.montant) : 'Non comptées'}</dd></div>
                  <div><dt>Wave</dt><dd>{formatFCFA(wave)}</dd></div>
                </>
              )}
              {!inclureWave && wave !== null && (
                <div><dt>Wave (commun, compté dans « Tout »)</dt><dd>{formatFCFA(wave)}</dd></div>
              )}
              {!inclureWave && versement !== null && (
                <div><dt>Versé par le propriétaire (commun, compté dans « Tout »)</dt><dd>{formatFCFA(versement)}</dd></div>
              )}
            </dl>
            {comparer && (
              <div className="caisse-calcul" aria-label="Calcul de la différence de caisse">
                <div className="caisse-calcul-bloc">
                  <h4>Argent attendu</h4>
                  <ul>
                    {lignesAttendu.map(([lib, val, titre]) => (
                      <li key={lib} title={titre}><span>{lib}</span><span>{formatFCFA(val)}</span></li>
                    ))}
                  </ul>
                  <p className="caisse-calcul-total"><span>Total attendu</span><strong>{formatFCFA(attendu)}</strong></p>
                </div>
                <div className="caisse-calcul-bloc">
                  <h4>Argent encaissé</h4>
                  <ul>
                    <li><span>Espèces comptées ({heure(dernier.le)})</span><span>{formatFCFA(dernier.montant)}</span></li>
                    {inclureWave && wave !== null && <li><span>Wave</span><span>{formatFCFA(wave)}</span></li>}
                  </ul>
                  <p className="caisse-calcul-total"><span>Total encaissé</span><strong>{formatFCFA(encaisse)}</strong></p>
                </div>
                <p className={`caisse-calcul-ecart ${ecart === 0 ? '' : ecart > 0 ? 'texte-succes' : 'texte-danger'}`}>
                  <span>Différence (encaissé − attendu)</span>
                  <strong>{ecart > 0 ? '+' : ''}{formatFCFA(ecart)}</strong>
                  <small className="discret">{ecart === 0 ? 'La caisse est juste.' : ecart > 0 ? 'Il y a plus d’argent que prévu.' : 'Il manque de l’argent.'}</small>
                </p>
              </div>
            )}
            {!dernier && <p className="discret">Comptez aussi les espèces pour voir la différence avec les ventes.</p>}
            {dernier && !comparer && (
              <p className="discret total-caisse-activites">Chaque activité a sa caisse : comptez les deux pour voir la différence globale, ou choisissez Boulangerie ou Pâtisserie en haut.</p>
            )}
            {comptages.length > 0 && (
              <ul className="total-caisse-historique">
                {comptages.map((c) => (
                  <li key={c.id}>
                    <span className="discret">{heure(c.le)}</span>
                    <span className="montant">{formatFCFA(c.montant)}</span>
                    {(vueTout || c.note || c.laisse != null) && (
                      <span className="historique-details">
                        {vueTout && <span className="discret">{libelleActivite(activiteComptage(c))}</span>}
                        {c.note && <span className="discret">{c.note}</span>}
                        {c.laisse != null && (
                          <>
                            <span className="puce-laisse">Laissé {formatFCFA(c.laisse)}</span>
                            <span className="puce-emporte">Emporté {formatFCFA(c.montant - c.laisse)}{c.emportePar ? ` (${c.emportePar})` : ''}</span>
                          </>
                        )}
                      </span>
                    )}
                    <button className="btn-icone" hidden={verrouille} title="Supprimer" aria-label="Supprimer ce comptage" onClick={() => supprimer(c)}>
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="discret total-caisse-vide">{estAujourdhui ? 'Aucun comptage aujourd’hui. Saisissez le montant présent dans la caisse et le total reçu par Wave.' : 'Aucun comptage ce jour-là.'}</p>
        )}
      </div>
    </section>
  )
}
