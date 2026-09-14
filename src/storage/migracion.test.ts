import { describe, expect, it } from 'vitest'
import { CATALOGO_INICIAL, CONFIG_INICIAL, HISTORIAL_INICIAL, PLAN_INICIAL, SEMESTRE_INICIAL } from '../domain/documentos'
import { hayDatosLocalesParaMigrar, type DatosLocales } from './migracion'

const vacio: DatosLocales = {
  config: CONFIG_INICIAL,
  historial: HISTORIAL_INICIAL,
  semestre: SEMESTRE_INICIAL,
  plan: PLAN_INICIAL,
  catalogo: CATALOGO_INICIAL,
}

describe('hayDatosLocalesParaMigrar', () => {
  it('no ofrece migrar un invitado que nunca tocó nada', () => {
    expect(hayDatosLocalesParaMigrar(vacio)).toBe(false)
  })

  it('sí ofrece migrar si hay historial', () => {
    expect(
      hayDatosLocalesParaMigrar({ ...vacio, historial: { '1000004': { e: 'aprobada', g: 4.0, per: '2026-1S' } } }),
    ).toBe(true)
  })

  it('sí ofrece migrar si solo hay un plan armado (sin historial todavía)', () => {
    expect(hayDatosLocalesParaMigrar({ ...vacio, plan: { plan: [{ n: '2027-1S', c: ['1000004'] }], sim: { c: '', g: 2.5 } } })).toBe(
      true,
    )
  })
})
