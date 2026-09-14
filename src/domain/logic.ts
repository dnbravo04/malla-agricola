import { EXIGIDOS } from './data'
import type {
  Asignatura,
  Componente,
  EstadoAsignatura,
  Evaluacion,
  Fuente,
  Historial,
  SemestrePlan,
} from './types'

/** Overrides de prerrequisitos hechos por el usuario en Ajustes: código -> lista de prerrequisitos. */
export type OverridesPrerrequisitos = Record<string, string[]>

export function porCodigo(catalogo: Asignatura[], codigo: string): Asignatura | undefined {
  return catalogo.find((x) => x.c === codigo)
}

/** Prerrequisitos efectivos: el override del usuario si existe, si no el del catálogo (inferido). */
export function prerrequisitos(asignatura: Asignatura, overrides: OverridesPrerrequisitos): string[] {
  return overrides[asignatura.c] ?? asignatura.p
}

/**
 * Un override manual del usuario se considera 'confirmado' (lo revisó él mismo
 * contra su SIA); todo lo que viene solo del catálogo es 'inferido'.
 */
export function fuentePrerrequisitos(codigo: string, overrides: OverridesPrerrequisitos): Fuente {
  return codigo in overrides ? 'confirmado' : 'inferido'
}

// ---------- regla 5: aprobación ----------

export function estaAprobada(nota: number): boolean {
  return nota >= 3.0
}

// ---------- reglas 1-3: PAPA ----------

export interface ResultadoPapa {
  papa: number | null
  creditos: number
  suma: number
}

/**
 * PAPA ponderado por créditos sobre aprobadas y reprobadas con nota numérica
 * (reglas 1 y 5). Las aprobadas por validación (sin nota) no entran (regla 2).
 * Si se pasa `extra` (nota proyectada por código), se usa para las que están
 * en curso y no tienen nota real todavía — así se puede calcular tanto el
 * PAPA real como el PAPA proyectado (regla 3) con la misma función.
 */
export function papa(
  catalogo: Asignatura[],
  historial: Historial,
  extra?: Record<string, number>,
): ResultadoPapa {
  let suma = 0
  let creditos = 0
  for (const x of catalogo) {
    const d = historial[x.c]
    if (!d) continue
    let g: number | null = (d.e === 'aprobada' || d.e === 'reprobada') && d.g != null ? d.g : null
    if (g == null && extra && extra[x.c] != null) g = extra[x.c]
    if (g == null) continue
    suma += g * x.cr
    creditos += x.cr
  }
  return { papa: creditos ? suma / creditos : null, creditos, suma }
}

// ---------- regla 4: dos contadores de créditos ----------

/** Créditos aprobados que cuentan para los 180 del plan (nivelación NO cuenta). */
export function creditosAprobadosDelPlan(catalogo: Asignatura[], historial: Historial): number {
  let total = 0
  for (const x of catalogo) {
    if (x.k !== 'NIV' && historial[x.c]?.e === 'aprobada') total += x.cr
  }
  return total
}

/** Créditos aprobados totales del estudiante, incluida nivelación (para los 196). */
export function creditosTotalesEstudiante(catalogo: Asignatura[], historial: Historial): number {
  let total = 0
  for (const x of catalogo) {
    if (historial[x.c]?.e === 'aprobada') total += x.cr
  }
  return total
}

// ---------- regla 8: estado de una asignatura ----------

export function estadoAsignatura(
  asignatura: Asignatura,
  historial: Historial,
  catalogo: Asignatura[],
  overrides: OverridesPrerrequisitos,
): EstadoAsignatura {
  const registro = historial[asignatura.c]
  if (registro) return registro.e
  if (asignatura.minCr != null && creditosAprobadosDelPlan(catalogo, historial) < asignatura.minCr) {
    return 'bloqueada'
  }
  const cumpleTodos = prerrequisitos(asignatura, overrides).every(
    (p) => historial[p]?.e === 'aprobada',
  )
  return cumpleTodos ? 'disponible' : 'bloqueada'
}

// ---------- reglas 6-7: evaluaciones del semestre en curso ----------

export interface ResumenEvaluaciones {
  pesoTotal: number
  pesoCalificado: number
  pesoRestante: number
  /** Puntos ya asegurados sobre 5.0 (suma de peso×nota de lo calificado, /100). */
  puntosAsegurados: number | null
  /** Promedio de lo ya calificado (suma de peso×nota / peso calificado). */
  promedioEvaluado: number | null
  /** Nota final, solo si los pesos suman 100 y todo está calificado. */
  notaFinal: number | null
}

export interface Proyeccion extends ResumenEvaluaciones {
  notaRequerida3: number | null
  notaRequeridaMeta: number | null
}

