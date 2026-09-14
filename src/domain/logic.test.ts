import { describe, expect, it } from 'vitest'
import { BASE } from './data'
import {
  aprobadoHastaPeriodo,
  claseNecesidad,
  creditosAprobadosDelPlan,
  creditosAcumuladosHastaPeriodo,
  creditosDisponibles,
  creditosPendientesPorAprobar,
  creditosPorTipologia,
  creditosTotalesEstudiante,
  cumplePrerrequisitosEnPeriodo,
  estadoAsignatura,
  estaAprobada,
  faltasMaximas,
  fuentePrerrequisitos,
  papa,
  perdidoPorFaltas,
  pesosValidos,
  prerrequisitos,
  proyeccion,
  validarPlan,
} from './logic'
import type { Asignatura, Evaluacion, Historial, SemestrePlan } from './types'

function reg(
  e: 'aprobada' | 'reprobada' | 'curso' | 'cancelada',
  g: number | null,
  extra: Partial<Historial[string]> = {},
): Historial[string] {
  return { e, g, per: '2026-1S', ...extra }
}

function ev(w: number | null, g: number | null): Evaluacion {
  return { n: '', w, g, f: '', fuenteF: 'inferido' }
}

describe('regla 1 — PAPA pondera por créditos y las reprobadas arrastran', () => {
  const catalogo: Asignatura[] = [
    { c: 'A', n: 'A', cr: 4, k: 'FO', s: 1, p: [] },
    { c: 'B', n: 'B', cr: 3, k: 'FO', s: 1, p: [] },
  ]

  it('pondera por créditos', () => {
    const historial: Historial = { A: reg('aprobada', 5.0), B: reg('aprobada', 3.0) }
    expect(papa(catalogo, historial).papa).toBeCloseTo((4 * 5.0 + 3 * 3.0) / 7, 6)
  })

  it('una reprobada baja el promedio, no se ignora', () => {
    const historial: Historial = { A: reg('aprobada', 5.0), B: reg('reprobada', 2.0) }
    const r = papa(catalogo, historial)
    expect(r.creditos).toBe(7)
    expect(r.papa).toBeCloseTo((4 * 5.0 + 3 * 2.0) / 7, 6)
  })
})

describe('regla 2 — aprobadas por validación no tienen nota y no entran al PAPA', () => {
  const catalogo: Asignatura[] = [
    { c: 'ING', n: 'Inglés', cr: 3, k: 'NIV', s: 0, p: [] },
    { c: 'B', n: 'B', cr: 4, k: 'FO', s: 1, p: [] },
  ]

  it('excluye la validada del numerador y del denominador', () => {
    const historial: Historial = {
      ING: reg('aprobada', null, { val: true }),
      B: reg('aprobada', 4.0),
    }
    const r = papa(catalogo, historial)
    expect(r.creditos).toBe(4)
    expect(r.papa).toBe(4.0)
  })
})

describe('regla 3 — en curso no entra al PAPA real, sí al proyectado', () => {
  const catalogo: Asignatura[] = [
    { c: 'A', n: 'A', cr: 4, k: 'FO', s: 1, p: [] },
    { c: 'B', n: 'B', cr: 3, k: 'FO', s: 1, p: [] },
  ]
  const historial: Historial = { A: reg('aprobada', 4.0), B: reg('curso', null) }

  it('el PAPA real ignora lo que está en curso', () => {
    const r = papa(catalogo, historial)
    expect(r.creditos).toBe(4)
    expect(r.papa).toBe(4.0)
  })

  it('el PAPA proyectado usa el promedio de lo evaluado de lo que está en curso', () => {
    const r = papa(catalogo, historial, { B: 3.5 })
    expect(r.creditos).toBe(7)
    expect(r.papa).toBeCloseTo((4 * 4.0 + 3 * 3.5) / 7, 6)
  })
})

describe('regla 4 — nivelación cuenta en el PAPA pero no en los 180 del plan', () => {
  const catalogo: Asignatura[] = [
    { c: 'NIV1', n: 'Matemáticas básicas', cr: 4, k: 'NIV', s: 0, p: [] },
    { c: 'B', n: 'B', cr: 4, k: 'FO', s: 1, p: [] },
  ]
  const historial: Historial = { NIV1: reg('aprobada', 2.8), B: reg('aprobada', 4.0) }

  it('creditosAprobadosDelPlan (180) excluye nivelación', () => {
    expect(creditosAprobadosDelPlan(catalogo, historial)).toBe(4)
  })

  it('creditosTotalesEstudiante (196) incluye nivelación', () => {
    expect(creditosTotalesEstudiante(catalogo, historial)).toBe(8)
  })

  it('el PAPA sí incluye la nota de nivelación', () => {
    const r = papa(catalogo, historial)
    expect(r.creditos).toBe(8)
    expect(r.papa).toBeCloseTo((4 * 2.8 + 4 * 4.0) / 8, 6)
  })
})

