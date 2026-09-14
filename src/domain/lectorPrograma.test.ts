import { describe, expect, it } from 'vitest'
import { extraerEvaluaciones } from './lectorPrograma'

const HOY = new Date('2026-09-14T12:00:00')

describe('extraerEvaluaciones', () => {
  it('extrae nombre, peso y fecha en formato "dd de mes"', () => {
    const r = extraerEvaluaciones('Primer parcial 25% 08 de octubre', HOY)
    expect(r).toEqual([{ nombre: 'Primer parcial', peso: 25, fecha: '2026-10-08' }])
  })

  it('extrae fecha con año explícito en formato "dd de mes de yyyy"', () => {
    const r = extraerEvaluaciones('Segundo parcial: 25% - 5 de noviembre de 2026', HOY)
    expect(r[0].fecha).toBe('2026-11-05')
  })

  it('extrae fecha en formato dd/mm/yyyy', () => {
    const r = extraerEvaluaciones('Trabajo final - 30% - Fecha: 15/12/2026', HOY)
    expect(r[0]).toEqual({ nombre: 'Trabajo final', peso: 30, fecha: '2026-12-15' })
  })

  it('sin año explícito, asume el año que se le pase como "hoy"', () => {
    const r = extraerEvaluaciones('Quiz 1: 10% - 3 de marzo', HOY)
    expect(r[0].fecha).toBe('2026-03-03')
  })

  it('sin fecha en el segmento, fecha queda null (no se inventa)', () => {
    const r = extraerEvaluaciones('Quiz 1: 10%', HOY)
    expect(r[0]).toEqual({ nombre: 'Quiz 1', peso: 10, fecha: null })
  })

  it('sin nombre reconocible, usa una palabra clave cercana como respaldo', () => {
    const r = extraerEvaluaciones('20% para el examen sorpresa', HOY)
    expect(r[0].nombre).toBe('Examen')
  })

  it('sin nombre ni palabra clave, usa "Evaluación" como último respaldo', () => {
    const r = extraerEvaluaciones('20%', HOY)
    expect(r[0].nombre).toBe('Evaluación')
  })

  it('ignora líneas sin porcentaje', () => {
    const r = extraerEvaluaciones('La nota se compone de varias partes.\nSe evalúa la asistencia.', HOY)
    expect(r).toEqual([])
  })

  it('procesa varias líneas de un programa real', () => {
    const texto = [
      'Parcial 1: 25% - 8 de octubre',
      'Parcial 2: 25% - 5 de noviembre',
      'Quices: 20%',
      'Examen final: 30% - 11/12/2026',
    ].join('\n')
    const r = extraerEvaluaciones(texto, HOY)
    expect(r).toHaveLength(4)
    expect(r.reduce((a, e) => a + (e.peso ?? 0), 0)).toBe(100)
  })

  it('descarta un porcentaje fuera de rango (0 o > 100)', () => {
    expect(extraerEvaluaciones('0% de nada', HOY)).toEqual([])
    expect(extraerEvaluaciones('150% imposible', HOY)).toEqual([])
  })
})