/** Regla 7: los pesos deberían sumar 100 (no bloquea, solo se advierte). */
export function pesosValidos(evaluaciones: Evaluacion[]): boolean {
  return evaluaciones.reduce((a, e) => a + (e.w ?? 0), 0) === 100
}

function notaNecesaria(objetivo: number, pesoTotal: number, pesoAcumuladoPuntos: number, pesoRestante: number): number | null {
  return pesoRestante > 0 ? (objetivo * pesoTotal - pesoAcumuladoPuntos) / pesoRestante : null
}

/** Resume el estado de las evaluaciones de una asignatura en curso, sin proyectar nada todavía. */
export function resumenEvaluaciones(evaluaciones: Evaluacion[]): ResumenEvaluaciones {
  let pesoTotal = 0
  let pesoCalificado = 0
  let acumulado = 0
  for (const e of evaluaciones) {
    const w = e.w ?? 0
    pesoTotal += w
    if (e.g != null) {
      pesoCalificado += w
      acumulado += w * e.g
    }
  }
  const pesoRestante = pesoTotal - pesoCalificado
  return {
    pesoTotal,
    pesoCalificado,
    pesoRestante,
    puntosAsegurados: pesoTotal ? acumulado / 100 : null,
    promedioEvaluado: pesoCalificado ? acumulado / pesoCalificado : null,
    notaFinal: pesoTotal === 100 && pesoRestante === 0 ? acumulado / 100 : null,
  }
}

/** Regla 6: proyección de una asignatura en curso, incluida la nota que le falta para 3.0 y para la meta de PAPA. */
export function proyeccion(evaluaciones: Evaluacion[], metaPapa: number): Proyeccion {
  const resumen = resumenEvaluaciones(evaluaciones)
  const acumuladoPuntos = (resumen.puntosAsegurados ?? 0) * 100
  return {
    ...resumen,
    notaRequerida3: notaNecesaria(3, resumen.pesoTotal, acumuladoPuntos, resumen.pesoRestante),
    notaRequeridaMeta: notaNecesaria(metaPapa, resumen.pesoTotal, acumuladoPuntos, resumen.pesoRestante),
  }
}

export type ClaseNecesidad = 'asegurado' | 'no_alcanza' | 'pendiente'

/** Regla 6: clasifica una nota requerida en asegurado (≤0), no alcanza (>5) o pendiente. */
export function claseNecesidad(notaRequerida: number | null): ClaseNecesidad {
  if (notaRequerida == null) return 'pendiente'
  if (notaRequerida > 5) return 'no_alcanza'
  if (notaRequerida <= 0) return 'asegurado'
  return 'pendiente'
}

/** Notas proyectadas (promedio de lo evaluado) de las asignaturas en curso, para el PAPA proyectado (regla 3). */
export function notasProyectadas(
  catalogo: Asignatura[],
  historial: Historial,
  evaluacionesPorCodigo: Record<string, Evaluacion[]>,
): Record<string, number> {
  const resultado: Record<string, number> = {}
  for (const x of catalogo) {
    if (historial[x.c]?.e !== 'curso') continue
    const resumen = resumenEvaluaciones(evaluacionesPorCodigo[x.c] ?? [])
    if (resumen.promedioEvaluado != null) resultado[x.c] = resumen.promedioEvaluado
  }
  return resultado
}

// ---------- regla 9: asistencia ----------

/** Faltas máximas permitidas antes de perder la asignatura (regla 9). */
export function faltasMaximas(sesionesTotales: number, topePorcentaje: number): number {
  return Math.floor((sesionesTotales * topePorcentaje) / 100)
}

/** Perder por inasistencia implica nota final 0.0 sin importar las notas (regla 9). */
export function perdidoPorFaltas(faltasUsadas: number, faltasMax: number): boolean {
  return faltasUsadas > faltasMax
}

// ---------- regla 10: cupo de créditos ----------

/**
 * Créditos aún pendientes por aprobar, para efectos de cupo: lo que falta de
 * los 180 del plan, más los créditos de asignaturas actualmente reprobadas o
 * canceladas (ya consumieron un cupo y van a volver a consumir otro al
 * repetirse). No reconstruye el historial completo de intentos: si una
 * asignatura ya reprobada se vuelve a aprobar, el consumo de ese intento
 * fallido deja de contarse aquí — ver DECISIONES.md.
 */
export function creditosPendientesPorAprobar(catalogo: Asignatura[], historial: Historial): number {
  const restantesDelPlan = 180 - creditosAprobadosDelPlan(catalogo, historial)
  let porRepetir = 0
  for (const x of catalogo) {
    const e = historial[x.c]?.e
    if (e === 'reprobada' || e === 'cancelada') porRepetir += x.cr
  }
  return restantesDelPlan + porRepetir
}