describe('regla 5 — aprobado es nota ≥ 3.0', () => {
  it.each([
    [3.0, true],
    [5.0, true],
    [2.9, false],
    [0, false],
  ])('estaAprobada(%s) === %s', (nota, esperado) => {
    expect(estaAprobada(nota)).toBe(esperado)
  })
})

describe('regla 6 — proyección de una asignatura en curso', () => {
  it('con todo calificado da la nota final y no pide nada más', () => {
    const p = proyeccion([ev(50, 4.0), ev(50, 3.0)], 4.3)
    expect(p.notaFinal).toBeCloseTo(3.5, 6)
    expect(p.notaRequerida3).toBeNull()
    expect(p.notaRequeridaMeta).toBeNull()
  })

  it('con evaluaciones pendientes calcula la nota que falta para 3.0', () => {
    const p = proyeccion([ev(50, 4.0), ev(50, null)], 4.3)
    expect(p.pesoRestante).toBe(50)
    expect(p.notaRequerida3).toBeCloseTo((3 * 100 - 200) / 50, 6)
    expect(claseNecesidad(p.notaRequerida3)).toBe('pendiente')
  })

  it('si la nota requerida da > 5.0, ya no alcanza', () => {
    const p = proyeccion([ev(90, 0.5), ev(10, null)], 4.3)
    expect(p.notaRequerida3).toBeGreaterThan(5)
    expect(claseNecesidad(p.notaRequerida3)).toBe('no_alcanza')
  })

  it('si la nota requerida da ≤ 0, ya está asegurado', () => {
    const p = proyeccion([ev(90, 5.0), ev(10, null)], 4.3)
    expect(p.notaRequerida3).toBeLessThanOrEqual(0)
    expect(claseNecesidad(p.notaRequerida3)).toBe('asegurado')
  })
})

describe('regla 7 — los pesos deberían sumar 100 (advierte, no bloquea)', () => {
  it('detecta cuando no suman 100', () => {
    expect(pesosValidos([ev(50, null), ev(30, null)])).toBe(false)
  })

  it('reconoce cuando sí suman 100', () => {
    expect(pesosValidos([ev(60, null), ev(40, null)])).toBe(true)
  })

  it('trata un peso sin definir como 0, no como error', () => {
    expect(() => pesosValidos([ev(null, null), ev(100, null)])).not.toThrow()
    expect(pesosValidos([ev(null, null), ev(100, null)])).toBe(true)
  })
})

describe('regla 8 — estado de una asignatura', () => {
  const catalogo: Asignatura[] = [
    { c: 'A', n: 'A', cr: 3, k: 'FO', s: 1, p: [] },
    { c: 'B', n: 'B', cr: 3, k: 'FO', s: 2, p: ['A'] },
    { c: 'TALLER', n: 'Taller', cr: 3, k: 'DO', s: 8, p: [], minCr: 100 },
  ]

  it('si hay registro, ese es el estado', () => {
    const historial: Historial = { A: reg('curso', null) }
    expect(estadoAsignatura(catalogo[0], historial, catalogo, {})).toBe('curso')
  })

  it('disponible cuando todos los prerrequisitos están aprobados', () => {
    const historial: Historial = { A: reg('aprobada', 4.0) }
    expect(estadoAsignatura(catalogo[1], historial, catalogo, {})).toBe('disponible')
  })

  it('bloqueada cuando falta un prerrequisito', () => {
    const historial: Historial = {}
    expect(estadoAsignatura(catalogo[1], historial, catalogo, {})).toBe('bloqueada')
  })

  it('bloqueada por créditos mínimos aunque no tenga prerrequisitos de asignatura', () => {
    const historial: Historial = { A: reg('aprobada', 4.0) }
    expect(estadoAsignatura(catalogo[2], historial, catalogo, {})).toBe('bloqueada')
  })

  it('disponible una vez se alcanza el mínimo de créditos', () => {
    const catalogoGrande: Asignatura[] = [
      { c: 'A', n: 'A', cr: 100, k: 'FO', s: 1, p: [] },
      catalogo[2],
    ]
    const historial: Historial = { A: reg('aprobada', 4.0) }
    expect(estadoAsignatura(catalogo[2], historial, catalogoGrande, {})).toBe('disponible')
  })
})

describe('regla 9 — asistencia', () => {
  it('faltasMaximas = floor(sesiones × tope% / 100)', () => {
    expect(faltasMaximas(48, 15)).toBe(7)
    expect(faltasMaximas(32, 20)).toBe(6)
  })

  it('pasarse del tope pierde la asignatura (nota final 0.0)', () => {
    expect(perdidoPorFaltas(8, 7)).toBe(true)
  })

  it('estar justo en el tope no la pierde', () => {
    expect(perdidoPorFaltas(7, 7)).toBe(false)
  })
})

