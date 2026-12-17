import { describe, expect, it } from 'vitest'
import { BASE, EXIGIDOS } from './data'
import {
  alertaPapa,
  ancestros,
  aprobadoHastaPeriodo,
  autoPlan,
  avanzarPeriodo,
  candidatasParaPeriodo,
  cerrarSemestre,
  claseNecesidad,
  creditosAprobadosDelPlan,
  creditosAcumuladosHastaPeriodo,
  creditosAsumidosHastaPeriodo,
  creditosDisciplinaresAprobados,
  creditosPorTipologia,
  creditosTotalesEstudiante,
  cumplePrerrequisitosEnPeriodo,
  cumpleRequisitos,
  descendientes,
  diasHasta,
  estadoAsignatura,
  escenarioReprobarEnCurso,
  estaAprobada,
  minimoExacto,
  notaPropuesta,
  notasProyectadas,
  redondearNota,
  faltasMaximas,
  filasHistorial,
  fuentePrerrequisitos,
  papa,
  papaFinal,
  periodoMasReciente,
  promedioAcademico,
  registrarIntento,
  resumenCupo,
  perdidoPorFaltas,
  pesosValidos,
  prerrequisitos,
  profundidad,
  proximaEvaluacion,
  proyeccion,
  puntosGraficaPapa,
  sePuedePlanear,
  siguienteNombrePeriodo,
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

describe('regla 1 — intentos: el PAPA usa todos (art. 42), el promedio académico el último (art. 41)', () => {
  const catalogo: Asignatura[] = [
    { c: 'CAL', n: 'Cálculo diferencial', cr: 4, k: 'FO', s: 1, p: [] },
    { c: 'BIO', n: 'Biología', cr: 3, k: 'FO', s: 1, p: [] },
  ]
  const reprobada = reg('reprobada', 2.3, { per: '2026-2S' })

  it('registrarIntento pasa el intento cerrado de otro periodo a previos', () => {
    const r = registrarIntento(reprobada, { e: 'aprobada', g: 4.0, per: '2027-1S' })
    expect(r).toEqual({ e: 'aprobada', g: 4.0, per: '2027-1S', previos: [{ e: 'reprobada', g: 2.3, per: '2026-2S' }] })
  })

  it('en el mismo periodo corrige en su lugar (no duplica)', () => {
    const r = registrarIntento(reprobada, { e: 'reprobada', g: 2.5, per: '2026-2S' })
    expect(r).toEqual({ e: 'reprobada', g: 2.5, per: '2026-2S' })
  })

  it('un intento en curso no se archiva: lo reemplaza la definitiva', () => {
    const enCurso = registrarIntento(reprobada, { e: 'curso', g: null, per: '2027-1S' })
    expect(enCurso?.previos).toHaveLength(1)
    const cerrada = registrarIntento(enCurso, { e: 'aprobada', g: 3.5, per: '2027-1S' })
    expect(cerrada?.previos).toHaveLength(1)
    expect(cerrada?.e).toBe('aprobada')
  })

  it('"sin cursar" borra el intento actual y recupera el anterior', () => {
    const enCurso = registrarIntento(reprobada, { e: 'curso', g: null, per: '2027-1S' })
    expect(registrarIntento(enCurso, null)).toEqual(reprobada)
    expect(registrarIntento(reprobada, null)).toBeUndefined()
  })

  it('el PAPA cuenta la reprobada vieja y la aprobada nueva', () => {
    const historial: Historial = { CAL: registrarIntento(reprobada, { e: 'aprobada', g: 4.0, per: '2027-1S' })! }
    const r = papa(catalogo, historial)
    expect(r.creditos).toBe(8)
    expect(r.papa).toBeCloseTo((2.3 + 4.0) / 2, 6)
  })

  it('el promedio académico usa solo la última definitiva', () => {
    const historial: Historial = {
      CAL: registrarIntento(reprobada, { e: 'aprobada', g: 4.0, per: '2027-1S' })!,
      BIO: reg('aprobada', 3.0),
    }
    expect(promedioAcademico(catalogo, historial).papa).toBeCloseTo((4 * 4.0 + 3 * 3.0) / 7, 6)
  })

  it('con la repetición en curso, el promedio académico conserva la última definitiva', () => {
    const historial: Historial = { CAL: registrarIntento(reprobada, { e: 'curso', g: null, per: '2027-1S' })! }
    expect(promedioAcademico(catalogo, historial).papa).toBeCloseTo(2.3, 6)
  })

  it('filasHistorial da una fila por intento, en orden de periodo', () => {
    const historial: Historial = {
      CAL: registrarIntento(reprobada, { e: 'aprobada', g: 4.0, per: '2027-1S' })!,
      BIO: reg('aprobada', 3.0),
    }
    const filas = filasHistorial(catalogo, historial)
    expect(filas.map((f) => [f.asignatura.c, f.intento.per, f.actual])).toEqual([
      ['BIO', '2026-1S', true],
      ['CAL', '2026-2S', false],
      ['CAL', '2027-1S', true],
    ])
  })

})

describe('aviso de PAPA bajo (art. 44)', () => {
  it.each([
    [3.5, 3.6, null],
    [3.4, 3.2, null], // el proyectado solo avisa si baja de 3.0
    [3.4, 2.9, 'advertencia'],
    [3.1, null, 'advertencia'],
    [3.1, 2.9, 'advertencia'],
    [2.95, 3.8, 'grave'], // el real manda aunque el proyectado sea bueno
    [2.55, null, 'grave'],
    [null, 2.5, 'advertencia'],
    [null, null, null],
  ])('alertaPapa(%s, %s) === %s', (real, proy, esperado) => {
    expect(alertaPapa(real, proy)).toBe(esperado)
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
  it('una validación por examen con nota sí entra al PAPA (art. 29)', () => {
    const historial: Historial = {
      ING: reg('aprobada', 4.5, { val: true }),
      B: reg('aprobada', 4.0),
    }
    expect(papa(catalogo, historial).creditos).toBe(7)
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
    // la definitiva redondeada llega a 3.0 desde 2.95 exacto (art. 30)
    expect(p.notaRequerida3).toBeCloseTo((2.95 * 100 - 200) / 50, 6)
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

describe('regla 5/6 — redondeo de la definitiva (art. 30)', () => {
  it.each([
    [4.25, 4.3],
    [2.28, 2.3],
    [2.94, 2.9],
    [2.95, 3.0],
    [4.349, 4.3],
    [3.0, 3.0],
  ])('redondearNota(%s) === %s', (n, esperado) => {
    expect(redondearNota(n)).toBe(esperado)
  })

  it('2.95 exacto ya aprueba; 2.94 no', () => {
    expect(estaAprobada(2.95)).toBe(true)
    expect(estaAprobada(2.94)).toBe(false)
  })

  it('minimoExacto: el exacto más bajo que redondea al objetivo', () => {
    expect(minimoExacto(3)).toBeCloseTo(2.95, 9)
    expect(minimoExacto(4.5)).toBeCloseTo(4.45, 9)
  })

  it('Principios de química: bastaba 4.35 en el 20% restante, no 4.60', () => {
    // 80% calificado con 2.6 de promedio → 2.08 asegurados; 2.95 − 2.08 = 0.87 → 0.87/0.2 = 4.35
    const p = proyeccion([ev(40, 2.6), ev(40, 2.6), ev(20, null)], 4.0)
    expect(p.notaRequerida3).toBeCloseTo(4.35, 6)
  })

  it('el PAPA proyectado usa la nota redondeada', () => {
    const catalogo: Asignatura[] = [{ c: 'A', n: 'A', cr: 3, k: 'FO', s: 1, p: [] }]
    const r = notasProyectadas(catalogo, { A: reg('curso', null) }, { A: [ev(50, 4.0), ev(50, 4.5)] })
    expect(r.A).toBe(4.3)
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

describe('cerrar semestre', () => {
  it('propone la definitiva redondeada si los pesos suman 100', () => {
    expect(notaPropuesta([ev(40, 2.0), ev(40, 2.5), ev(20, 2.5)])).toBe(2.3) // 2.3 exacto
    expect(notaPropuesta([ev(50, 4.0), ev(50, 4.5)])).toBe(4.3) // 4.25 → 4.3
  })

  it('propone 0.0 si se pasó del tope de faltas (art. 32)', () => {
    expect(notaPropuesta([ev(100, 5.0)], { tot: 10, lim: 20, faltas: [{ fecha: '' }, { fecha: '' }, { fecha: '' }] })).toBe(0)
  })

  it('sin pesos completos no propone nada', () => {
    expect(notaPropuesta([ev(50, 4.0)])).toBeNull()
  })

  it('registra la definitiva y archiva lo del semestre por periodo', () => {
    const historial: Historial = {
      CAL: { e: 'curso', g: null, per: '2027-1S', previos: [{ e: 'reprobada', g: 2.3, per: '2026-2S' }] },
      QUI: reg('curso', null, { per: '2027-1S' }),
    }
    const semestre = {
      evals: { CAL: [ev(100, 3.6)], QUI: [ev(100, 4.0)] },
      asist: { CAL: { tot: 32, lim: 20, faltas: [] } },
      horario: [
        { c: 'CAL', d: 'Lunes', fuenteD: 'inferido' as const, i: '07:00', f: '09:00' },
        { c: 'QUI', d: 'Martes', fuenteD: 'inferido' as const, i: '07:00', f: '09:00' },
      ],
    }
    const r = cerrarSemestre(historial, semestre, '2027-1S', [{ codigo: 'CAL', g: 3.64 }])
    expect(r.historial.CAL).toEqual({ e: 'aprobada', g: 3.6, per: '2027-1S', previos: [{ e: 'reprobada', g: 2.3, per: '2026-2S' }] })
    expect(r.historial.QUI.e).toBe('curso') // no se cerró
    expect(r.semestre.evals).toEqual({ QUI: [ev(100, 4.0)] })
    expect(r.semestre.asist).toEqual({})
    expect(r.semestre.horario.map((b) => b.c)).toEqual(['QUI'])
    expect(r.semestre.archivo?.['2027-1S'].CAL.evals).toEqual([ev(100, 3.6)])
    expect(r.semestre.archivo?.['2027-1S'].CAL.horario).toHaveLength(1)
  })

  it('una definitiva bajo 2.95 queda reprobada', () => {
    const r = cerrarSemestre({ A: reg('curso', null) }, { evals: {}, asist: {}, horario: [] }, '2026-2S', [{ codigo: 'A', g: 2.28 }])
    expect(r.historial.A).toEqual({ e: 'reprobada', g: 2.3, per: '2026-2S' })
  })
})

describe('regla 10 — cupo de créditos (art. 11, 12, 16)', () => {
  it('sin nada cursado: cupo 196, margen 0', () => {
    const r = resumenCupo(BASE, {})
    expect(r).toEqual({ cupo: 196, adicional: 0, consumidos: 0, porInscribir: 196, margen: 0, ajuste: 0 })
  })

  it('el adicional se gana a 2 por crédito aprobado, con tope de 80', () => {
    const muchos: Historial = Object.fromEntries(BASE.filter((x) => x.s > 0 && x.s <= 6).map((x) => [x.c, reg('aprobada', 4)]))
    expect(resumenCupo(BASE, muchos).adicional).toBe(80)
    expect(resumenCupo(BASE, { '2016635': reg('aprobada', 4) }).adicional).toBe(6)
  })

  it('el margen es adicional ganado menos créditos perdidos', () => {
    const historial: Historial = {
      '2016635': reg('aprobada', 4.0), // 3 cr → adicional 6
      '1000009': reg('curso', null), // en curso: consume y deja de estar por inscribir
      '1000024': reg('reprobada', 2.0), // 3 cr perdidos
    }
    const r = resumenCupo(BASE, historial)
    expect(r.adicional).toBe(6)
    expect(r.margen).toBe(6 - 3)
  })

  it('cuenta los intentos fallidos aunque después se aprueben', () => {
    const historial: Historial = {
      '1000024': { e: 'aprobada', g: 3.5, per: '2027-1S', previos: [{ e: 'reprobada', g: 2.3, per: '2026-2S' }] },
    }
    expect(resumenCupo(BASE, historial).margen).toBe(6 - 3)
  })

  it('el ajuste manual se suma al margen (calibración con el SIA)', () => {
    const h: Historial = { '1000024': reg('reprobada', 2.0) }
    expect(resumenCupo(BASE, h).margen).toBe(-3)
    expect(resumenCupo(BASE, h, 5)).toMatchObject({ margen: 2, ajuste: 5 })
  })

  it('una cancelada sin descuento (art. 16) no consume cupo', () => {
    const con = resumenCupo(BASE, { '1000024': reg('cancelada', null) })
    const sin = resumenCupo(BASE, { '1000024': reg('cancelada', null, { sinDescuento: true }) })
    expect(con.margen).toBe(-3)
    expect(sin.margen).toBe(0)
  })

  it('los datos reales: Mat. básicas 2.8 (una sola oportunidad) y Cálculo + Química 2.3', () => {
    const real: Historial = {
      '1000001': reg('reprobada', 2.8, { per: '2026-1S' }),
      '1000004': reg('reprobada', 2.3, { per: '2026-2S' }),
      '1000024': reg('reprobada', 2.3, { per: '2026-2S' }),
    }
    const r = resumenCupo(BASE, real)
    expect(r.consumidos).toBe(11)
    // Matemáticas básicas no se repite: sus 4 créditos dejan de estar por inscribir; se pierden los 7 de Cálculo y Química
    expect(r.margen).toBe(r.adicional - 7)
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

  it('avisa si un periodo con algo inscrito queda bajo 10 créditos (art. 10)', () => {
    const plan: SemestrePlan[] = [{ n: 'P0', c: ['A'] }, { n: 'P1', c: [] }, { n: 'P2', c: ['LE', 'LE', 'LE', 'LE'] }]
    expect(validarPlan(plan, catalogo, {}, {}, 18).map((r) => r.bajoMinimo)).toEqual([true, false, false])
  })

  it('creditosAcumuladosHastaPeriodo suma aprobados + en curso + lo planeado antes', () => {
    const historial: Historial = { A: reg('aprobada', 4.0) }
    const plan: SemestrePlan[] = [{ n: 'P0', c: ['B'] }, { n: 'P1', c: [] }]
    expect(creditosAcumuladosHastaPeriodo(catalogo, historial, plan, 1)).toBe(8)
  })
})

describe('ruta crítica (ancestros/descendientes/profundidad)', () => {
  // A <- B <- C (B necesita A, C necesita B)
  const catalogo: Asignatura[] = [
    { c: 'A', n: 'A', cr: 3, k: 'FO', s: 1, p: [] },
    { c: 'B', n: 'B', cr: 3, k: 'FO', s: 2, p: ['A'] },
    { c: 'C', n: 'C', cr: 3, k: 'FO', s: 3, p: ['B'] },
  ]

  it('ancestros trae los prerrequisitos directos e indirectos', () => {
    expect(ancestros('C', catalogo, {})).toEqual(new Set(['B', 'A']))
  })

  it('descendientes trae todo lo que depende de una asignatura', () => {
    expect(descendientes('A', catalogo, {})).toEqual(new Set(['B', 'C']))
  })

  it('profundidad cuenta los niveles de la cadena más larga detrás', () => {
    expect(profundidad('A', catalogo, {})).toBe(2)
    expect(profundidad('B', catalogo, {})).toBe(1)
    expect(profundidad('C', catalogo, {})).toBe(0)
  })
})

describe('diasHasta', () => {
  const hoy = new Date('2026-09-12T00:00:00')

  it('cuenta los días hacia adelante', () => {
    expect(diasHasta('2026-09-20', hoy)).toBe(8)
  })

  it('da negativo si ya pasó', () => {
    expect(diasHasta('2026-09-10', hoy)).toBe(-2)
  })

  it('sin fecha, no hay dato', () => {
    expect(diasHasta('', hoy)).toBeNull()
  })

  it('proximaEvaluacion: la más cercana sin calificar, de hoy en adelante', () => {
    const catalogo: Asignatura[] = [{ c: 'A', n: 'Cálculo', cr: 4, k: 'FO', s: 1, p: [] }]
    const evals = {
      A: [
        { n: 'P1', w: 30, g: 3.0, f: '2026-09-13', fuenteF: 'confirmado' as const },
        { n: 'P2', w: 30, g: null, f: '2026-09-10', fuenteF: 'confirmado' as const },
        { n: 'P3', w: 40, g: null, f: '2026-09-20', fuenteF: 'confirmado' as const },
      ],
    }
    expect(proximaEvaluacion(catalogo, { A: reg('curso', null) }, evals, hoy)).toEqual({ dias: 8, texto: 'P3 de Cálculo' })
    expect(proximaEvaluacion(catalogo, {}, evals, hoy)).toBeNull()
  })
})

describe('nombres de periodo', () => {
  it('avanzarPeriodo pasa de 1S a 2S y de 2S al año siguiente', () => {
    expect(avanzarPeriodo('2026-1S')).toBe('2026-2S')
    expect(avanzarPeriodo('2026-2S')).toBe('2027-1S')
  })

  it('siguienteNombrePeriodo usa el historial si el plan está vacío', () => {
    const historial: Historial = { A: reg('aprobada', 4.0, { per: '2026-2S' }) }
    expect(siguienteNombrePeriodo([], historial)).toBe('2027-1S')
  })

  it('siguienteNombrePeriodo usa el último periodo del plan si ya tiene algo', () => {
    const plan: SemestrePlan[] = [{ n: '2027-1S', c: [] }]
    expect(siguienteNombrePeriodo(plan, {})).toBe('2027-2S')
  })

  it('periodoMasReciente mira también los intentos previos', () => {
    expect(periodoMasReciente({})).toBe('')
    expect(
      periodoMasReciente({
        A: reg('aprobada', 4.0, { per: '2026-1S' }),
        B: reg('curso', null, { per: '', previos: [{ e: 'reprobada', g: 2.3, per: '2026-2S' }] }),
      }),
    ).toBe('2026-2S')
  })
})

describe('planeador: autoPlan arma un plan válido respetando prerrequisitos y tope', () => {
  it('cada periodo generado cumple prerrequisitos y no se pasa del tope', () => {
    const plan = autoPlan(BASE, {}, {}, 18)
    expect(plan.length).toBeGreaterThan(0)
    const validacion = validarPlan(plan, BASE, {}, {}, 18)
    for (const periodo of validacion) {
      expect(periodo.invalidos).toEqual([])
      expect(periodo.excedeTope).toBe(false)
    }
  })

  it('alcanza los 180 créditos del plan (sin contar nivelación)', () => {
    const plan = autoPlan(BASE, {}, {}, 18)
    const totalPlaneado = plan.reduce(
      (a, sem) => a + sem.c.reduce((b, c) => b + (c === 'LE' ? 3 : (BASE.find((x) => x.c === c)?.cr ?? 0)), 0),
      0,
    )
    expect(totalPlaneado).toBeGreaterThanOrEqual(180)
  })

  it('respeta lo ya aprobado: no vuelve a poner una asignatura aprobada', () => {
    const historial: Historial = { '2016635': reg('aprobada', 4.0) }
    const plan = autoPlan(BASE, historial, {}, 18)
    expect(plan.some((sem) => sem.c.includes('2016635'))).toBe(false)
  })

  it('EXIGIDOS.LE sigue siendo 36 (el autollenar asume ese número)', () => {
    expect(EXIGIDOS.LE).toBe(36)
  })
})

describe('planeador: las reprobadas y canceladas se vuelven a planear', () => {
  const catalogo: Asignatura[] = [
    { c: 'NIV1', n: 'Mat básicas', cr: 4, k: 'NIV', s: 0, p: [] },
    { c: 'A', n: 'A', cr: 4, k: 'FO', s: 1, p: [] },
    { c: 'B', n: 'B', cr: 3, k: 'FO', s: 1, p: [] },
    { c: 'C', n: 'C', cr: 3, k: 'FO', s: 1, p: [] },
    { c: 'D', n: 'D', cr: 3, k: 'FO', s: 1, p: [] },
  ]
  const historial: Historial = {
    NIV1: reg('reprobada', 2.8),
    A: reg('reprobada', 2.3),
    B: reg('cancelada', null),
    C: reg('aprobada', 4.0),
    D: reg('curso', null),
  }

  it('sePuedePlanear: sin registro, reprobada o cancelada sí; aprobada o en curso no', () => {
    expect(sePuedePlanear(undefined)).toBe(true)
    expect(sePuedePlanear(historial.A)).toBe(true)
    expect(sePuedePlanear(historial.B)).toBe(true)
    expect(sePuedePlanear(historial.C)).toBe(false)
    expect(sePuedePlanear(historial.D)).toBe(false)
  })

  it('candidatas incluye las reprobadas/canceladas, nivelación reprobada incluida', () => {
    const codigos = candidatasParaPeriodo(catalogo, historial, [{ n: 'P0', c: [] }], 0, {}).map((x) => x.c)
    expect(codigos.sort()).toEqual(['A', 'B', 'NIV1'])
  })

  it('una nivelación nunca cursada no se propone (no es del plan de 180)', () => {
    expect(candidatasParaPeriodo(catalogo, {}, [{ n: 'P0', c: [] }], 0, {}).map((x) => x.c)).not.toContain('NIV1')
  })

  it('creditosPorTipologia cuenta la reprobada planeada', () => {
    const r = creditosPorTipologia(catalogo, historial, [{ n: 'P0', c: ['A', 'C'] }])
    expect(r.FO.planeados).toBe(4) // A sí (se repite), C no (ya aprobada)
  })

  it('autoPlan vuelve a meter las reprobadas del usuario', () => {
    const real: Historial = {
      '1000001': reg('reprobada', 2.8, { per: '2026-1S' }),
      '1000004': reg('reprobada', 2.3, { per: '2026-2S' }),
      '1000024': reg('reprobada', 2.3, { per: '2026-2S' }),
    }
    const plan = autoPlan(BASE, real, {}, 18)
    const codigos = plan.flatMap((s) => s.c)
    expect(codigos).not.toContain('1000001') // una sola oportunidad
    expect(plan[0].c).toContain('1000004') // y no bloquea Cálculo: va en el primer periodo
    expect(codigos).toContain('1000024')
  })

  it('una de una sola oportunidad ya reprobada no se vuelve a planear ni bloquea lo que la pide', () => {
    const mb = BASE.find((x) => x.c === '1000001')!
    const calculo = BASE.find((x) => x.c === '1000004')!
    const h: Historial = { '1000001': reg('reprobada', 2.8) }
    expect(sePuedePlanear(h['1000001'], mb)).toBe(false)
    expect(estadoAsignatura(calculo, h, BASE, {})).toBe('disponible')
    expect(creditosPorTipologia(BASE, h, [{ n: 'P', c: ['1000001'] }]).NIV.planeados).toBe(0)
  })

  it('la nivelación planeada no cuenta para los créditos acumulados del plan', () => {
    expect(creditosAcumuladosHastaPeriodo(catalogo, {}, [{ n: 'P0', c: ['NIV1', 'A'] }], 1)).toBe(4)
  })
})

describe('papaFinal: PAPA proyectado al final del plan, y el escenario "¿y si pierdo...?"', () => {
  const catalogo: Asignatura[] = [
    { c: 'A', n: 'A', cr: 4, k: 'FO', s: 1, p: [] },
    { c: 'B', n: 'B', cr: 4, k: 'FO', s: 2, p: [] },
    { c: 'C', n: 'C', cr: 3, k: 'FO', s: 3, p: [] },
  ]
  const historial: Historial = { A: reg('aprobada', 5.0), B: reg('curso', null) }
  const plan: SemestrePlan[] = [{ n: 'P', c: ['C'] }]
  const evaluaciones = { B: [ev(100, 3.0)] }

  it('combina lo real, lo en curso (promedio evaluado) y lo planeado (a notaSup)', () => {
    const resultado = papaFinal(catalogo, historial, plan, 4.5, evaluaciones)
    // (4×5.0 + 4×3.0 + 3×4.5) / (4+4+3)
    expect(resultado).toBeCloseTo((4 * 5.0 + 4 * 3.0 + 3 * 4.5) / 11, 6)
  })

  it('el escenario "perder B" (en curso) la repite (consume créditos dos veces) sin mutar el historial', () => {
    const resultado = papaFinal(catalogo, historial, plan, 4.5, evaluaciones, { B: 2.0 }, ['B'])
    // B cuenta con la nota simulada (2.0) Y se repite a notaSup (4.5), más A y C igual que arriba
    const esperado = (4 * 5.0 + 4 * 2.0 + 3 * 4.5 + 4 * 4.5) / (4 + 4 + 3 + 4)
    expect(resultado).toBeCloseTo(esperado, 6)
    expect(historial.B).toEqual(reg('curso', null))
  })

  it('simular una reprobada que se repite en el plan no cambia su definitiva vieja', () => {
    const h: Historial = { A: reg('reprobada', 2.3) }
    const p: SemestrePlan[] = [{ n: 'P', c: ['A'] }]
    // la vieja (2.3) se queda; el intento planeado toma la nota simulada (2.0)
    expect(papaFinal(catalogo, h, p, 4.5, {}, { A: 2.0 })).toBeCloseTo((2.3 + 2.0) / 2, 6)
  })
})

describe('escenario: ¿y si repruebo todo lo que estoy cursando?', () => {
  const catalogo: Asignatura[] = [
    { c: 'A', n: 'A', cr: 4, k: 'FO', s: 1, p: [] },
    { c: 'B', n: 'B', cr: 3, k: 'FO', s: 1, p: [] },
  ]

  it('compara PAPA y margen de cupo y no muta el historial', () => {
    const historial: Historial = { A: reg('aprobada', 4.0, { per: '2026-1S' }), B: reg('curso', null, { per: '2026-2S' }) }
    const r = escenarioReprobarEnCurso(catalogo, historial, [], 4.0, { B: [ev(100, 4.0)] }, 2.0)
    expect(r.codigos).toEqual(['B'])
    expect(r.creditos).toBe(3)
    expect(r.papaReal).toBe(4.0)
    expect(r.papaRealSiReprueba).toBeCloseTo((4 * 4.0 + 3 * 2.0) / 7, 6)
    // base: B con lo evaluado (4.0); si reprueba: B(2.0) + su repetición a notaSup (4.0)
    expect(r.papaFinal).toBeCloseTo(4.0, 6)
    expect(r.papaFinalSiReprueba).toBeCloseTo((4 * 4.0 + 3 * 2.0 + 3 * 4.0) / 10, 6)
    expect(historial.B.e).toBe('curso')
  })

  it('reprobar lo que cursas te quita margen de cupo: hay que volver a inscribirlo', () => {
    const r = escenarioReprobarEnCurso(BASE, { '1000004': reg('curso', null) }, [], 4.0, {}, 2.0)
    expect(r.margenSiReprueba).toBe(r.margen - 4)
  })

  it('una de una sola oportunidad no se vuelve a inscribir (no quita margen)', () => {
    const r = escenarioReprobarEnCurso(BASE, { '1000001': reg('curso', null) }, [], 4.0, {}, 2.0)
    expect(r.margenSiReprueba).toBe(r.margen)
  })

  it('sin nada en curso no cambia nada', () => {
    const r = escenarioReprobarEnCurso(catalogo, { A: reg('aprobada', 4.0) }, [], 4.0, {}, 2.0)
    expect(r.codigos).toEqual([])
    expect(r.papaRealSiReprueba).toBe(r.papaReal)
    expect(r.margenSiReprueba).toBe(r.margen)
  })
})

describe('puntosGraficaPapa', () => {
  const catalogo: Asignatura[] = [
    { c: 'A', n: 'A', cr: 4, k: 'FO', s: 1, p: [] },
    { c: 'B', n: 'B', cr: 4, k: 'FO', s: 2, p: [] },
    { c: 'C', n: 'C', cr: 3, k: 'FO', s: 3, p: [] },
    { c: 'D', n: 'D', cr: 3, k: 'FO', s: 4, p: [] },
  ]
  const historial: Historial = {
    A: reg('aprobada', 4.0, { per: '2026-1S' }),
    B: reg('aprobada', 3.0, { per: '2026-1S' }),
    C: reg('curso', null, { per: '2026-2S' }),
  }
  const plan: SemestrePlan[] = [{ n: '2027-1S', c: ['D'] }]
  const evaluaciones = { C: [ev(100, 2.0)] }

  it('un punto real por periodo cerrado, uno proyectado por lo en curso, uno por cada periodo del plan', () => {
    const puntos = puntosGraficaPapa(catalogo, historial, plan, 4.0, evaluaciones)
    expect(puntos).toHaveLength(3)
    expect(puntos[0]).toEqual({ n: '2026-1S', v: (4 * 4.0 + 4 * 3.0) / 8, real: true })
    expect(puntos[1].real).toBe(false)
    expect(puntos[1].n).toBe('2026-2S')
    expect(puntos[1].v).toBeCloseTo((28 + 3 * 2.0) / 11, 6)
    expect(puntos[2]).toEqual({ n: '2027-1S', v: (34 + 3 * 4.0) / 14, real: false })
  })

  it('un periodo con materias cerradas y en curso da un solo punto (proyectado)', () => {
    const catalogo: Asignatura[] = [
      { c: 'A', n: 'A', cr: 3, k: 'FO', s: 1, p: [] },
      { c: 'B', n: 'B', cr: 3, k: 'FO', s: 1, p: [] },
      { c: 'C', n: 'C', cr: 3, k: 'FO', s: 1, p: [] },
    ]
    const historial: Historial = {
      A: reg('aprobada', 4.0, { per: '2026-1S' }),
      B: reg('reprobada', 2.0, { per: '2026-2S' }),
      C: reg('curso', null, { per: '2026-2S' }),
    }
    const puntos = puntosGraficaPapa(catalogo, historial, [], 4.0)
    expect(puntos.map((p) => [p.n, p.real])).toEqual([
      ['2026-1S', true],
      ['2026-2S', false],
    ])
    expect(puntos[1].v).toBeCloseTo((4 + 2 + 4) / 3, 6)
  })
})

describe('prerrequisitos: catálogo = norma (Acuerdo 030), agregadas a mano = inferido, override = SIA', () => {
  const asignatura: Asignatura = { c: 'X', n: 'X', cr: 3, k: 'FO', s: 1, p: ['A'] }
  const custom: Asignatura = { ...asignatura, c: 'Y', custom: true }

  it('sin override, usa el prerrequisito del catálogo', () => {
    expect(prerrequisitos(asignatura, {})).toEqual(['A'])
    expect(fuentePrerrequisitos(asignatura, {})).toBe('norma')
    expect(fuentePrerrequisitos(custom, {})).toBe('inferido')
  })

  it('con override del usuario, lo reemplaza y queda confirmado', () => {
    const overrides = { X: ['Z'], Y: [] }
    expect(prerrequisitos(asignatura, overrides)).toEqual(['Z'])
    expect(fuentePrerrequisitos(asignatura, overrides)).toBe('sia')
    expect(fuentePrerrequisitos(custom, overrides)).toBe('sia')
  })

  it("'A|B' se cumple con cualquiera de las dos", () => {
    expect(cumpleRequisitos(['A|B'], (c) => c === 'B')).toBe(true)
    expect(cumpleRequisitos(['A|B', 'C'], (c) => c === 'B')).toBe(false)
  })

  it('el grafo de dependencias ve las dos alternativas', () => {
    const cat: Asignatura[] = [
      { c: 'A', n: 'A', cr: 3, k: 'FO', s: 1, p: [] },
      { c: 'B', n: 'B', cr: 3, k: 'FO', s: 1, p: [] },
      { c: 'O', n: 'O', cr: 3, k: 'FOpt', s: 2, p: ['A|B'] },
    ]
    expect(descendientes('B', cat, {})).toEqual(new Set(['O']))
    expect(estadoAsignatura(cat[2], { A: reg('aprobada', 4) }, cat, {})).toBe('disponible')
  })
})

describe('regla 8/12 — umbral de créditos disciplinares y nivelación', () => {
  const cat: Asignatura[] = [
    { c: 'NIV', n: 'Mat básicas', cr: 4, k: 'NIV', s: 0, p: [] },
    { c: 'CAL', n: 'Cálculo', cr: 4, k: 'FO', s: 1, p: ['NIV'] },
    { c: 'D1', n: 'D1', cr: 30, k: 'DO', s: 1, p: [] },
    { c: 'F1', n: 'F1', cr: 30, k: 'FO', s: 1, p: [] },
    { c: 'ELE', n: 'Electrotecnia', cr: 3, k: 'DO', s: 9, p: [], minCrDisciplinar: 40 },
  ]

  it('Electrotecnia pide 40 créditos disciplinares; los de fundamentación no cuentan', () => {
    expect(estadoAsignatura(cat[4], { D1: reg('aprobada', 4), F1: reg('aprobada', 4) }, cat, {})).toBe('bloqueada')
    expect(creditosDisciplinaresAprobados(cat, { D1: reg('aprobada', 4) })).toBe(30)
  })

  it('en el plan, lo disciplinar planeado antes cuenta para el umbral', () => {
    const plan: SemestrePlan[] = [{ n: 'P0', c: [] }, { n: 'P1', c: ['ELE'] }]
    const conD2 = [...cat, { c: 'D2', n: 'D2', cr: 10, k: 'DO' as const, s: 2, p: [] }]
    plan[0].c.push('D2')
    expect(creditosAsumidosHastaPeriodo(conD2, { D1: reg('aprobada', 4) }, plan, 1)).toEqual({ plan: 40, disciplinar: 40 })
    expect(cumplePrerrequisitosEnPeriodo('ELE', conD2, { D1: reg('aprobada', 4) }, plan, 1, {})).toBe(true)
  })

  it('la nivelación no asignada (sin registro) no se exige; la reprobada sí', () => {
    expect(estadoAsignatura(cat[1], {}, cat, {})).toBe('disponible')
    expect(cumplePrerrequisitosEnPeriodo('CAL', cat, { NIV: reg('reprobada', 2.8) }, [{ n: 'P0', c: ['CAL'] }], 0, {})).toBe(false)
    expect(
      cumplePrerrequisitosEnPeriodo('CAL', cat, { NIV: reg('reprobada', 2.8) }, [{ n: 'P0', c: ['NIV'] }, { n: 'P1', c: ['CAL'] }], 1, {}),
    ).toBe(true)
  })
})

describe('regla 10 — contraste con el SIA (captura del 17-dic-2026)', () => {
  // Lo que mostraba el SIA: 12 aprobados del plan + 12 de nivelación, 11 inscritos (2026-2S), cupo 205, adicionales 48, disponibles 37.
  const sia = {
    '2016635': reg('aprobada', 4.8), '2015711': reg('aprobada', 3.6), '1000009': reg('aprobada', 4.3), '2015734': reg('aprobada', 4.8),
    '1000044': reg('aprobada', null, { val: true }), '1000045': reg('aprobada', null, { val: true }),
    '1000046': reg('aprobada', null, { val: true }), '1000047': reg('aprobada', null, { val: true }),
    '1000001': reg('reprobada', 2.8),
    '2015958': reg('curso', null), '1000004': reg('curso', null), '1000024': reg('curso', null),
  }

  it('el adicional cuenta la nivelación: 2 × 24 = 48, igual que el SIA', () => {
    const r = resumenCupo(BASE, sia)
    expect(creditosAprobadosDelPlan(BASE, sia)).toBe(12)
    expect(creditosTotalesEstudiante(BASE, sia)).toBe(24)
    expect(r.adicional).toBe(48)
  })

  it('el "cupo de créditos" del SIA (205) es el cupo menos lo consumido: 244 − 39', () => {
    const r = resumenCupo(BASE, sia)
    expect(r.cupo - r.consumidos).toBe(205)
  })

  it('el margen de la app es 11 más que los "créditos disponibles" del SIA (37): el SIA cuenta dos veces lo inscrito', () => {
    const r = resumenCupo(BASE, sia)
    const enCurso = 11
    expect(r.margen).toBe(48)
    expect(r.margen - enCurso).toBe(37)
  })
})
