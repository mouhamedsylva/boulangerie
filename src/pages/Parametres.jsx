import { useCallback, useEffect, useRef, useState } from 'react'
import { ArchiveRestore, CircleCheck, Database, Download, FolderSync, HardDrive, History, KeyRound, Lock, MessageCircle, Plus, Store, Trash2, TriangleAlert, Upload, Palette } from 'lucide-react'
import { aujourdhui, formatDateFr } from '../lib/format'
import { nouvelId, useStatutSynchro } from '../lib/store'
import { numeroWhatsApp } from '../lib/livraisons'
import { ErreurReseau, api, auth, envoyerTout } from '../lib/api'
import { enregistrerJeton, memoriserPinLocal } from '../lib/auth'

const LIBELLES_ETAT = {
  synchro: 'Connecté, données synchronisées',
  envoi: 'Envoi en cours…',
  connexion: 'Connexion au serveur…',
  'hors-ligne': 'Serveur injoignable (données gardées sur cet appareil)',
  'connexion-requise': 'Code PIN à saisir pour synchroniser',
  erreur: 'Erreur du serveur',
}

// Destinataires des rapports WhatsApp (gérant, propriétaire…)
function SectionRapports({ donnees, setDonnees }) {
  const liste = donnees.parametres.destinataires || []
  const enregistrer = (destinataires) => setDonnees((d) => ({ ...d, parametres: { ...d.parametres, destinataires } }))
  const modifier = (id, champ, v) => enregistrer(liste.map((x) => (x.id === id ? { ...x, [champ]: v } : x)))
  return (
    <Section
      icone={MessageCircle}
      titre="Rapports WhatsApp"
      description="Personnes qui reçoivent le rapport de fin de journée (à la clôture) et de fin de mois, en un clic."
    >
      <div className="destinataires">
        {liste.map((x) => (
          <div key={x.id} className="destinataire">
            <input aria-label="Nom" placeholder="Nom" value={x.nom} onChange={(e) => modifier(x.id, 'nom', e.target.value)} />
            <input aria-label="Rôle" placeholder="Rôle (ex. propriétaire)" value={x.role || ''} onChange={(e) => modifier(x.id, 'role', e.target.value)} />
            <input
              aria-label="Numéro WhatsApp"
              type="tel"
              placeholder="ex. 77 123 45 67"
              value={x.telephone}
              onChange={(e) => modifier(x.id, 'telephone', e.target.value)}
              aria-invalid={x.telephone && numeroWhatsApp(x.telephone).length < 9 ? true : undefined}
            />
            <button
              className="btn-icone"
              aria-label={`Retirer ${x.nom || 'ce destinataire'}`}
              onClick={async () => (await demander({ titre: 'Retirer le destinataire', message: `Retirer ${x.nom || 'ce destinataire'} des rapports ?`, confirmer: 'Retirer', danger: true })) && enregistrer(liste.filter((y) => y.id !== x.id))}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
      <p className="aide">Numéro sénégalais à 9 chiffres (l’indicatif 221 est ajouté), ou numéro complet avec l’indicatif du pays.</p>
      <div className="actions">
        <button className="btn btn-secondaire" onClick={() => enregistrer([...liste, { id: nouvelId(), nom: '', role: liste.length ? 'gérant' : 'propriétaire', telephone: '' }])}>
          <Plus size={15} /> Ajouter un destinataire
        </button>
      </div>
    </Section>
  )
}

// Serveur NestJS + base MySQL : état et envoi manuel de toutes les données
function SectionServeur({ donnees, afficher }) {
  const s = useStatutSynchro()
  const [envoi, setEnvoi] = useState(false)
  const [base, setBase] = useState(null)

  async function verifier() {
    try {
      setBase(await api.get('/donnees/etat'))
    } catch (e) {
      afficher(`Serveur injoignable : ${e.message}`, true)
    }
  }

  async function toutEnvoyer() {
    if (!(await demander({ titre: 'Envoyer au serveur', message: 'Envoyer toutes les données de cet appareil au serveur ?', details: 'Rien n’est supprimé sur le serveur.', confirmer: 'Envoyer' }))) return
    setEnvoi(true)
    try {
      const r = await envoyerTout(donnees)
      setBase({ compteurs: r.enBase })
      afficher(`Données envoyées : ${r.enBase.jours} jours de saisie, ${r.enBase.produits} produits, ${r.enBase.livraisons} livraisons enregistrés sur le serveur.`)
    } catch (e) {
      afficher(`Envoi impossible : ${e.message}`, true)
    } finally {
      setEnvoi(false)
    }
  }

  const c = base?.compteurs
  return (
    <Section
      icone={Database}
      titre="Serveur et base de données"
      description="Les données sont enregistrées dans la base MySQL (Laragon) via l’API, et gardées aussi sur cet appareil."
    >
      <dl className="serveur-etat">
        <div><dt>État</dt><dd className={s.etat === 'synchro' ? 'texte-succes' : s.etat === 'erreur' ? 'texte-danger' : ''}>{LIBELLES_ETAT[s.etat]}</dd></div>
        {s.derniereSynchro && <div><dt>Dernière synchronisation</dt><dd>{s.derniereSynchro.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</dd></div>}
        {s.enAttente > 0 && <div><dt>En attente d’envoi</dt><dd>{s.enAttente}</dd></div>}
        {c && <div><dt>Sur le serveur</dt><dd>{c.jours} jours de saisie · {c.produits} produits · {c.depenses} dépenses · {c.livraisons} livraisons · {c.comptages} comptages</dd></div>}
        {base?.derniersJours?.length > 0 && <div><dt>Derniers jours enregistrés</dt><dd>{base.derniersJours.map(formatDateFr).join(', ')}</dd></div>}
      </dl>
      {s.message && <p className="aide">{s.message}</p>}
      <div className="actions">
        <button className="btn btn-secondaire" onClick={verifier}><Database size={15} /> Vérifier le serveur</button>
        <button className="btn btn-secondaire" onClick={toutEnvoyer} disabled={envoi}><Upload size={15} /> {envoi ? 'Envoi…' : 'Envoyer mes données au serveur'}</button>
      </div>
    </Section>
  )
}
import { EnTetePage } from '../components/ui'
import { JournalComplet } from '../components/Journal'
import { NB_COPIES_GARDEES, autoriserDossier, choisirDossier, dossierPossible, ecrireDansDossier, enregistrerCopie, etatDossier, lireCopie, listerCopies, oublierDossier, telecharger } from '../lib/sauvegardes'
import { demander } from '../lib/confirmation'
import { MODES } from '../lib/apparence'

function Section({ icone: Icone, titre, description, children }) {
  return (
    <section className="carte section-reglage">
      <div className="reglage-intro">
        <span className="reglage-icone"><Icone size={18} /></span>
        <div>
          <h2>{titre}</h2>
          <p>{description}</p>
        </div>
      </div>
      <div className="reglage-contenu">{children}</div>
    </section>
  )
}

const dateHeure = (iso) => `${new Date(iso).toLocaleDateString('fr-FR')} à ${new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
const TYPES_COPIE = { auto: 'Copie du jour', manuelle: 'Copie manuelle', 'avant-restauration': 'Avant restauration' }

// Sauvegardes automatiques hors du serveur : copies sur l'appareil + dossier de l'ordinateur
function SectionSauvegardes({ donnees, restaurer, afficher }) {
  const [copies, setCopies] = useState(null)
  const [dossier, setDossier] = useState(null)
  const actualiser = useCallback(async () => {
    try {
      setCopies(await listerCopies())
      setDossier(await etatDossier())
    } catch {
      setCopies([])
    }
  }, [])
  useEffect(() => {
    let actif = true
    Promise.all([listerCopies().catch(() => []), etatDossier().catch(() => null)]).then(([c, d]) => {
      if (actif) { setCopies(c); setDossier(d) }
    })
    return () => { actif = false }
  }, [])

  async function copieMaintenant() {
    await enregistrerCopie(donnees, 'manuelle')
    await ecrireDansDossier(donnees, { forcer: true }).catch(() => false)
    await actualiser()
    afficher('Copie enregistrée sur cet appareil.')
  }
  async function restaurerCopie(c) {
    const copie = await lireCopie(c.id)
    if (!copie) return afficher('Copie introuvable.', true)
    if (!(await demander({ titre: 'Restaurer cette copie', message: `Remplacer toutes les données par la copie du ${dateHeure(c.le)} ?`, details: `${c.resume.jours} jours de saisie, ${c.resume.livraisons} livraisons, ${c.resume.depenses} dépenses. Une copie des données actuelles est faite juste avant : vous pourrez revenir en arrière.`, confirmer: 'Restaurer', danger: true }))) return
    await enregistrerCopie(donnees, 'avant-restauration')
    restaurer(copie.donnees, `Copie du ${dateHeure(c.le)} restaurée. Une copie « avant restauration » a été gardée.`)
    await actualiser()
  }
  async function brancherDossier() {
    try {
      await choisirDossier()
      await ecrireDansDossier(donnees, { forcer: true })
      await actualiser()
      afficher('Dossier choisi : une sauvegarde y sera écrite chaque jour.')
    } catch (e) {
      if (e?.name !== 'AbortError') afficher(`Dossier impossible à utiliser : ${e.message}`, true)
    }
  }
  async function autoriser() {
    if (await autoriserDossier()) {
      await ecrireDansDossier(donnees).catch(() => false)
      await actualiser()
    }
  }

  return (
    <Section
      icone={HardDrive}
      titre="Sauvegardes automatiques"
      description={`Chaque jour, une copie complète est gardée sur cet appareil, en dehors du serveur en ligne (${NB_COPIES_GARDEES} derniers jours). Restauration en un clic.`}
    >
      {dossierPossible() && (
        <div className="bloc-dossier">
          <FolderSync size={18} aria-hidden="true" />
          <div>
            {dossier?.dossier ? (
              <>
                <strong>Dossier : {dossier.dossier.name}</strong>
                <p className="discret">
                  {dossier.derniere ? `Dernier fichier : ${dossier.derniere.nom} (${dateHeure(dossier.derniere.le)})` : 'Aucun fichier écrit pour l’instant.'}
                  {dossier.permission !== 'granted' && ' · Le navigateur demande votre accord pour écrire dans ce dossier.'}
                </p>
              </>
            ) : (
              <>
                <strong>Copie dans un dossier de l’ordinateur</strong>
                <p className="discret">Choisissez un dossier (idéalement synchronisé avec OneDrive ou Google Drive) : un fichier de sauvegarde y sera écrit automatiquement chaque jour.</p>
              </>
            )}
          </div>
          <div className="actions">
            {dossier?.dossier && dossier.permission !== 'granted' && <button className="btn btn-principal" onClick={autoriser}>Autoriser</button>}
            <button className="btn btn-secondaire" onClick={brancherDossier}>{dossier?.dossier ? 'Changer' : 'Choisir un dossier'}</button>
            {dossier?.dossier && <button className="btn btn-secondaire" onClick={async () => { await oublierDossier(); await actualiser() }}>Arrêter</button>}
          </div>
        </div>
      )}
      {copies === null ? (
        <p className="discret">Chargement…</p>
      ) : copies.length === 0 ? (
        <p className="discret">Aucune copie pour l’instant : la première est faite automatiquement après la synchronisation avec le serveur.</p>
      ) : (
        <ul className="liste-copies">
          {copies.map((c) => (
            <li key={c.id}>
              <div>
                <strong>{dateHeure(c.le)}</strong> <span className="badge badge-neutre">{TYPES_COPIE[c.type] || c.type}</span>
                <div className="discret petit">
                  {c.resume.jours} jours de saisie · {c.resume.livraisons} livraisons · {c.resume.depenses} dépenses{c.resume.derniereSaisie ? ` · jusqu’au ${formatDateFr(c.resume.derniereSaisie)}` : ''} · {Math.max(1, Math.round(c.taille / 1024))} Ko
                </div>
              </div>
              <div className="actions">
                <button className="btn-icone" title="Télécharger" aria-label={`Télécharger la copie du ${dateHeure(c.le)}`}
                  onClick={async () => { const x = await lireCopie(c.id); if (x) telecharger(x.donnees, `sauvegarde_boulangerie_${c.le.slice(0, 10)}.json`) }}><Download size={15} /></button>
                <button className="btn btn-secondaire btn-compact" onClick={() => restaurerCopie(c)}><ArchiveRestore size={14} /> Restaurer</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <button className="btn btn-secondaire" onClick={copieMaintenant}><HardDrive size={15} /> Faire une copie maintenant</button>
      </div>
    </Section>
  )
}

export default function Parametres({ donnees, setDonnees, onVerrouiller, apparence }) {
  const [nom, setNom] = useState(donnees.parametres.nomBoulangerie)
  const [adresse, setAdresse] = useState(donnees.parametres.adresse || '')
  const [telephone, setTelephone] = useState(donnees.parametres.telephone || '')
  const [ancien, setAncien] = useState('')
  const [nouveau, setNouveau] = useState('')
  const [message, setMessage] = useState(null)
  const fichier = useRef(null)

  const afficher = (texte, erreur = false) => setMessage({ texte, erreur })
  const nbJours = Object.keys(donnees.saisies).length

  function enregistrerNom(e) {
    e.preventDefault()
    const n = nom.trim()
    if (!n) return afficher('Le nom ne peut pas être vide.', true)
    setDonnees((d) => ({
      ...d,
      parametres: { ...d.parametres, nomBoulangerie: n, adresse: adresse.trim(), telephone: telephone.trim() },
    }))
    afficher('Informations de l’établissement enregistrées.')
  }

  async function changerPin(e) {
    e.preventDefault()
    if (!/^\d{4,6}$/.test(nouveau)) return afficher('Le nouveau code doit contenir 4 à 6 chiffres.', true)
    try {
      // Vérifié et enregistré par le serveur ; les autres appareils devront saisir le nouveau code
      const r = await auth.changerPin(ancien, nouveau)
      enregistrerJeton(r.jeton)
      await memoriserPinLocal(nouveau)
    } catch (err) {
      if (err instanceof ErreurReseau) return afficher('Serveur injoignable : le code ne peut être changé qu’en ligne.', true)
      return afficher(err.status === 401 ? 'Code PIN actuel incorrect.' : err.message, true)
    }
    setAncien('')
    setNouveau('')
    afficher('Code PIN modifié. Les autres appareils devront saisir le nouveau code.')
  }

  function exporter() {
    const blob = new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `sauvegarde_boulangerie_${aujourdhui()}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    afficher('Sauvegarde exportée.')
  }

  // Remplace toutes les données (fichier ou copie automatique)
  function restaurer(d, message) {
    // Le code PIN n'est pas dans la sauvegarde (il reste sur le serveur) : un ancien hachage est ignoré
    const parametres = { ...(d.parametres || {}) }
    delete parametres.pinHash
    // Sauvegarde faite avant les factures : celles d'aujourd'hui sont gardées
    setDonnees((actuel) => ({ ...d, parametres, factures: d.factures || actuel.factures || [] }), { forcer: true })
    setNom(d.parametres?.nomBoulangerie || nom)
    setAdresse(d.parametres?.adresse || '')
    setTelephone(d.parametres?.telephone || '')
    afficher(message)
  }

  async function importer(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const d = JSON.parse(await f.text())
      if (!Array.isArray(d.produits) || typeof d.saisies !== 'object') throw new Error()
      if (!(await demander({ titre: 'Restaurer une sauvegarde', message: 'Remplacer toutes les données actuelles par celles du fichier ?', details: 'Les données actuelles seront perdues : faites d’abord une sauvegarde si besoin. Le code PIN est conservé.', confirmer: 'Remplacer les données', danger: true }))) return
      restaurer(d, 'Données restaurées.')
    } catch {
      afficher('Fichier de sauvegarde invalide.', true)
    }
  }

  return (
    <>
      <EnTetePage titre="Paramètres" sousTitre="Établissement, sécurité et sauvegarde des données" />

      {message && (
        <div className={`alerte ${message.erreur ? 'alerte-danger' : 'alerte-succes'}`} role="status">
          {message.erreur ? <TriangleAlert size={18} /> : <CircleCheck size={18} />}
          <div><strong>{message.texte}</strong></div>
        </div>
      )}

      <Section icone={Store} titre="Établissement" description="Ces informations apparaissent dans l’en-tête de l’application et des inventaires PDF.">
        <form className="formulaire" onSubmit={enregistrerNom}>
          <label className="champ">
            <span>Nom de la boulangerie</span>
            <input value={nom} onChange={(e) => setNom(e.target.value)} />
          </label>
          <label className="champ">
            <span>Adresse <em className="facultatif">facultatif</em></span>
            <input value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="ex. Rue 10 x 15, Médina, Dakar" />
          </label>
          <label className="champ">
            <span>Téléphone <em className="facultatif">facultatif</em></span>
            <input type="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="ex. 77 123 45 67" />
          </label>
          <div><button className="btn btn-principal">Enregistrer</button></div>
        </form>
      </Section>

      {apparence && (
        <Section icone={Palette} titre="Apparence" description="Mode clair ou sombre, sur cet appareil. « Automatique » suit le réglage du téléphone ou de l’ordinateur. Les documents (aperçus, PDF) restent sur fond blanc.">
          <div className="segment" role="tablist" aria-label="Apparence">
            {MODES.map((m) => (
              <button type="button" role="tab" key={m.id} aria-selected={apparence.choix === m.id} onClick={() => apparence.choisir(m.id)}>{m.libelle}</button>
            ))}
          </div>
        </Section>
      )}

      <Section icone={KeyRound} titre="Sécurité" description="Code PIN de 4 à 6 chiffres, vérifié par le serveur et demandé à chaque ouverture de l’application.">
        <form className="formulaire" onSubmit={changerPin}>
          <div className="champs-2">
            <label className="champ">
              <span>Code actuel</span>
              <input type="password" inputMode="numeric" maxLength={6} value={ancien} onChange={(e) => setAncien(e.target.value.replace(/\D/g, ''))} />
            </label>
            <label className="champ">
              <span>Nouveau code</span>
              <input type="password" inputMode="numeric" maxLength={6} value={nouveau} onChange={(e) => setNouveau(e.target.value.replace(/\D/g, ''))} />
            </label>
          </div>
          <div className="actions">
            <button className="btn btn-principal">Modifier le code</button>
            <button type="button" className="btn btn-secondaire" onClick={onVerrouiller}><Lock size={15} /> Verrouiller maintenant</button>
          </div>
        </form>
      </Section>

      <Section
        icone={Download}
        titre="Sauvegarde des données"
        description={`Enregistrement automatique sur cet appareil · ${donnees.produits.length} produits, ${nbJours} jour${nbJours > 1 ? 's' : ''} de saisie.`}
      >
        <p className="aide">Exportez régulièrement une copie pour la conserver ou la transférer sur un autre appareil. Les photos des factures n’y sont pas : elles restent sur le serveur.</p>
        <div className="actions">
          <button className="btn btn-secondaire" onClick={exporter}><Download size={15} /> Exporter</button>
          <button className="btn btn-secondaire" onClick={() => fichier.current.click()}><Upload size={15} /> Restaurer</button>
          <input ref={fichier} type="file" accept="application/json" hidden onChange={importer} />
        </div>
      </Section>

      <SectionRapports donnees={donnees} setDonnees={setDonnees} />

      <SectionServeur donnees={donnees} afficher={afficher} />

      <SectionSauvegardes donnees={donnees} restaurer={restaurer} afficher={afficher} />

      <Section icone={History} titre="Journal des modifications" description="Trace de chaque clôture, de chaque réouverture (avec son motif et les chiffres modifiés) et des absences de livraison déclarées. Ce journal ne peut être ni modifié ni effacé.">
        <JournalComplet donnees={donnees} />
      </Section>
    </>
  )
}