describe('regla 10 — cupo de créditos', () => {
  it('creditosDisponibles = cupo total − créditos pendientes', () => {
    expect(creditosDisponibles(205, 150)).toBe(55)
  })

  it('una reprobada o cancelada consume cupo aparte de lo que falta por aprobar', () => {
    const aprobadas = BASE.filter((x) => ['2016635', '1000004'].includes(x.c))
    const creditosAprobados = aprobadas.reduce((a, x) => a + x.cr, 0)
    const historial: Historial = {
      '2016635': reg('aprobada', 4.0),
      '1000004': reg('aprobada', 4.0),
      '1000024': reg('reprobada', 2.0), // Principios de química, 3 créditos
    }
    const pendientes = creditosPendientesPorAprobar(BASE, historial)
    expect(pendientes).toBe(180 - creditosAprobados + 3)
  })
})

describe('regla 11 — créditos exigidos por tipología', () => {
  const catalogo: Asignatura[] = [
    { c: 'FO1', n: 'FO1', cr: 4, k: 'FO', s: 1, p: [] },
    { c: 'DO1', n: 'DO1', cr: 3, k: 'DO', s: 1, p: [] },
    { c: 'DO2', n: 'DO2', cr: 3, k: 'DO', s: 2, p: [] },
  ]
  const historial: Historial = { FO1: reg('aprobada', 4.0), DO1: reg('curso', null) }
  const plan: SemestrePlan[] = [{ n: '2027-1S', c: ['DO2', 'LE'] }]

  it('cuenta aprobados, en curso y planeados por separado', () => {
    const r = creditosPorTipologia(catalogo, historial, plan)
    expect(r.FO.aprobados).toBe(4)
    expect(r.DO.enCurso).toBe(3)
    expect(r.DO.planeados).toBe(3)
    expect(r.LE.planeados).toBe(3) // 'LE' en el plan son 3 créditos de cupo sin asignatura definida
  })
})

describe('regla 12 — planeación asume aprobado lo de antes en el orden del plan', () => {
  const catalogo: Asignatura[] = [
    { c: 'A', n: 'A', cr: 4, k: 'FO', s: 1, p: [] },
    { c: 'B', n: 'B', cr: 4, k: 'FO', s: 2, p: ['A'] },
  ]

  it('B es válida en el periodo 1 si A está planeada en el periodo 0', () => {
    const plan: SemestrePlan[] = [{ n: 'P0', c: ['A'] }, { n: 'P1', c: ['B'] }]
    expect(cumplePrerrequisitosEnPeriodo('B', catalogo, {}, plan, 1, {})).toBe(true)
  })

  it('B NO es válida si va antes que A en el plan', () => {
    const plan: SemestrePlan[] = [{ n: 'P0', c: ['B'] }, { n: 'P1', c: ['A'] }]
    expect(cumplePrerrequisitosEnPeriodo('B', catalogo, {}, plan, 0, {})).toBe(false)
  })

  it('aprobadoHastaPeriodo incluye lo real (aprobado/en curso) más lo planeado antes', () => {
    const historial: Historial = { A: reg('curso', null) }
    const plan: SemestrePlan[] = [{ n: 'P0', c: [] }, { n: 'P1', c: ['B'] }]
    expect(aprobadoHastaPeriodo(plan, historial, 1).has('A')).toBe(true)
  })

  it('validarPlan marca el periodo que se pasa del tope de créditos', () => {
    const plan: SemestrePlan[] = [{ n: 'P0', c: ['A', 'B'] }]
    // B necesita A, que no está aprobada ni antes en el plan: además de excederse, B queda inválida
    const [resultado] = validarPlan(plan, catalogo, {}, {}, 6)
    expect(resultado.creditos).toBe(8)
    expect(resultado.excedeTope).toBe(true)
    expect(resultado.invalidos).toEqual(['B'])
  })

  it('creditosAcumuladosHastaPeriodo suma aprobados + en curso + lo planeado antes', () => {
    const historial: Historial = { A: reg('aprobada', 4.0) }
    const plan: SemestrePlan[] = [{ n: 'P0', c: ['B'] }, { n: 'P1', c: [] }]
    expect(creditosAcumuladosHastaPeriodo(catalogo, historial, plan, 1)).toBe(8)
  })
})

describe('prerrequisitos: catálogo siempre inferido, override del usuario lo vuelve confirmado', () => {
  const asignatura: Asignatura = { c: 'X', n: 'X', cr: 3, k: 'FO', s: 1, p: ['A'] }

  it('sin override, usa el prerrequisito del catálogo', () => {
    expect(prerrequisitos(asignatura, {})).toEqual(['A'])
    expect(fuentePrerrequisitos('X', {})).toBe('inferido')
  })

  it('con override del usuario, lo reemplaza y queda confirmado', () => {
    const overrides = { X: ['Z'] }
    expect(prerrequisitos(asignatura, overrides)).toEqual(['Z'])
    expect(fuentePrerrequisitos('X', overrides)).toBe('confirmado')
  })
})
