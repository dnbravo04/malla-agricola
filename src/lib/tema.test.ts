import { describe, expect, it } from 'vitest'
import { PRESETS, construirTonos, contraste, esHex, hexDeOklch, oklchDeHex, semillasDeAcento } from './tema'

describe('motor de temas', () => {
  it('hex → OKLCH → hex es casi idéntico', () => {
    for (const hex of ['#0d9488', '#c2410c', '#4f46e5', '#84cc16']) {
      const { L, C, h } = oklchDeHex(hex)
      expect(contraste(hex, hexDeOklch(L, C, h))).toBeGreaterThanOrEqual(1)
      expect(contraste(hex, hexDeOklch(L, C, h))).toBeLessThan(1.03)
    }
  })

  it('esHex acepta solo #rrggbb', () => {
    expect(esHex('#0d9488')).toBe(true)
    expect(esHex('0d9488')).toBe(false)
    expect(esHex('#fff')).toBe(false)
  })

  const semillas = [
    ...Object.entries(PRESETS).map(([id, p]) => [id, p.semillas] as const),
    ['propio-rojo', semillasDeAcento('#dc2626')] as const,
    ['propio-amarillo', semillasDeAcento('#eab308')] as const,
    ['propio-gris', semillasDeAcento('#808080')] as const,
  ]
  for (const [id, s] of semillas) {
    for (const oscuro of [false, true]) {
      it(`${id} ${oscuro ? 'oscuro' : 'claro'}: todo texto cumple AA y lo gráfico 3:1`, () => {
        const t = construirTonos(s, oscuro)
        const fondos = [t.fondo, t.fondo2, t.superficie]
        for (const f of fondos) {
          expect(contraste(t.texto, f)).toBeGreaterThanOrEqual(7)
          expect(contraste(t.texto2, f)).toBeGreaterThanOrEqual(4.5)
        }
        expect(contraste(t.sobrePrimario, t.primario)).toBeGreaterThanOrEqual(4.5)
        for (const k of ['primario', 'exito', 'aviso', 'peligro', 'info', 'plan', 'neutro'] as const) {
          // lo "sólido" (barras, iconos): 3:1 contra el fondo y la superficie (WCAG 1.4.11). El primario va con texto encima: ya probado arriba.
          if (k !== 'primario') {
            expect(contraste(t[k], t.fondo)).toBeGreaterThanOrEqual(3)
            expect(contraste(t[k], t.superficie)).toBeGreaterThanOrEqual(3)
          }
        }
        for (const k of ['primario', 'exito', 'aviso', 'peligro', 'info', 'plan', 'neutro'] as const) {
          const txt = t[`${k}Txt` as keyof typeof t]
          const suave = t[`${k}Suave` as keyof typeof t]
          expect(contraste(txt, suave)).toBeGreaterThanOrEqual(4.5)
          expect(contraste(txt, t.superficie)).toBeGreaterThanOrEqual(4.5)
        }
      })
    }
  }
})
