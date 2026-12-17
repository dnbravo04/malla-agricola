import type { OverridesPrerrequisitos } from './logic'
import type { Asignatura, Asistencia, BloqueHorario, Evaluacion, Historial, SemestrePlan } from './types'

/**
 * Forma de los 5 documentos que se guardan (IndexedDB en Hito 1,
 * `usuarios/{uid}/...` en Firestore desde Hito 2 — ver el pedido original).
 * Se separan para que editar notas desde el celular no pise el plan que se
 * dejó en el computador.
 */
export interface ConfigDoc {
  metaPapa: number
  maxCr: number
  notaSup: number
  cupo: number
  adic: number
  disp: number
  /**
   * Diferencia (en créditos) entre el margen que calcula la app y el real,
   * para calibrarlo contra el SIA. Opcional: 0 si no se ha tocado.
   */
  ajusteCupo?: number
  /** El usuario ya comparó el margen con su SIA: solo entonces el aviso del art. 44 num. 4 es rojo. */
  cupoCalibrado?: boolean
}

/** Lo que tenía una asignatura en Semestre en curso cuando se cerró el periodo. */
export interface ArchivoAsignatura {
  evals: Evaluacion[]
  asist?: Asistencia
  horario: BloqueHorario[]
}

export interface SemestreDoc {
  evals: Record<string, Evaluacion[]>
  asist: Record<string, Asistencia>
  horario: BloqueHorario[]
  /**
   * Semestres cerrados: periodo -> código -> lo que había. Opcional (los
   * documentos viejos no lo tienen). Así, al repetir una asignatura, no
   * reaparecen las evaluaciones del intento anterior.
   */
  archivo?: Record<string, Record<string, ArchivoAsignatura>>
}

/** Foto fija del PAPA real al cerrar un periodo — no se recalcula después aunque se editen notas viejas (regla de Hito 3). */
export interface SnapshotPapa {
  periodo: string
  papa: number
  creditos: number
  /** Fecha ISO 'YYYY-MM-DD' en la que se cerró el periodo (no la del periodo académico, sino cuándo se tomó la foto). */
  fecha: string
}

export interface PlanDoc {
  plan: SemestrePlan[]
  sim: { c: string; g: number }
  snapshotsPapa: SnapshotPapa[]
}

export interface CatalogoDoc {
  custom: Asignatura[]
  pre: OverridesPrerrequisitos
}

export const CONFIG_INICIAL: ConfigDoc = { metaPapa: 4.3, maxCr: 18, notaSup: 4.0, cupo: 205, adic: 0, disp: 0 }
export const HISTORIAL_INICIAL: Historial = {}
export const SEMESTRE_INICIAL: SemestreDoc = { evals: {}, asist: {}, horario: [] }
export const PLAN_INICIAL: PlanDoc = { plan: [], sim: { c: '', g: 2.5 }, snapshotsPapa: [] }
export const CATALOGO_INICIAL: CatalogoDoc = { custom: [], pre: {} }