/** Créditos disponibles según el cupo total y lo que aún falta por aprobar (regla 10). */
export function creditosDisponibles(cupoTotal: number, creditosPendientes: number): number {
  return cupoTotal - creditosPendientes
}

// ---------- regla 11: créditos por tipología ----------

export interface CreditosComponente {
  aprobados: number
  enCurso: number
  reprobados: number
  planeados: number
}

/** Créditos aprobados/en curso/reprobados/planeados por componente (regla 11, usa EXIGIDOS). */
export function creditosPorTipologia(
  catalogo: Asignatura[],
  historial: Historial,
  plan: SemestrePlan[],
): Record<Componente, CreditosComponente> {
  const resultado = {} as Record<Componente, CreditosComponente>
  for (const k of Object.keys(EXIGIDOS) as Componente[]) {
    resultado[k] = { aprobados: 0, enCurso: 0, reprobados: 0, planeados: 0 }
  }
  for (const x of catalogo) {
    const e = historial[x.c]?.e
    if (e === 'aprobada') resultado[x.k].aprobados += x.cr
    else if (e === 'curso') resultado[x.k].enCurso += x.cr
    else if (e === 'reprobada') resultado[x.k].reprobados += x.cr
  }
  for (const sem of plan) {
    for (const codigo of sem.c) {
      if (codigo === 'LE') {
        resultado.LE.planeados += 3
        continue
      }
      const x = porCodigo(catalogo, codigo)
      if (x && !historial[codigo]) resultado[x.k].planeados += x.cr
    }
  }
  return resultado
}

// ---------- regla 12: validación del plan de semestres futuros ----------

/** Códigos que se asumen aprobados al llegar al periodo `indice` del plan: lo aprobado/en curso hoy, más todo lo planeado antes. */
export function aprobadoHastaPeriodo(
  plan: SemestrePlan[],
  historial: Historial,
  indice: number,
): Set<string> {
  const set = new Set<string>()
  for (const codigo in historial) {
    const e = historial[codigo].e
    if (e === 'aprobada' || e === 'curso') set.add(codigo)
  }
  for (let j = 0; j < indice; j++) {
    for (const codigo of plan[j].c) set.add(codigo)
  }
  return set
}

/** Créditos del plan acumulados (aprobados + en curso + planeados) hasta antes del periodo `indice`. */
export function creditosAcumuladosHastaPeriodo(
  catalogo: Asignatura[],
  historial: Historial,
  plan: SemestrePlan[],
  indice: number,
): number {
  let total = creditosAprobadosDelPlan(catalogo, historial)
  for (const x of catalogo) {
    if (historial[x.c]?.e === 'curso') total += x.cr
  }
  for (let j = 0; j < indice; j++) {
    for (const codigo of plan[j].c) {
      total += codigo === 'LE' ? 3 : (porCodigo(catalogo, codigo)?.cr ?? 0)
    }
  }
  return total
}

/** Si `codigo` se puede cursar en el periodo `indice` del plan, dado lo asumido aprobado antes (regla 12). */
export function cumplePrerrequisitosEnPeriodo(
  codigo: string,
  catalogo: Asignatura[],
  historial: Historial,
  plan: SemestrePlan[],
  indice: number,
  overrides: OverridesPrerrequisitos,
): boolean {
  if (codigo === 'LE') return true
  const x = porCodigo(catalogo, codigo)
  if (!x) return false
  if (x.minCr != null && creditosAcumuladosHastaPeriodo(catalogo, historial, plan, indice) < x.minCr) {
    return false
  }
  const asumidoAprobado = aprobadoHastaPeriodo(plan, historial, indice)
  return prerrequisitos(x, overrides).every((p) => asumidoAprobado.has(p))
}

export interface ResultadoValidacionPeriodo {
  /** Créditos totales del periodo (incluye 'LE' a 3 créditos c/u). */
  creditos: number
  excedeTope: boolean
  /** Códigos del periodo que no cumplen prerrequisitos asumiendo el orden del plan. */
  invalidos: string[]
}

/** Valida cada periodo del plan en orden (regla 12): prerrequisitos según lo asumido aprobado antes, y tope de créditos. */
export function validarPlan(
  plan: SemestrePlan[],
  catalogo: Asignatura[],
  historial: Historial,
  overrides: OverridesPrerrequisitos,
  maxCreditosPorPeriodo: number,
): ResultadoValidacionPeriodo[] {
  return plan.map((sem, i) => {
    const creditos = sem.c.reduce(
      (a, c) => a + (c === 'LE' ? 3 : (porCodigo(catalogo, c)?.cr ?? 0)),
      0,
    )
    const invalidos = sem.c.filter(
      (c) => !cumplePrerrequisitosEnPeriodo(c, catalogo, historial, plan, i, overrides),
    )
    return { creditos, excedeTope: creditos > maxCreditosPorPeriodo, invalidos }
  })
}
