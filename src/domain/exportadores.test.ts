import { describe, expect, it } from 'vitest'
import { historialACsv, historialAMarkdown } from './exportadores'
import type { Asignatura, Historial } from './types'

const catalogo: Asignatura[] = [
  { c: 'A', n: 'Biología general', cr: 3, k: 'FO', s: 1, p: [] },
  { c: 'B', n: 'Cálculo, integral y otras cosas', cr: 4, k: 'FO', s: 2, p: [] },
  { c: 'C', n: 'Inglés I', cr: 3, k: 'NIV', s: 0, p: [] },
]
const historial: Historial = {
  A: { e: 'aprobada', g: 4.3, per: '2026-1S' },
  B: { e: 'reprobada', g: 2.8, per: '2026-2S' },
  C: { e: 'aprobada', g: null, per: '2026-1S', val: true },
}

describe('historialACsv', () => {
  it('incluye encabezado y una fila por asignatura con historial, ordenadas por periodo', () => {
    const csv = historialACsv(catalogo, historial)
    const lineas = csv.split('\n')
    expect(lineas[0]).toBe('Asignatura,Código,Créditos,Componente,Periodo,Estado,Nota')
    expect(lineas).toHaveLength(4)
    expect(lineas[1]).toContain('2026-1S')
  })

  it('escapa comas y comillas dentro de un campo', () => {
    const csv = historialACsv(catalogo, historial)
    expect(csv).toContain('"Cálculo, integral y otras cosas"')
  })

  it('una validación por suficiencia muestra "suf." en vez de una nota', () => {
    const csv = historialACsv(catalogo, historial)
    expect(csv).toContain('Inglés I,C,3,Nivelación,2026-1S,Aprobada,suf.')
  })

  it('ignora asignaturas sin historial', () => {
    const catalogoConExtra: Asignatura[] = [...catalogo, { c: 'D', n: 'Sin cursar', cr: 3, k: 'FO', s: 3, p: [] }]
    expect(historialACsv(catalogoConExtra, historial).split('\n')).toHaveLength(4)
  })
})

describe('intentos', () => {
  it('una reprobada que luego se aprobó sale en dos filas', () => {
    const h: Historial = {
      B: { e: 'aprobada', g: 3.6, per: '2027-1S', previos: [{ e: 'reprobada', g: 2.3, per: '2026-2S' }] },
    }
    const lineas = historialACsv(catalogo, h).split('\n')
    expect(lineas).toHaveLength(3)
    expect(lineas[1]).toContain('2026-2S,Reprobada,2.3')
    expect(lineas[2]).toContain('2027-1S,Aprobada,3.6')
  })
})

describe('historialAMarkdown', () => {
  it('arma una tabla Markdown válida (encabezado + separador + filas)', () => {
    const md = historialAMarkdown(catalogo, historial)
    const lineas = md.split('\n')
    expect(lineas[0]).toBe('| Asignatura | Código | Créditos | Componente | Periodo | Estado | Nota |')
    expect(lineas[1]).toBe('| --- | --- | --- | --- | --- | --- | --- |')
    expect(lineas).toHaveLength(5)
  })
})
