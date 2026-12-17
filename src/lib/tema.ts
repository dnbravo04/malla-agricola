/**
 * Motor de temas: construye la paleta completa (claro u oscuro) a partir de unas pocas semillas
 * (matiz y saturación) en OKLCH, y ajusta cada color hasta que cumpla el contraste que le toca
 * (WCAG AA: 4.5:1 en texto, 3:1 en elementos gráficos). Así cualquier color propio sale accesible.
 * Funciones puras, sin DOM: se prueban en logic-style (tema.test.ts). Android tiene el mismo
 * algoritmo en Kotlin (domain/Tema.kt); si cambia uno, se cambia el otro.
 */

export type PresetId = 'terracota' | 'teal' | 'indigo' | 'grafito' | 'propio'

export interface Semillas {
  /** Matiz y saturación (OKLCH) del color principal. */
  h: number
  c: number
  /** Matiz y saturación de los fondos: casi grises, con un tinte. */
  nh: number
  nc: number
}

export const PRESETS: Record<Exclude<PresetId, 'propio'>, { nombre: string; semillas: Semillas }> = {
  terracota: { nombre: 'Terracota y salvia', semillas: { h: 40, c: 0.135, nh: 85, nc: 0.012 } },
  teal: { nombre: 'Teal y ámbar', semillas: { h: 195, c: 0.1, nh: 200, nc: 0.01 } },
  indigo: { nombre: 'Índigo y coral', semillas: { h: 275, c: 0.16, nh: 275, nc: 0.01 } },
  grafito: { nombre: 'Grafito y lima', semillas: { h: 128, c: 0.17, nh: 255, nc: 0.004 } },
}

/** Matiz fijo de cada estado: el significado no cambia con el tema (verde = aprobada, rojo = reprobada…). */
const MATICES = { exito: 150, aviso: 75, peligro: 25, info: 240, plan: 305, neutro: 110 } as const
export type Estado = keyof typeof MATICES

export interface Tonos {
  fondo: string
  fondo2: string
  superficie: string
  borde: string
  texto: string
  texto2: string
  primario: string
  sobrePrimario: string
  primarioSuave: string
  primarioTxt: string
  exito: string
  exitoSuave: string
  exitoTxt: string
  aviso: string
  avisoSuave: string
  avisoTxt: string
  peligro: string
  peligroSuave: string
  peligroTxt: string
  info: string
  infoSuave: string
  infoTxt: string
  plan: string
  planSuave: string
  planTxt: string
  neutro: string
  neutroSuave: string
  neutroTxt: string
}

// ---------- color ----------

type RGB = [number, number, number]

const aLineal = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const aGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

function oklchALineal(L: number, C: number, h: number): RGB {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const dentro = (rgb: RGB) => rgb.every((v) => v >= -0.0005 && v <= 1.0005)

/** Color en OKLCH → hex. Si se sale del gamut sRGB, baja la saturación (no el matiz) hasta que quepa. */
export function hexDeOklch(L: number, C: number, h: number): string {
  let c = C
  let rgb = oklchALineal(L, c, h)
  for (let i = 0; i < 40 && !dentro(rgb); i++) {
    c *= 0.93
    rgb = oklchALineal(L, c, h)
  }
  return '#' + rgb.map((v) => Math.round(Math.min(1, Math.max(0, aGamma(Math.min(1, Math.max(0, v))))) * 255).toString(16).padStart(2, '0')).join('')
}

function linealDeHex(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16)
  return [aLineal(((n >> 16) & 255) / 255), aLineal(((n >> 8) & 255) / 255), aLineal((n & 255) / 255)]
}

