import { BASE, EXIGIDOS } from './data'
import type { ArchivoAsignatura, SemestreDoc } from './documentos'
import type {
  Asignatura,
  Asistencia,
  Componente,
  EstadoAsignatura,
  Evaluacion,
  FuentePrerrequisito,
  Historial,
  Intento,
  Registro,
  SemestrePlan,
} from './types'

/** Overrides de prerrequisitos hechos por el usuario en Ajustes: código -> lista de prerrequisitos. */
export type OverridesPrerrequisitos = Record<string, string[]>

export function porCodigo(catalogo: Asignatura[], codigo: string): Asignatura | undefined {
  return catalogo.find((x) => x.c === codigo)
}

/** El catálogo base más las asignaturas que el usuario agregó en Ajustes. */
export function catalogoCompleto(custom: Asignatura[]): Asignatura[] {
  return BASE.concat(custom)
}

/** Prerrequisitos efectivos: el override del usuario si existe, si no el del catálogo. */
export function prerrequisitos(asignatura: Asignatura, overrides: OverridesPrerrequisitos): string[] {
  return overrides[asignatura.c] ?? asignatura.p
}

/** 'A|B' → ['A', 'B']: basta con cualquiera de las alternativas. */
export function alternativas(requisito: string): string[] {
  return requisito.split('|')
}

/**
 * Una asignatura de nivelación no se exige como prerrequisito si no se la
 * asignaron a uno (sin registro: quien pasó el examen de admisión no la ve
 * nunca) o si es de una sola oportunidad y ya se reprobó (no hay cómo
 * volver a cursarla; Cálculo diferencial se puede inscribir igual).
 */
export function nivelacionNoExigible(codigo: string, catalogo: Asignatura[], historial: Historial): boolean {
  const x = porCodigo(catalogo, codigo)
  if (x?.k !== 'NIV') return false
  const r = historial[codigo]
  return !r || (!!x.unicaVez && r.e === 'reprobada')
}

/** Cada requisito se cumple si al menos una de sus alternativas está aprobada (o asumida aprobada). */
export function cumpleRequisitos(requisitos: string[], aprobada: (codigo: string) => boolean): boolean {
  return requisitos.every((r) => alternativas(r).some(aprobada))
}

/** Todos los códigos que aparecen en los requisitos (alternativas incluidas), para el grafo de dependencias. */
export function codigosPrerrequisito(asignatura: Asignatura, overrides: OverridesPrerrequisitos): string[] {
  return prerrequisitos(asignatura, overrides).flatMap(alternativas)
}

/**
 * Override del usuario en Ajustes: 'sia' (se asume que lo revisó contra su SIA).
 * Catálogo base: 'norma' (verificado contra el Acuerdo 030 de 2016, no contra el SIA).
 * Asignatura agregada a mano sin override: 'inferido'.
 */
export function fuentePrerrequisitos(asignatura: Asignatura, overrides: OverridesPrerrequisitos): FuentePrerrequisito {
  if (asignatura.c in overrides) return 'sia'
  return asignatura.custom ? 'inferido' : 'norma'
}

/**
 * Se puede meter al plan: nunca cursada, o con el último intento reprobado o
 * cancelado (hay que repetirla). Aprobadas y en curso no, ni una de una
 * sola oportunidad (`unicaVez`) que ya se cursó.
 */
export function sePuedePlanear(registro: Registro | undefined, asignatura?: Asignatura): boolean {
  if (registro && asignatura?.unicaVez) return false
  return !registro || registro.e === 'reprobada' || registro.e === 'cancelada'
}

// ---------- intentos (art. 41 y 42) ----------

function cerrado(i: Intento): boolean {
  return i.e === 'aprobada' || i.e === 'reprobada' || i.e === 'cancelada'
}

function sinPrevios(r: Registro): Intento {
  const i: Intento = { e: r.e, g: r.g, per: r.per }
  if (r.val) i.val = true
  if (r.sinDescuento) i.sinDescuento = true
  return i
}

/** Todos los intentos de una asignatura, del más viejo al actual. */
export function intentos(registro: Registro | undefined): Intento[] {
  return registro ? [...(registro.previos ?? []), sinPrevios(registro)] : []
}

/** Nota definitiva que cuenta para el promedio, o null (en curso, cancelada, validación sin nota). */
export function notaDefinitiva(i: Intento): number | null {
  return (i.e === 'aprobada' || i.e === 'reprobada') && i.g != null ? i.g : null
}

