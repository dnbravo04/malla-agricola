import { describe, expect, it } from 'vitest'
import { importarRespaldoPrototipo } from './importador'

const respaldoDeEjemplo = {
  est: {
    '1000009': { e: 'aprobada', g: 4.3, per: '2026-1S' },
    '1000044': { e: 'aprobada', g: null, per: '2026-1S', val: true },
    '1000004': { e: 'curso', g: null, per: '2026-2S' },
  },
  evals: {
    '1000004': [{ n: 'Parcial 1', w: 50, g: null, f: '2026-10-08' }],
  },
  horario: [{ c: '1000004', d: 'Jue', i: '16:00', f: '18:00', a: '401-205 Julio Garavito' }],
  asist: { '1000004': { tot: 32, lim: 20, f: 0 } },
  plan: [{ n: '2027-1S', c: ['1000003'] }],
  maxCr: 18,
  notaSup: 4.0,
  sim: { c: '1000003', g: 2.5 },
  custom: [{ c: 'X1', n: 'Electiva X', cr: 3, k: 'LE', s: 3, p: [] }],
  pre: { '1000003': ['1000004'] },
  cupo: 205,
  adic: 48,
  disp: 37,
  metaPapa: 4.3,
}

describe('importarRespaldoPrototipo', () => {
  it('traduce un respaldo válido a los 5 documentos', () => {
    const r = importarRespaldoPrototipo(respaldoDeEjemplo)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.datos.historial).toEqual(respaldoDeEjemplo.est)
    expect(r.datos.config).toEqual({ metaPapa: 4.3, maxCr: 18, notaSup: 4.0, cupo: 205, adic: 48, disp: 37 })
    expect(r.datos.plan.plan).toEqual([{ n: '2027-1S', c: ['1000003'] }])
    expect(r.datos.plan.sim).toEqual({ c: '1000003', g: 2.5 })
    expect(r.datos.catalogo.custom).toEqual(respaldoDeEjemplo.custom)
    expect(r.datos.catalogo.pre).toEqual({ '1000003': ['1000004'] })
  })

  it('las evaluaciones importadas quedan con fuenteF inferido', () => {
    const r = importarRespaldoPrototipo(respaldoDeEjemplo)
    if (!r.ok) throw new Error('debía ser válido')
    expect(r.datos.semestre.evals['1000004'][0]).toEqual({
      n: 'Parcial 1',
      w: 50,
      g: null,
      f: '2026-10-08',
      fuenteF: 'inferido',
    })
  })

  it('un contador viejo de faltas (f) se importa como faltas: [] — no se inventan fechas', () => {
    const r = importarRespaldoPrototipo(respaldoDeEjemplo)
    if (!r.ok) throw new Error('debía ser válido')
    expect(r.datos.semestre.asist['1000004']).toEqual({ tot: 32, lim: 20, faltas: [], nota: undefined })
  })

  it('un respaldo de esta misma app, con faltas con fecha, se conserva tal cual', () => {
    const r = importarRespaldoPrototipo({
      ...respaldoDeEjemplo,
      asist: { '1000004': { tot: 32, lim: 20, faltas: [{ fecha: '2026-09-10', nota: 'llegó tarde' }] } },
    })
    if (!r.ok) throw new Error('debía ser válido')
    expect(r.datos.semestre.asist['1000004'].faltas).toEqual([{ fecha: '2026-09-10', nota: 'llegó tarde' }])
  })

  it('los bloques de horario importados quedan con fuenteD inferido, aunque ya tuvieran día', () => {
    const r = importarRespaldoPrototipo(respaldoDeEjemplo)
    if (!r.ok) throw new Error('debía ser válido')
    expect(r.datos.semestre.horario[0]).toEqual({
      c: '1000004',
      d: 'Jue',
      fuenteD: 'inferido',
      i: '16:00',
      f: '18:00',
      a: '401-205 Julio Garavito',
    })
  })

  it('rechaza algo que no es un objeto', () => {
    const r = importarRespaldoPrototipo('esto no es json de la app')
    expect(r.ok).toBe(false)
  })

  it('rechaza un objeto sin historial (est) reconocible', () => {
    const r = importarRespaldoPrototipo({ maxCr: 18 })
    expect(r.ok).toBe(false)
  })

  it('con campos opcionales ausentes, usa valores por defecto razonables en vez de fallar', () => {
    const r = importarRespaldoPrototipo({ est: {} })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.datos.config.maxCr).toBe(18)
    expect(r.datos.plan.plan).toEqual([])
    expect(r.datos.catalogo.custom).toEqual([])
  })
})

describe('respaldo de esta misma app', () => {
  const propio = {
    config: { metaPapa: 4.0, maxCr: 16, notaSup: 3.8, cupo: 205, adic: 0, disp: 0 },
    historial: {
      '1000004': { e: 'curso', g: null, per: '2027-1S', previos: [{ e: 'reprobada', g: 2.3, per: '2026-2S' }] },
    },
    semestre: {
      evals: { '1000004': [{ n: 'Parcial 1', w: 50, g: 3.0, f: '2027-03-01', fuenteF: 'confirmado' }] },
      asist: {},
      horario: [{ c: '1000004', d: 'Lun', fuenteD: 'confirmado', i: '07:00', f: '09:00' }],
      archivo: { '2026-2S': { '1000004': { evals: [], horario: [] } } },
    },
    plan: { plan: [{ n: '2027-2S', c: ['1000005'] }], sim: { c: '', g: 2.5 }, snapshotsPapa: [] },
    catalogo: { custom: [], pre: {} },
  }

  it('se puede volver a cargar sin perder intentos, fuentes confirmadas ni archivo', () => {
    const r = importarRespaldoPrototipo(propio)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.datos.config.maxCr).toBe(16)
    expect(r.datos.historial['1000004'].previos).toHaveLength(1)
    expect(r.datos.semestre.evals['1000004'][0].fuenteF).toBe('confirmado')
    expect(r.datos.semestre.horario[0].fuenteD).toBe('confirmado')
    expect(r.datos.semestre.archivo?.['2026-2S']).toBeDefined()
    expect(r.datos.plan.plan).toEqual([{ n: '2027-2S', c: ['1000005'] }])
  })

  it('las fuentes del prototipo siguen quedando inferidas', () => {
    const r = importarRespaldoPrototipo({ est: {}, evals: { A: [{ n: 'x', w: 10, g: null, f: '', fuenteF: 'confirmado' }] } })
    expect(r.ok && r.datos.semestre.evals.A[0].fuenteF).toBe('inferido')
  })
})
