// Demande de confirmation, à la place de window.confirm().
// Usage : if (!(await demander({ titre, message, details, confirmer: 'Supprimer', danger: true }))) return
// La fenêtre est affichée par <Confirmations /> (components/Confirmation.jsx), placé une fois dans App.
let afficher = null

export function enregistrerAffichage(fn) {
  afficher = fn
  return () => { if (afficher === fn) afficher = null }
}

export function demander({ titre = 'Confirmer', message = '', details = null, confirmer = 'Confirmer', annuler = 'Annuler', danger = false } = {}) {
  if (!afficher) return Promise.resolve(window.confirm(message || titre))
  return new Promise((resolve) => afficher({ titre, message, details, confirmer, annuler, danger, resolve }))
}
