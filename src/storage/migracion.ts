import { getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import {
  CATALOGO_INICIAL,
  CONFIG_INICIAL,
  HISTORIAL_INICIAL,
  PLAN_INICIAL,
  SEMESTRE_INICIAL,
  type CatalogoDoc,
  type ConfigDoc,
  type PlanDoc,
  type SemestreDoc,
} from '../domain/documentos'
import type { Historial } from '../domain/types'
import { envolver, referenciaDoc } from './useFirestoreState'
import { leerDocumento } from './idb'

export interface DatosLocales {
  config: ConfigDoc
  historial: Historial
  semestre: SemestreDoc
  plan: PlanDoc
  catalogo: CatalogoDoc
}

/** true si hay algo que valga la pena ofrecer subir — no solo el estado inicial vacío de un invitado que nunca tocó nada. */
export function hayDatosLocalesParaMigrar(datos: DatosLocales): boolean {
  return (
    Object.keys(datos.historial).length > 0 ||
    datos.plan.plan.length > 0 ||
    datos.catalogo.custom.length > 0 ||
    Object.keys(datos.semestre.evals).length > 0 ||
    datos.semestre.horario.length > 0
  )
}

export async function leerDatosLocales(): Promise<DatosLocales> {
  const [config, historial, semestre, plan, catalogo] = await Promise.all([
    leerDocumento<ConfigDoc>('config'),
    leerDocumento<Historial>('historial'),
    leerDocumento<SemestreDoc>('semestre'),
    leerDocumento<PlanDoc>('plan'),
    leerDocumento<CatalogoDoc>('catalogo'),
  ])
  return {
    config: config ?? CONFIG_INICIAL,
    historial: historial ?? HISTORIAL_INICIAL,
    semestre: semestre ?? SEMESTRE_INICIAL,
    plan: plan ?? PLAN_INICIAL,
    catalogo: catalogo ?? CATALOGO_INICIAL,
  }
}

/** Si ya hay historial en la nube para este usuario, subir el local lo sobrescribiría — hay que advertir antes. */
export async function remotoTieneDatos(uid: string): Promise<boolean> {
  const snap = await getDoc(referenciaDoc(uid, 'historial'))
  const datos = snap.data()
  return !!datos?.est && Object.keys(datos.est).length > 0
}

export async function migrarDatosLocales(uid: string, datos: DatosLocales): Promise<void> {
  const marca = { actualizadoEn: serverTimestamp() }
  await Promise.all([
    setDoc(referenciaDoc(uid, 'config'), { ...datos.config, ...marca }, { merge: true }),
    setDoc(referenciaDoc(uid, 'historial'), { ...envolver('historial', datos.historial), ...marca }),
    setDoc(referenciaDoc(uid, 'semestre'), { ...datos.semestre, ...marca }),
    setDoc(referenciaDoc(uid, 'plan'), { ...datos.plan, ...marca }),
    setDoc(referenciaDoc(uid, 'catalogo'), { ...datos.catalogo, ...marca }),
  ])
}
