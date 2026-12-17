// Mode sombre : à la compilation, chaque couleur écrite en dur dans index.css et App.css
// reçoit son équivalent sombre (même teinte, clarté inversée ; les gris prennent le bleu nuit
// du thème « Night Owl »). Les variables (--fond, --encre…)
// ont leurs valeurs sombres dans index.css ; ce module ne traite que les autres couleurs.
// Les règles sont ajoutées à la fin du fichier, sous :where(:root[data-mode='sombre']) :
// même spécificité que la règle d'origine, donc l'ordre des règles du site est respecté.
// Les documents (aperçus PDF, rapports : .doc…) et la zone de signature restent sur papier blanc.

const PREFIXE = ":where(:root[data-mode='sombre'])"
// Sélecteurs laissés en clair : documents « papier », signature, visionneuse de photos
const EXCLUS = /\.doc\b|\.doc-|\.signature|\.visionneuse/

// ---------- Couleurs : sRGB <-> OKLCH ----------
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const delin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function versOklch([r, g, b]) {
  const [R, G, B] = [r, g, b].map((v) => lin(v / 255))
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { L, C: Math.hypot(a, bb), h: Math.atan2(bb, a) }
}

function versRgb({ L, C, h }) {
  const a = C * Math.cos(h)
  const b = C * Math.sin(h)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return rgb.map((c) => Math.round(Math.min(1, Math.max(0, delin(c))) * 255))
}

function lire(texte) {
  if (texte.startsWith('#')) {
    let h = texte.slice(1)
    if (h.length <= 4) h = [...h].map((c) => c + c).join('')
    const n = (i) => parseInt(h.slice(i, i + 2), 16)
    return { rgb: [n(0), n(2), n(4)], alpha: h.length === 8 ? n(6) / 255 : 1 }
  }
  const v = texte.slice(texte.indexOf('(') + 1, -1).split(/[\s,/]+/).filter(Boolean).map(Number)
  return { rgb: v.slice(0, 3), alpha: v[3] ?? 1 }
}

const ecrire = (rgb, alpha) =>
  alpha < 1 ? `rgba(${rgb.join(', ')}, ${+alpha.toFixed(3)})` : `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`

// Gris (peu saturés) : ils prennent la teinte bleu nuit du thème Night Owl (#011627)
const NUIT = versOklch([1, 22, 39]).h
const teinte = (c, chroma) => (c.C < 0.03 ? { h: NUIT, C: chroma } : null)

// sorte : 'fond' (arrière-plans), 'texte' (couleur du texte), 'bord' (bordures, ombres, traits)
function assombrir(texte, sorte) {
  const { rgb, alpha } = lire(texte)
  const c = versOklch(rgb)
  if (alpha < 0.3) return texte // voiles et reflets légers : inchangés
  if (sorte === 'texte') {
    if (c.L > 0.62) return texte // déjà clair (texte blanc sur fond coloré…)
    return ecrire(versRgb({ L: Math.min(0.92, Math.max(0.74, 1.13 - c.L)), C: Math.min(c.C, 0.15), h: c.h, ...teinte(c, 0.025) }), alpha)
  }
  if (sorte === 'bord') {
    if (c.L < 0.7) return texte
    return ecrire(versRgb({ L: 0.3 + (1 - c.L) * 0.6, C: Math.min(c.C * 0.5, 0.05), h: c.h, ...teinte(c, 0.045) }), alpha)
  }
  // Gris foncés (bouton actif du menu…) : même clarté, teinte bleu nuit
  if (c.L < 0.4 && c.C < 0.03) return ecrire(versRgb({ L: Math.max(c.L, 0.24), C: 0.045, h: NUIT }), alpha)
  if (c.L < 0.8) return texte // fonds foncés ou saturés (boutons) : inchangés
  if (c.L > 0.995 && c.C < 0.005 && alpha === 1) return 'var(--surface)'
  return ecrire(versRgb({ L: 0.2 + (1 - c.L) * 1.1, C: Math.min(c.C * 0.6, 0.06), h: c.h, ...teinte(c, 0.045) }), alpha)
}

const COULEUR = /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d[^)]*\)/g
const sorteDe = (prop) =>
  /^(color|caret-color|-webkit-text-fill-color)$/.test(prop) ? 'texte'
    : /^(background|background-color|background-image|fill)$/.test(prop) ? 'fond'
      : /^(border|outline|box-shadow|stroke|text-decoration|accent-color|column-rule)/.test(prop) ? 'bord'
        : null

// ---------- Lecture du CSS (règles et @media, sans dépendance) ----------
function sansCommentaires(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

// Renvoie [{ selecteur, decls }] ou [{ media, regles }]
function analyser(css) {
  const regles = []
  let i = 0
  while (i < css.length) {
    const ouvre = css.indexOf('{', i)
    if (ouvre < 0) break
    const tete = css.slice(i, ouvre).trim()
    // Bloc correspondant (accolades imbriquées)
    let n = 1
    let j = ouvre + 1
    while (j < css.length && n) {
      if (css[j] === '{') n++
      else if (css[j] === '}') n--
      j++
    }
    const corps = css.slice(ouvre + 1, j - 1)
    if (tete.startsWith('@media') || tete.startsWith('@supports')) regles.push({ media: tete, regles: analyser(corps) })
    else if (!tete.startsWith('@')) regles.push({ selecteur: tete, decls: corps })
    i = j
  }
  return regles
}

function convertirRegle({ selecteur, decls }) {
  const selecteurs = selecteur.split(',').map((s) => s.trim()).filter((s) => s && !EXCLUS.test(s))
  if (!selecteurs.length) return ''
  const sorties = []
  for (const decl of decls.split(';')) {
    const k = decl.indexOf(':')
    if (k < 0) continue
    const prop = decl.slice(0, k).trim().toLowerCase()
    const valeur = decl.slice(k + 1).trim()
    if (prop.startsWith('--') || !COULEUR.test(valeur)) continue
    COULEUR.lastIndex = 0
    const sorte = sorteDe(prop)
    if (!sorte) continue
    const nouvelle = valeur.replace(COULEUR, (c) => assombrir(c, sorte))
    if (nouvelle !== valeur) sorties.push(`${prop}: ${nouvelle}`)
  }
  if (!sorties.length) return ''
  // :root lui-même (index.css) : le préfixe s'applique à l'élément
  const sel = selecteurs.map((s) => (s === ':root' ? PREFIXE : `${PREFIXE} ${s.replace(/^:root\b/, '')}`.trim())).join(', ')
  return `${sel} { ${sorties.join('; ')} }`
}

function convertir(regles) {
  return regles
    .map((r) => {
      if (r.media) {
        const corps = convertir(r.regles)
        return corps ? `${r.media} {\n${corps}\n}` : ''
      }
      return convertirRegle(r)
    })
    .filter(Boolean)
    .join('\n')
}

export function cssSombre(css) {
  return convertir(analyser(sansCommentaires(css)))
}

// Plugin Vite : ajoute les règles sombres à la fin de index.css et App.css
export default function modeSombre() {
  return {
    name: 'mode-sombre',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]src[\\/](index|App)\.css(\?|$)/.test(id)) return null
      return { code: `${code}\n\n/* ---------- Mode sombre (généré par scripts/modeSombre.js) ---------- */\n${cssSombre(code)}\n`, map: null }
    },
  }
}
