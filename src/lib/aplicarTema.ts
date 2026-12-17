import { PRESETS, construirTonos, esHex, semillasDeAcento, type PresetId, type Semillas, type Tonos } from './tema'

export type Modo = 'sistema' | 'claro' | 'oscuro'
export interface PrefTema {
  preset: PresetId
  /** Color propio (#rrggbb) cuando preset === 'propio'. */
  acento: string
  modo: Modo
}

export const PREF_INICIAL: PrefTema = { preset: 'terracota', acento: '#c2410c', modo: 'sistema' }
const CLAVE = 'malla.tema'

/** Preferencia de apariencia: es del dispositivo (localStorage, síncrono para no parpadear al abrir), no se sincroniza. */
export function leerPref(): PrefTema {
  try {
    const crudo = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Partial<PrefTema> | null
    if (!crudo) return PREF_INICIAL
    const preset = crudo.preset === 'propio' || (crudo.preset && crudo.preset in PRESETS) ? crudo.preset : PREF_INICIAL.preset
    const modo = crudo.modo === 'claro' || crudo.modo === 'oscuro' ? crudo.modo : 'sistema'
    return { preset, modo, acento: crudo.acento && esHex(crudo.acento) ? crudo.acento : PREF_INICIAL.acento }
  } catch {
    return PREF_INICIAL
  }
}

export function semillasDe(p: PrefTema): Semillas {
  return p.preset === 'propio' ? semillasDeAcento(p.acento) : PRESETS[p.preset].semillas
}

const VARS: Record<string, keyof Tonos> = {
  '--t-fondo': 'fondo', '--t-fondo2': 'fondo2', '--t-superficie': 'superficie', '--t-borde': 'borde',
  '--t-texto': 'texto', '--t-texto2': 'texto2', '--t-primario': 'primario', '--t-sobre-primario': 'sobrePrimario',
  '--t-primario-suave': 'primarioSuave', '--t-primario-txt': 'primarioTxt',
  '--t-exito': 'exito', '--t-exito-suave': 'exitoSuave', '--t-exito-txt': 'exitoTxt',
  '--t-aviso': 'aviso', '--t-aviso-suave': 'avisoSuave', '--t-aviso-txt': 'avisoTxt',
  '--t-peligro': 'peligro', '--t-peligro-suave': 'peligroSuave', '--t-peligro-txt': 'peligroTxt',
  '--t-info': 'info', '--t-info-suave': 'infoSuave', '--t-info-txt': 'infoTxt',
  '--t-plan': 'plan', '--t-plan-suave': 'planSuave', '--t-plan-txt': 'planTxt',
  '--t-neutro': 'neutro', '--t-neutro-suave': 'neutroSuave', '--t-neutro-txt': 'neutroTxt',
}

export function esOscuro(modo: Modo): boolean {
  return modo === 'oscuro' || (modo === 'sistema' && window.matchMedia('(prefers-color-scheme: dark)').matches)
}

/** Escribe las variables CSS en <html> y ajusta theme-color de la barra del navegador. */
export function aplicarTema(p: PrefTema): void {
  const oscuro = esOscuro(p.modo)
  const t = construirTonos(semillasDe(p), oscuro)
  const raiz = document.documentElement
  for (const [v, k] of Object.entries(VARS)) raiz.style.setProperty(v, t[k])
  raiz.dataset.modo = p.modo === 'sistema' ? '' : p.modo
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.removeAttribute('media')
    m.setAttribute('content', t.fondo)
  })
}

export function guardarPref(p: PrefTema): void {
  localStorage.setItem(CLAVE, JSON.stringify(p))
  aplicarTema(p)
}

/** Llamar una vez al arrancar: aplica la preferencia y la mantiene al día si el sistema cambia de claro a oscuro. */
export function iniciarTema(): void {
  aplicarTema(leerPref())
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const p = leerPref()
    if (p.modo === 'sistema') aplicarTema(p)
  })
}
