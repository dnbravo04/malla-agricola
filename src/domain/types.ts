/** Componente/tipología del plan de estudios (Acuerdo 30 de 2016). */
export type Componente = 'FO' | 'FOpt' | 'DO' | 'DOpt' | 'LE' | 'TG' | 'NIV'

/**
 * Un dato es 'confirmado' cuando sale del SIA o de un programa de asignatura
 * verificado; 'inferido' cuando se reconstruyó de la estructura estándar del
 * plan (el diagrama de flujo del PDF, la malla sugerida) y puede estar mal.
 * Nunca se muestra un dato inferido como si fuera confirmado — ver CLAUDE.md.
 */
export type Fuente = 'confirmado' | 'inferido'

/**
 * De dónde sale un prerrequisito: 'norma' (Acuerdo 030 de 2016, verificado
 * contra el texto pero no contra el SIA), 'sia' (lo editó el usuario en
 * Ajustes, se asume que lo revisó contra su SIA) o 'inferido' (asignatura
 * agregada a mano, sin verificar). Solo 'sia' es 'confirmado' en sentido
 * estricto: la norma puede diferir de lo que el SIA exige en la práctica.
 */
export type FuentePrerrequisito = 'norma' | 'sia' | 'inferido'

export interface Asignatura {
  /** Código SIA. Para materias sin código real (plantillas de optativa) se usa un slug tipo 'OPT-FIS'. */
  c: string
  /** Nombre. */
  n: string
  /** Créditos. */
  cr: number
  /** Componente/tipología. */
  k: Componente
  /** Semestre sugerido en la malla (1-10; 0 = nivelación). */
  s: number
  /**
   * Códigos de los prerrequisitos (de matrícula). 'A|B' = basta con A o con B.
   * Los del catálogo base salen del Acuerdo 030 de 2016 ('norma'); los de
   * asignaturas agregadas por el usuario, 'inferido'; un override en Ajustes
   * es 'sia' (ver `fuentePrerrequisitos` en `logic.ts`).
   */
  p: string[]
  /** Créditos aprobados del plan (180, sin nivelación) para poder inscribirla. Para asignaturas agregadas a mano. */
  minCr?: number
  /** Créditos disciplinares aprobados (DO + DOpt + TG) para poder inscribirla (Electrotecnia, Taller, Trabajo de grado). */
  minCrDisciplinar?: number
  /**
   * Se cursa una sola vez: si se reprueba, la nota queda (cuenta en el PAPA y
   * en el cupo), no se vuelve a planear y no bloquea lo que la tiene de
   * prerrequisito (Matemáticas básicas).
   */
  unicaVez?: boolean
  /** Nota aclaratoria para el usuario (p. ej. umbral estimado, única oportunidad). */
  nota?: string
  /** Es una plantilla de optativa (el detalle real de opciones vive en OPTATIVAS). */
  opt?: boolean
  /** Agregada por el usuario en Ajustes (no viene del catálogo base). */
  custom?: boolean
}

/** Una vez que se cursó (o se está cursando) una asignatura. */
export interface Intento {
  e: 'aprobada' | 'reprobada' | 'curso' | 'cancelada'
  /** Nota final 0.0–5.0. null si fue aprobada por validación/suficiencia. */
  g: number | null
  /** Periodo, formato '2026-1S' / '2026-2S'. */
  per: string
  /** Aprobada por validación por suficiencia (sin nota, no entra al PAPA). */
  val?: boolean
  /** Cancelada sin descontar cupo: antes de terminar la 2.ª semana o con autorización excepcional (art. 16). */
  sinDescuento?: boolean
}

/**
 * Estado registrado de una asignatura: el intento más reciente, más los
 * intentos cerrados anteriores en `previos` (del más viejo al más nuevo).
 * El PAPA usa todos (art. 42); el promedio académico solo el último (art. 41).
 */
export interface Registro extends Intento {
  previos?: Intento[]
}

/** Historial completo del estudiante: código de asignatura -> registro. */
export type Historial = Record<string, Registro>

export interface Evaluacion {
  n: string
  /** Peso porcentual (0-100). */
  w: number | null
  /** Nota 0.0-5.0, o null si aún no se califica. */
  g: number | null
  /** Fecha ISO 'YYYY-MM-DD', o '' si no se conoce. */
  f: string
  /** Origen de `f`. Las fechas de fuente 'inferido' están estimadas por semana del calendario, no confirmadas. */
  fuenteF: Fuente
}

/** Una falta puntual, con fecha — para poder reclamarle al profesor si hay una discrepancia. */
export interface Falta {
  /** Fecha ISO 'YYYY-MM-DD'. */
  fecha: string
  nota?: string
}

export interface Asistencia {
  /** Sesiones totales del semestre. */
  tot: number
  /**
   * Tope de faltas permitido, como porcentaje de `tot`. Lo fija el programa de
   * cada asignatura (Acuerdo 008, art. 22); 20 es solo el valor por defecto.
   */
  lim: number
  /** Faltas registradas, cada una con su fecha. El conteo es `faltas.length`. */
  faltas: Falta[]
  nota?: string
}

export interface BloqueHorario {
  c: string
  /** Día de la semana, o '' si no se conoce (ver `fuenteD`). */
  d: string
  /** Origen de `d`. Las horas/grupo/salón salen del PDF del SIA; los días casi siempre no. */
  fuenteD: Fuente
  /** Hora inicio 'HH:MM'. */
  i: string
  /** Hora fin 'HH:MM'. */
  f: string
  a?: string
}

export interface SemestrePlan {
  /** Nombre del periodo, p. ej. '2027-1S'. */
  n: string
  /** Códigos de las asignaturas planeadas ('LE' = cupo de libre elección sin definir). */
  c: string[]
}

export type EstadoAsignatura = 'aprobada' | 'reprobada' | 'curso' | 'cancelada' | 'disponible' | 'bloqueada'

export interface OpcionOptativa {
  c: string
  n: string
  cr: number
  rec?: string
}

export interface GrupoOptativas {
  /** Código de la plantilla que reemplaza (p. ej. 'OPT-FIS'). */
  slot: string
  t: string
  l: OpcionOptativa[]
}
