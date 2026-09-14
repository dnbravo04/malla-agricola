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
}

export interface SemestreDoc {
  evals: Record<string, Evaluacion[]>
  asist: Record<string, Asistencia>
  horario: BloqueHorario[]
}

export interface PlanDoc {
  plan: SemestrePlan[]
  sim: { c: string; g: number }
}

export interface CatalogoDoc {
  custom: Asignatura[]
  pre: OverridesPrerrequisitos
}

export const CONFIG_INICIAL: ConfigDoc = { metaPapa: 4.3, maxCr: 18, notaSup: 4.0, cupo: 205, adic: 0, disp: 0 }
export const HISTORIAL_INICIAL: Historial = {}
export const SEMESTRE_INICIAL: SemestreDoc = { evals: {}, asist: {}, horario: [] }
export const PLAN_INICIAL: PlanDoc = { plan: [], sim: { c: '', g: 2.5 } }
export const CATALOGO_INICIAL: CatalogoDoc = { custom: [], pre: {} }