/**
 * Registra un intento nuevo encima del registro anterior. Si el anterior era
 * un intento cerrado de otro periodo, pasa a `previos`; si es del mismo
 * periodo (o estaba en curso) se corrige en su lugar. `null` = "sin cursar":
 * borra el intento actual y, si había uno previo, ese vuelve a ser el actual.
 */
export function registrarIntento(anterior: Registro | undefined, nuevo: Intento | null): Registro | undefined {
  const previos = [...(anterior?.previos ?? [])]
  if (nuevo == null) {
    const ultimo = previos.pop()
    if (!ultimo) return undefined
    return previos.length ? { ...ultimo, previos } : { ...ultimo }
  }
  if (anterior && cerrado(anterior) && anterior.per && anterior.per !== nuevo.per) {
    previos.push(sinPrevios(anterior))
  }
  return previos.length ? { ...nuevo, previos } : { ...nuevo }
}

// ---------- regla 5: aprobación ----------

export function estaAprobada(nota: number): boolean {
  return redondearNota(nota) >= 3.0
}

// ---------- redondeo (art. 30) ----------

/**
 * Las notas van en unidades y décimas: si la centésima es 5 o más se sube a
 * la décima siguiente, si no se descarta (art. 30). 4.25 → 4.3, 2.28 → 2.3,
 * 2.94 → 2.9. El 1e-9 absorbe el error de coma flotante (4.25*10 = 42.499…).
 */
export function redondearNota(n: number): number {
  return Math.round(n * 10 + 1e-9) / 10
}

/** El menor valor exacto que, redondeado, llega a `objetivo` (3.0 → 2.95; 4.5 → 4.45). */
export function minimoExacto(objetivo: number): number {
  return Math.ceil(objetivo * 10 - 1e-9) / 10 - 0.05
}

// ---------- reglas 1-3: PAPA ----------

export interface ResultadoPapa {
  papa: number | null
  creditos: number
  suma: number
}

/**
 * PAPA ponderado por créditos sobre todas las definitivas de todos los
 * intentos, aprobadas y reprobadas (reglas 1 y 5; art. 42). Las aprobadas
 * por validación sin nota no entran (regla 2).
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
    for (const i of d.previos ?? []) {
      const g = notaDefinitiva(i)
      if (g != null) {
        suma += g * x.cr
        creditos += x.cr
      }
    }
    let g = notaDefinitiva(d)
    if (g == null && d.e === 'curso' && extra && extra[x.c] != null) g = extra[x.c]
    if (g == null) continue
    suma += g * x.cr
    creditos += x.cr
  }
  return { papa: creditos ? suma / creditos : null, creditos, suma }
}

/** Promedio académico (art. 41): solo la última definitiva de cada asignatura. */
export function promedioAcademico(catalogo: Asignatura[], historial: Historial): ResultadoPapa {
  let suma = 0
  let creditos = 0
  for (const x of catalogo) {
    const g = intentos(historial[x.c])
      .map(notaDefinitiva)
      .filter((n) => n != null)
      .pop()
    if (g == null) continue
    suma += g * x.cr
    creditos += x.cr
  }
  return { papa: creditos ? suma / creditos : null, creditos, suma }
}

export interface FilaHistorial {
  asignatura: Asignatura
  intento: Intento
  /** Es el intento vigente (el último). */
  actual: boolean
}

/** Una fila por intento, ordenadas por periodo y semestre sugerido: para la tabla de Notas y los exportadores. */
export function filasHistorial(catalogo: Asignatura[], historial: Historial): FilaHistorial[] {
  const filas: FilaHistorial[] = []
  for (const x of catalogo) {
    const todos = intentos(historial[x.c])
    todos.forEach((intento, i) => filas.push({ asignatura: x, intento, actual: i === todos.length - 1 }))
  }
  return filas.sort(
    (a, b) => (a.intento.per || '').localeCompare(b.intento.per || '') || a.asignatura.s - b.asignatura.s,
  )
}

export type AlertaPapa = 'grave' | 'advertencia' | null

/**
 * Art. 44 num. 3: un PAPA menor que 3.0 hace perder la calidad de
 * estudiante. 'grave' solo con el PAPA real por debajo de 3.0: es el que
 * cuenta. 'advertencia' (aparte y más suave) si el real está bajo 3.3
 * (margen que se fijó aquí, no sale de la norma) o si el proyectado, que
 * es solo una estimación con lo evaluado a medias, queda bajo 3.0.
 */