/** Hex → OKLCH, para sacar las semillas de un color propio. */
export function oklchDeHex(hex: string): { L: number; C: number; h: number } {
  const [r, g, b] = linealDeHex(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { L, C: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 }
}

export function esHex(texto: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(texto)
}

function luminancia(hex: string): number {
  const [r, g, b] = linealDeHex(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Relación de contraste WCAG entre dos colores hex. */
export function contraste(a: string, b: string): number {
  const x = luminancia(a)
  const y = luminancia(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** Recorre la claridad desde `desde` hacia `hasta` hasta que `cumple(hex)`; si nunca cumple, devuelve el extremo. */
function buscar(h: number, c: number, desde: number, hasta: number, cumple: (hex: string) => boolean): string {
  const paso = desde < hasta ? 0.01 : -0.01
  let hex = hexDeOklch(desde, c, h)
  for (let L = desde; paso > 0 ? L <= hasta : L >= hasta; L += paso) {
    hex = hexDeOklch(L, c, h)
    if (cumple(hex)) return hex
  }
  return hex
}

// ---------- paleta ----------

export function semillasDeAcento(hex: string): Semillas {
  const { C, h } = oklchDeHex(hex)
  return { h, c: Math.min(0.2, Math.max(0.04, C)), nh: h, nc: 0.008 }
}

export function construirTonos(s: Semillas, oscuro: boolean): Tonos {
  // Superficies: en claro la tarjeta es más clara que el fondo; en oscuro, más clara también (elevación).
  const fondo = hexDeOklch(oscuro ? 0.17 : 0.972, s.nc, s.nh)
  const fondo2 = hexDeOklch(oscuro ? 0.21 : 0.945, s.nc, s.nh)
  const superficie = hexDeOklch(oscuro ? 0.235 : 0.995, s.nc * 0.6, s.nh)
  const borde = hexDeOklch(oscuro ? 0.33 : 0.89, s.nc * 1.2, s.nh)
  const texto = buscar(s.nh, s.nc, oscuro ? 0.96 : 0.22, oscuro ? 0.9 : 0.1, (x) => contraste(x, fondo) >= 7 && contraste(x, superficie) >= 7)
  const sobreTodo = (x: string) => contraste(x, fondo) >= 4.5 && contraste(x, fondo2) >= 4.5 && contraste(x, superficie) >= 4.5
  const texto2 = buscar(s.nh, s.nc * 1.5, oscuro ? 0.78 : 0.46, oscuro ? 0.95 : 0.3, sobreTodo)

  // Principal: el texto que va encima es el que mejor contraste dé (blanco o casi negro).
  const claroEncima = '#ffffff'
  const oscuroEncima = hexDeOklch(0.18, s.nc, s.nh)
  let primario = hexDeOklch(oscuro ? 0.76 : 0.55, s.c, s.h)
  let sobrePrimario = contraste(primario, claroEncima) >= contraste(primario, oscuroEncima) ? claroEncima : oscuroEncima
  if (contraste(primario, sobrePrimario) < 4.5) {
    primario = buscar(s.h, s.c, oscuro ? 0.76 : 0.55, oscuro ? 0.9 : 0.3, (x) => contraste(x, oscuro ? oscuroEncima : claroEncima) >= 4.5)
    sobrePrimario = oscuro ? oscuroEncima : claroEncima
  }

  const suave = (h: number, c: number) => hexDeOklch(oscuro ? 0.3 : 0.94, c * (oscuro ? 0.4 : 0.28), h)
  const txt = (h: number, c: number, bgSuave: string) =>
    buscar(h, c, oscuro ? 0.86 : 0.42, oscuro ? 0.97 : 0.2, (x) => contraste(x, bgSuave) >= 4.5 && sobreTodo(x))
  // Color "sólido" (barras, iconos, bordes): al menos 3:1 contra el fondo (WCAG 1.4.11).
  const solido = (h: number, c: number) => buscar(h, c, oscuro ? 0.74 : 0.6, oscuro ? 0.9 : 0.4, (x) => contraste(x, fondo) >= 3 && contraste(x, superficie) >= 3)

  const estado = (nombre: Estado) => {
    const h = MATICES[nombre]
    const c = nombre === 'neutro' ? 0.015 : 0.13
    const bg = suave(h, c)
    return { base: solido(h, c), suave: bg, txt: txt(h, c, bg) }
  }
  const e = { exito: estado('exito'), aviso: estado('aviso'), peligro: estado('peligro'), info: estado('info'), plan: estado('plan'), neutro: estado('neutro') }
  const pSuave = suave(s.h, s.c)

  return {
    fondo, fondo2, superficie, borde, texto, texto2, primario, sobrePrimario,
    primarioSuave: pSuave,
    primarioTxt: txt(s.h, s.c, pSuave),
    exito: e.exito.base, exitoSuave: e.exito.suave, exitoTxt: e.exito.txt,
    aviso: e.aviso.base, avisoSuave: e.aviso.suave, avisoTxt: e.aviso.txt,
    peligro: e.peligro.base, peligroSuave: e.peligro.suave, peligroTxt: e.peligro.txt,
    info: e.info.base, infoSuave: e.info.suave, infoTxt: e.info.txt,
    plan: e.plan.base, planSuave: e.plan.suave, planTxt: e.plan.txt,
    neutro: e.neutro.base, neutroSuave: e.neutro.suave, neutroTxt: e.neutro.txt,
  }
}
