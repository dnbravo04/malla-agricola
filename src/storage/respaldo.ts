import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { guardarDocumento, leerDocumento } from './idb'
import type { DatosLocales } from './migracion'

/** Copia completa de los 5 documentos, con la fecha en que se tomó. */
export interface Respaldo {
  fecha: string
  datos: DatosLocales
}

const CLAVE = 'respaldo'

/** JSON ida y vuelta: quita los `undefined` (Firestore los rechaza) y desacopla la copia del estado vivo. */
function limpio(datos: DatosLocales): DatosLocales {
  return JSON.parse(JSON.stringify(datos)) as DatosLocales
}

/**
 * Guarda el estado actual antes de una operación que lo sobrescribe (Borrar
 * todo, Cargar JSON, subir los datos de invitado). Con sesión va a
 * `usuarios/{uid}/datos/respaldo`; como invitado, a IndexedDB. Hay un solo
 * respaldo: el más reciente reemplaza al anterior. En Firestore no se espera
 * la confirmación del servidor (sin conexión quedaría colgado): la escritura
 * queda en cola antes que las que vienen después.
 */
export async function guardarRespaldo(uid: string | null, datos: DatosLocales): Promise<void> {
  const respaldo: Respaldo = { fecha: new Date().toISOString(), datos: limpio(datos) }
  if (uid) {
    setDoc(doc(db!, 'usuarios', uid, 'datos', CLAVE), respaldo).catch(() => {})
    return
  }
  await guardarDocumento(CLAVE, respaldo)
}

export async function leerRespaldo(uid: string | null): Promise<Respaldo | undefined> {
  if (uid) {
    const snap = await getDoc(doc(db!, 'usuarios', uid, 'datos', CLAVE))
    return snap.exists() ? (snap.data() as Respaldo) : undefined
  }
  return leerDocumento<Respaldo>(CLAVE)
}