export function alertaPapa(real: number | null, proyectado: number | null): AlertaPapa {
  if (real != null && real < 3.0) return 'grave'
  if (real != null && real < 3.3) return 'advertencia'
  if (proyectado != null && proyectado < 3.0) return 'advertencia'
  return null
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

/** Créditos disciplinares aprobados (DO + DOpt + TG): el umbral de Electrotecnia, Taller y Trabajo de grado. */
export function creditosDisciplinaresAprobados(catalogo: Asignatura[], historial: Historial): number {
  let total = 0
  for (const x of catalogo) {
    if (esDisciplinar(x) && historial[x.c]?.e === 'aprobada') total += x.cr
  }
  return total
}

function esDisciplinar(x: Asignatura): boolean {
  return x.k === 'DO' || x.k === 'DOpt' || x.k === 'TG'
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
  if (
    asignatura.minCrDisciplinar != null &&
    creditosDisciplinaresAprobados(catalogo, historial) < asignatura.minCrDisciplinar
  ) {
    return 'bloqueada'
  }
  const cumpleTodos = cumpleRequisitos(
    prerrequisitos(asignatura, overrides),
    (p) => historial[p]?.e === 'aprobada' || nivelacionNoExigible(p, catalogo, historial),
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

/** Nota que falta en el peso restante para que la definitiva *redondeada* llegue a `objetivo` (art. 30). */
function notaNecesaria(objetivo: number, pesoTotal: number, pesoAcumuladoPuntos: number, pesoRestante: number): number | null {
  return pesoRestante > 0 ? (minimoExacto(objetivo) * pesoTotal - pesoAcumuladoPuntos) / pesoRestante : null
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

/**
 * Regla 6: clasifica una nota requerida (ya calculada contra la definitiva
 * redondeada) en asegurado (≤0), no alcanza (>5) o pendiente.
 */
export function claseNecesidad(notaRequerida: number | null): ClaseNecesidad {
  if (notaRequerida == null) return 'pendiente'
  if (notaRequerida > 5 + 1e-9) return 'no_alcanza'
  if (notaRequerida <= 1e-9) return 'asegurado'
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
    if (resumen.promedioEvaluado != null) resultado[x.c] = redondearNota(resumen.promedioEvaluado)
  }
  return resultado
}

// ---------- regla 9: asistencia ----------

/** Faltas máximas permitidas antes de perder la asignatura (regla 9). El % lo fija el programa de la asignatura (art. 22). */
export function faltasMaximas(sesionesTotales: number, topePorcentaje: number): number {
  return Math.floor((sesionesTotales * topePorcentaje) / 100)
}

/** Perder por inasistencia implica nota final 0.0 sin importar las notas (regla 9, art. 32). */
export function perdidoPorFaltas(faltasUsadas: number, faltasMax: number): boolean {
  return faltasUsadas > faltasMax
}

// ---------- cerrar semestre ----------

/**
 * Definitiva que se propone al cerrar el semestre: 0.0 si se pasó del tope
 * de faltas (art. 32); si los pesos suman 100, lo acumulado redondeado
 * (art. 30, lo no calificado cuenta como 0); si no, null (que la escriba el
 * usuario).
 */
export function notaPropuesta(evaluaciones: Evaluacion[], asistencia?: Asistencia): number | null {
  if (asistencia && perdidoPorFaltas(asistencia.faltas.length, faltasMaximas(asistencia.tot, asistencia.lim))) return 0
  const r = resumenEvaluaciones(evaluaciones)
  if (r.pesoTotal !== 100) return null
  return redondearNota(r.notaFinal ?? r.puntosAsegurados ?? 0)
}

export interface CierreAsignatura {
  codigo: string
  /** Definitiva (se guarda redondeada). */
  g: number
}

/**
 * Cierra el periodo: cada asignatura en curso de `cierres` queda aprobada o
 * reprobada con su definitiva redondeada, y sus evaluaciones, asistencia y
 * bloques de horario pasan a `semestre.archivo[periodo][codigo]`.
 */
export function cerrarSemestre(
  historial: Historial,
  semestre: SemestreDoc,
  periodo: string,
  cierres: CierreAsignatura[],
): { historial: Historial; semestre: SemestreDoc } {
  const h = { ...historial }
  const evals = { ...semestre.evals }
  const asist = { ...semestre.asist }
  const codigos = new Set(cierres.map((c) => c.codigo))
  const archivoPeriodo = { ...(semestre.archivo?.[periodo] ?? {}) }
  for (const { codigo, g } of cierres) {
    const nota = redondearNota(Math.max(0, Math.min(5, g)))
    h[codigo] = registrarIntento(h[codigo], { e: estaAprobada(nota) ? 'aprobada' : 'reprobada', g: nota, per: periodo })!
    const archivado: ArchivoAsignatura = {
      evals: evals[codigo] ?? [],
      horario: semestre.horario.filter((b) => b.c === codigo),
    }
    if (asist[codigo]) archivado.asist = asist[codigo]
    archivoPeriodo[codigo] = archivado
    delete evals[codigo]
    delete asist[codigo]
  }
  return {
    historial: h,
    semestre: {
      ...semestre,
      evals,
      asist,
      horario: semestre.horario.filter((b) => !codigos.has(b.c)),
      archivo: { ...semestre.archivo, [periodo]: archivoPeriodo },
    },
  }
}

// ---------- regla 10: cupo de créditos ----------

export interface ResumenCupo {
  /** Cupo total (art. 11): 180 del plan + adicional ganado + nivelación. */
  cupo: number
  /** Adicional ganado: 2 por cada crédito aprobado, hasta 80 (la mitad de 180 es 90; manda el tope). */
  adicional: number
  /** Créditos inscritos de todos los intentos (art. 12, 16 y 29). */
  consumidos: number
  /** Créditos que aún falta inscribir para terminar (por componente, sin contar lo en curso). */
  porInscribir: number
  /** cupo − consumidos − porInscribir + ajuste. Negativo: no alcanza para inscribir lo pendiente (art. 44, num. 4). */
  margen: number
  /** Ajuste manual que se sumó al margen (calibración contra el SIA). */
  ajuste: number
}

/**
 * Cupo de créditos (regla 10, art. 11, 12, 16 y 29 del Acuerdo 008 de
 * 2008). Consumen cupo todos los intentos inscritos: aprobados (también los
 * validados), reprobados, en curso y cancelados — salvo una cancelación
 * marcada `sinDescuento` (antes de terminar la 2.ª semana o autorizada).
 * El margen equivale a "adicional ganado − créditos perdidos".
 */
export function resumenCupo(catalogo: Asignatura[], historial: Historial, ajuste = 0): ResumenCupo {
  const adicional = Math.min(80, 2 * creditosTotalesEstudiante(catalogo, historial))
  const cupo = 180 + adicional + EXIGIDOS.NIV
  let consumidos = 0
  for (const x of catalogo) {
    for (const i of intentos(historial[x.c])) {
      if (!(i.e === 'cancelada' && i.sinDescuento)) consumidos += x.cr
    }
  }
  const porTipo = creditosPorTipologia(catalogo, historial, [])
  // Una de una sola oportunidad ya reprobada no se vuelve a inscribir: deja de estar pendiente.
  const cerradasSinRepetir = {} as Record<Componente, number>
  for (const x of catalogo) {
    if (x.unicaVez && historial[x.c]?.e === 'reprobada') cerradasSinRepetir[x.k] = (cerradasSinRepetir[x.k] ?? 0) + x.cr
  }
  let porInscribir = 0
  for (const k of Object.keys(EXIGIDOS) as Componente[]) {
    porInscribir += Math.max(0, EXIGIDOS[k] - porTipo[k].aprobados - porTipo[k].enCurso - (cerradasSinRepetir[k] ?? 0))
  }
  return { cupo, adicional, consumidos, porInscribir, margen: cupo - consumidos - porInscribir + ajuste, ajuste }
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
      if (x && sePuedePlanear(historial[codigo], x)) resultado[x.k].planeados += x.cr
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

/**
 * Créditos que se asumen aprobados al llegar al periodo `indice` (aprobados +
 * en curso + planeados antes): del plan (sin nivelación) y disciplinares.
 */
export function creditosAsumidosHastaPeriodo(
  catalogo: Asignatura[],
  historial: Historial,
  plan: SemestrePlan[],
  indice: number,
): { plan: number; disciplinar: number } {
  const r = { plan: 0, disciplinar: 0 }
  const sumar = (x: Asignatura) => {
    if (x.k === 'NIV') return
    r.plan += x.cr
    if (esDisciplinar(x)) r.disciplinar += x.cr
  }
  for (const x of catalogo) {
    const e = historial[x.c]?.e
    if (e === 'aprobada' || e === 'curso') sumar(x)
  }
  for (let j = 0; j < indice; j++) {
    for (const codigo of plan[j].c) {
      if (codigo === 'LE') r.plan += 3
      else {
        const x = porCodigo(catalogo, codigo)
        if (x) sumar(x)
      }
    }
  }
  return r
}

/** Créditos del plan acumulados (aprobados + en curso + planeados) hasta antes del periodo `indice`. */
export function creditosAcumuladosHastaPeriodo(
  catalogo: Asignatura[],
  historial: Historial,
  plan: SemestrePlan[],
  indice: number,
): number {
  return creditosAsumidosHastaPeriodo(catalogo, historial, plan, indice).plan
}

interface ContextoPeriodo {
  aprobado: Set<string>
  creditos: { plan: number; disciplinar: number }
}

/** Lo asumido al llegar al periodo `indice`: se calcula una vez por periodo, no por asignatura. */
function contextoPeriodo(catalogo: Asignatura[], historial: Historial, plan: SemestrePlan[], indice: number): ContextoPeriodo {
  const aprobado = aprobadoHastaPeriodo(plan, historial, indice)
  for (const x of catalogo) if (nivelacionNoExigible(x.c, catalogo, historial)) aprobado.add(x.c)
  return {
    aprobado,
    creditos: creditosAsumidosHastaPeriodo(catalogo, historial, plan, indice),
  }
}

function cumpleEnContexto(x: Asignatura, ctx: ContextoPeriodo, overrides: OverridesPrerrequisitos): boolean {
  if (x.minCr != null && ctx.creditos.plan < x.minCr) return false
  if (x.minCrDisciplinar != null && ctx.creditos.disciplinar < x.minCrDisciplinar) return false
  return cumpleRequisitos(prerrequisitos(x, overrides), (p) => ctx.aprobado.has(p))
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
  return cumpleEnContexto(x, contextoPeriodo(catalogo, historial, plan, indice), overrides)
}

/** Art. 10 del Acuerdo 008 de 2008: mínimo de créditos por periodo en pregrado (el Consejo de Facultad puede autorizar menos). */
export const CREDITOS_MINIMOS_PERIODO = 10

export interface ResultadoValidacionPeriodo {
  /** Créditos totales del periodo (incluye 'LE' a 3 créditos c/u). */
  creditos: number
  /** Pasa del tope que fijó el usuario (preferencia propia: el reglamento no fija un máximo). */
  excedeTope: boolean
  /** Tiene algo inscrito pero menos de 10 créditos (art. 10: mínimo de pregrado, salvo autorización). */
  bajoMinimo: boolean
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
    const ctx = contextoPeriodo(catalogo, historial, plan, i)
    const invalidos = sem.c.filter((c) => {
      if (c === 'LE') return false
      const x = porCodigo(catalogo, c)
      return !x || !cumpleEnContexto(x, ctx, overrides)
    })
    return {
      creditos,
      excedeTope: creditos > maxCreditosPorPeriodo,
      bajoMinimo: sem.c.length > 0 && creditos < CREDITOS_MINIMOS_PERIODO,
      invalidos,
    }
  })
}

// ---------- ruta crítica (Malla, escenario "¿y si pierdo...?") ----------

/** Todos los prerrequisitos de `codigo`, directos e indirectos. */
export function ancestros(
  codigo: string,
  catalogo: Asignatura[],
  overrides: OverridesPrerrequisitos,
  visitados: Set<string> = new Set(),
): Set<string> {
  const x = porCodigo(catalogo, codigo)
  if (!x) return visitados
  for (const p of codigosPrerrequisito(x, overrides)) {
    if (!visitados.has(p)) {
      visitados.add(p)
      ancestros(p, catalogo, overrides, visitados)
    }
  }
  return visitados
}

/** Todo lo que depende de `codigo`, directa o indirectamente (perderla las atrasa a todas). */
export function descendientes(
  codigo: string,
  catalogo: Asignatura[],
  overrides: OverridesPrerrequisitos,
  visitados: Set<string> = new Set(),
): Set<string> {
  for (const y of catalogo) {
    if (codigosPrerrequisito(y, overrides).includes(codigo) && !visitados.has(y.c)) {
      visitados.add(y.c)
      descendientes(y.c, catalogo, overrides, visitados)
    }
  }
  return visitados
}

/** Niveles de la cadena de dependientes más larga detrás de `codigo` (cuántos semestres se corre si se pierde). */
export function profundidad(codigo: string, catalogo: Asignatura[], overrides: OverridesPrerrequisitos): number {
  const memo: Record<string, number> = {}
  const f = (c: string): number => {
    if (memo[c] != null) return memo[c]
    let m = 0
    for (const y of catalogo) {
      if (codigosPrerrequisito(y, overrides).includes(c)) m = Math.max(m, 1 + f(y.c))
    }
    memo[c] = m
    return m
  }
  return f(codigo)
}

// ---------- fechas ----------

/** Días de hoy a `fechaISO` ('YYYY-MM-DD'); negativo si ya pasó. `hoy` se recibe como parámetro para que la función sea pura. */
export function diasHasta(fechaISO: string, hoy: Date): number | null {
  if (!fechaISO) return null
  const objetivo = new Date(fechaISO + 'T12:00:00')
  const referencia = new Date(hoy)
  referencia.setHours(12, 0, 0, 0)
  return Math.round((objetivo.getTime() - referencia.getTime()) / 86400000)
}

/** La evaluación con fecha más cercana (hoy o después) de las asignaturas en curso, para el encabezado. */
export function proximaEvaluacion(
  catalogo: Asignatura[],
  historial: Historial,
  evaluacionesPorCodigo: Record<string, Evaluacion[]>,
  hoy: Date,
): { dias: number; texto: string } | null {
  let mejor: { dias: number; texto: string } | null = null
  for (const x of catalogo) {
    if (historial[x.c]?.e !== 'curso') continue
    for (const e of evaluacionesPorCodigo[x.c] ?? []) {
      if (e.g != null) continue
      const dias = diasHasta(e.f, hoy)
      if (dias == null || dias < 0) continue
      if (!mejor || dias < mejor.dias) mejor = { dias, texto: `${e.n || 'evaluación'} de ${x.n}${e.fuenteF === 'inferido' ? ' (fecha estimada)' : ''}` }
    }
  }
  return mejor
}

// ---------- planeador: autollenar y nombres de periodo ----------

/** '2026-1S' -> '2026-2S', '2026-2S' -> '2027-1S'. */
export function avanzarPeriodo(periodo: string): string {
  const m = periodo.match(/(\d{4})-(\d)/)
  if (!m) return periodo + '+'
  return m[2] === '1' ? `${m[1]}-2S` : `${Number(m[1]) + 1}-1S`
}

/** Último periodo que aparece en el historial (cualquier intento), o '' si no hay. */
export function periodoMasReciente(historial: Historial): string {
  const periodos = Object.values(historial)
    .flatMap((r) => intentos(r).map((i) => i.per))
    .filter(Boolean)
    .sort()
  return periodos[periodos.length - 1] ?? ''
}

/** Próximo periodo según el último periodo registrado en el historial (para el primer semestre nuevo del plan). */
export function siguientePeriodoDesdeHistorial(historial: Historial): string {
  return avanzarPeriodo(periodoMasReciente(historial) || '2026-2S')
}

/** Nombre para el siguiente semestre que se agregue al plan (botón "+ semestre"). */
export function siguienteNombrePeriodo(plan: SemestrePlan[], historial: Historial): string {
  return plan.length === 0
    ? siguientePeriodoDesdeHistorial(historial)
    : avanzarPeriodo(plan[plan.length - 1].n)
}

/**
 * Asignaturas que se podrían cursar en el periodo `indice` de `plan`: cumplen
 * prerrequisitos ahí (regla 12), no están planeadas en ningún otro periodo y
 * o nunca se han cursado (sin contar nivelación) o hay que repetirlas
 * (reprobadas/canceladas, nivelación incluida).
 */
export function candidatasParaPeriodo(
  catalogo: Asignatura[],
  historial: Historial,
  plan: SemestrePlan[],
  indice: number,
  overrides: OverridesPrerrequisitos,
): Asignatura[] {
  const yaPlaneado = new Set(plan.flatMap((s) => s.c))
  const ctx = contextoPeriodo(catalogo, historial, plan, indice)
  return catalogo.filter(
    (x) =>
      (historial[x.c] ? sePuedePlanear(historial[x.c], x) : x.s > 0) &&
      !yaPlaneado.has(x.c) &&
      cumpleEnContexto(x, ctx, overrides),
  )
}

/**
 * Arma un plan tentativo respetando prerrequisitos y el tope de créditos por
 * periodo: en cada periodo mete las candidatas disponibles (las que menos
 * atrasan primero) y completa con libre elección hasta cubrir los 36
 * créditos exigidos. Para de agregar periodos cuando ya no hay nada más que
 * planear o se alcanzaron los 180 créditos del plan.
 */
export function autoPlan(
  catalogo: Asignatura[],
  historial: Historial,
  overrides: OverridesPrerrequisitos,
  maxCreditosPorPeriodo: number,
): SemestrePlan[] {
  const plan: SemestrePlan[] = []
  // Las que más atrasan primero: se calcula una vez, no en cada comparación del sort.
  const atrasa = new Map(catalogo.map((x) => [x.c, descendientes(x.c, catalogo, overrides).size]))
  let guardia = 0
  while (guardia++ < 14) {
    const i = plan.length
    const nombre = siguienteNombrePeriodo(plan, historial)
    const candidatasPeriodo = candidatasParaPeriodo(catalogo, historial, plan, i, overrides).sort(
      (a, b) => a.s - b.s || atrasa.get(b.c)! - atrasa.get(a.c)!,
    )

    const creditosLE = creditosPorTipologia(catalogo, historial, plan).LE
    let leFaltan = EXIGIDOS.LE - (creditosLE.aprobados + creditosLE.enCurso + creditosLE.planeados)

    if (!candidatasPeriodo.length) {
      if (leFaltan <= 0) break
      const sem: SemestrePlan = { n: nombre, c: [] }
      let usados = 0
      while (usados + 3 <= maxCreditosPorPeriodo && leFaltan > 0) {
        sem.c.push('LE')
        usados += 3
        leFaltan -= 3
      }
      plan.push(sem)
      continue
    }

    const sem: SemestrePlan = { n: nombre, c: [] }
    let usados = 0
    for (const x of candidatasPeriodo) {
      if (usados + x.cr <= maxCreditosPorPeriodo) {
        sem.c.push(x.c)
        usados += x.cr
      }
    }
    while (usados + 3 <= maxCreditosPorPeriodo && leFaltan > 0) {
      sem.c.push('LE')
      usados += 3
      leFaltan -= 3
    }
    plan.push(sem)
    if (180 - creditosAcumuladosHastaPeriodo(catalogo, historial, plan, i + 1) <= 0) break
  }
  return plan
}

// ---------- PAPA final y gráfica ----------

/**
 * PAPA proyectado al final de un plan: lo real (aprobadas/reprobadas), lo en
 * curso (promedio de lo evaluado, o `notaSup` si no hay nada evaluado), y lo
 * planeado a `notaSup`. `overrideNotas` + `repetir` sirven para el escenario
 * "¿y si pierdo...?": simular una nota puntual y que esa asignatura se repita
 * (consume créditos dos veces) sin mutar nada.
 */
export function papaFinal(
  catalogo: Asignatura[],
  historial: Historial,
  plan: SemestrePlan[],
  notaSup: number,
  evaluacionesPorCodigo: Record<string, Evaluacion[]> = {},
  overrideNotas?: Record<string, number>,
  repetir: string[] = [],
): number | null {
  let suma = 0
  let creditos = 0
  for (const x of catalogo) {
    const d = historial[x.c]
    if (!d) continue
    for (const i of d.previos ?? []) {
      const g = notaDefinitiva(i)
      if (g != null) {
        suma += g * x.cr
        creditos += x.cr
      }
    }
    let g = notaDefinitiva(d)
    // El escenario solo cambia lo que aún no tiene nota: una definitiva cerrada no se simula.
    if (d.e === 'curso') {
      const resumen = resumenEvaluaciones(evaluacionesPorCodigo[x.c] ?? [])
      g = overrideNotas?.[x.c] ?? resumen.promedioEvaluado ?? notaSup
    }
    if (g == null) continue
    suma += g * x.cr
    creditos += x.cr
  }
  for (const sem of plan) {
    for (const codigo of sem.c) {
      const cr = codigo === 'LE' ? 3 : (porCodigo(catalogo, codigo)?.cr ?? 0)
      const g = overrideNotas?.[codigo] ?? notaSup
      suma += g * cr
      creditos += cr
    }
  }
  for (const codigo of repetir) {
    const cr = codigo === 'LE' ? 3 : (porCodigo(catalogo, codigo)?.cr ?? 0)
    suma += notaSup * cr
    creditos += cr
  }
  return creditos ? suma / creditos : null
}

export interface EscenarioSemestre {
  /** Asignaturas en curso que el escenario reprueba. */
  codigos: string[]
  creditos: number
  /** PAPA real hoy, y PAPA real si todo lo en curso se cierra con la nota del escenario. */
  papaReal: number | null
  papaRealSiReprueba: number | null
  /** PAPA al final del plan: con lo evaluado hasta ahora (base) vs. repitiendo todo lo reprobado a `notaSup`. */
  papaFinal: number | null
  papaFinalSiReprueba: number | null
  /** Margen de cupo hoy y si todo se reprueba (lo reprobado hay que volver a inscribirlo). */
  margen: number
  margenSiReprueba: number
}

/**
 * "¿Y si repruebo todo lo que estoy cursando?": cierra cada asignatura en
 * curso como reprobada con `notaReprobada` y compara PAPA y cupo contra el
 * escenario base. No muta nada. Las repetidas se asumen aprobadas a `notaSup`
 * al final del plan. Una de una sola oportunidad no se repite (no vuelve a
 * ser pendiente por inscribir, ver `resumenCupo`).
 */
export function escenarioReprobarEnCurso(
  catalogo: Asignatura[],
  historial: Historial,
  plan: SemestrePlan[],
  notaSup: number,
  evaluacionesPorCodigo: Record<string, Evaluacion[]>,
  notaReprobada: number,
  ajusteCupo = 0,
): EscenarioSemestre {
  const enCurso = catalogo.filter((x) => historial[x.c]?.e === 'curso')
  const simulado: Historial = { ...historial }
  for (const x of enCurso) {
    simulado[x.c] = registrarIntento(historial[x.c], { e: 'reprobada', g: notaReprobada, per: historial[x.c].per })!
  }
  const codigos = enCurso.map((x) => x.c)
  const repetibles = enCurso.filter((x) => !x.unicaVez).map((x) => x.c)
  return {
    codigos,
    creditos: enCurso.reduce((a, x) => a + x.cr, 0),
    papaReal: papa(catalogo, historial).papa,
    papaRealSiReprueba: papa(catalogo, simulado).papa,
    papaFinal: papaFinal(catalogo, historial, plan, notaSup, evaluacionesPorCodigo),
    papaFinalSiReprueba: papaFinal(catalogo, simulado, plan, notaSup, {}, undefined, repetibles),
    margen: resumenCupo(catalogo, historial, ajusteCupo).margen,
    margenSiReprueba: resumenCupo(catalogo, simulado, ajusteCupo).margen,
  }
}

export interface PuntoPapa {
  /** Nombre del periodo. */
  n: string
  v: number
  /** true = PAPA real de un periodo ya cerrado; false = proyección (en curso o plan). */
  real: boolean
}

/** Serie de puntos (PAPA acumulado por periodo, reales y proyectados) para la gráfica de Notas y PAPA. */
export function puntosGraficaPapa(
  catalogo: Asignatura[],
  historial: Historial,
  plan: SemestrePlan[],
  notaSup: number,
  evaluacionesPorCodigo: Record<string, Evaluacion[]> = {},
): PuntoPapa[] {
  const conNota: { per: string; g: number; cr: number }[] = []
  for (const x of catalogo) {
    for (const i of intentos(historial[x.c])) {
      const g = notaDefinitiva(i)
      if (g != null && i.per) conNota.push({ per: i.per, g, cr: x.cr })
    }
  }
  const periodos = [...new Set(conNota.map((d) => d.per))].sort()

  const puntos: PuntoPapa[] = []
  let suma = 0
  let creditos = 0
  for (const periodo of periodos) {
    for (const d of conNota) {
      if (d.per === periodo) {
        suma += d.g * d.cr
        creditos += d.cr
      }
    }
    puntos.push({ n: periodo, v: creditos ? suma / creditos : 0, real: true })
  }

  const enCurso = catalogo.filter((x) => historial[x.c]?.e === 'curso')
  if (enCurso.length) {
    const proyectadas = notasProyectadas(catalogo, historial, evaluacionesPorCodigo)
    let s2 = suma
    let w2 = creditos
    for (const x of enCurso) {
      const g = proyectadas[x.c] ?? notaSup
      s2 += g * x.cr
      w2 += x.cr
    }
    const periodo = enCurso.map((x) => historial[x.c]?.per).find(Boolean) ?? 'en curso'
    // Si el periodo abierto ya tiene asignaturas cerradas, sus notas reales ya están en la suma:
    // se reemplaza ese punto por uno solo proyectado, en vez de dos con la misma etiqueta.
    if (puntos[puntos.length - 1]?.n === periodo) puntos.pop()
    puntos.push({ n: periodo, v: w2 ? s2 / w2 : 0, real: false })
    suma = s2
    creditos = w2
  }

  for (const sem of plan) {
    if (!sem.c.length) continue
    for (const codigo of sem.c) {
      const cr = codigo === 'LE' ? 3 : (porCodigo(catalogo, codigo)?.cr ?? 0)
      suma += notaSup * cr
      creditos += cr
    }
    puntos.push({ n: sem.n, v: creditos ? suma / creditos : 0, real: false })
  }

  return puntos
}
