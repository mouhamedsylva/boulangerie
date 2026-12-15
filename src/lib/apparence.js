// Apparence : mode clair, sombre ou automatique (suit le réglage du téléphone / de l'ordinateur).
// Le choix est gardé sur l'appareil. index.html l'applique avant l'affichage (pas de flash blanc).
import { useEffect, useState } from 'react'

const CLE = 'boulangerie-apparence'
export const MODES = [
  { id: 'clair', libelle: 'Clair' },
  { id: 'sombre', libelle: 'Sombre' },
  { id: 'auto', libelle: 'Automatique' },
]
const systeme = () => window.matchMedia?.('(prefers-color-scheme: dark)')
const lireChoix = () => {
  const c = localStorage.getItem(CLE)
  return MODES.some((m) => m.id === c) ? c : 'auto'
}
export const modeEffectif = (choix) => (choix === 'auto' ? (systeme()?.matches ? 'sombre' : 'clair') : choix)

function appliquer(choix) {
  const mode = modeEffectif(choix)
  const racine = document.documentElement
  if (mode === 'sombre') racine.dataset.mode = 'sombre'
  else delete racine.dataset.mode
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'sombre' ? '#0c0b0a' : '#94501a')
}

const abonnes = new Set()
// { choix, mode, choisir } : choix enregistré ('clair' | 'sombre' | 'auto') et mode affiché
export function useApparence() {
  const [choix, setChoix] = useState(lireChoix)
  const [, rafraichir] = useState(0)
  useEffect(() => {
    const maj = (c) => setChoix(c)
    abonnes.add(maj)
    const media = systeme()
    const changement = () => { appliquer(lireChoix()); rafraichir((n) => n + 1) }
    media?.addEventListener?.('change', changement)
    return () => { abonnes.delete(maj); media?.removeEventListener?.('change', changement) }
  }, [])
  function choisir(c) {
    localStorage.setItem(CLE, c)
    appliquer(c)
    abonnes.forEach((f) => f(c))
  }
  return { choix, mode: modeEffectif(choix), choisir }
}
