import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { guardarDocumento, leerDocumento } from './idb'
import { hayDatosLocalesParaMigrar, type DatosLocales } from './migracion'

/** Cuántos respaldos se conservan: el más nuevo desplaza al más viejo. */
export const MAX_RESPALDOS = 5

/** Copia completa de los 5 documentos, con la fecha en que se tomó. */
export interface Respaldo {
  /** Identificador estable (invitado: la fecha; con sesión: el id del documento). */
  id: string
  fecha: string
  datos: DatosLocales
}

const CLAVE_LOCAL = 'respaldos'

/** JSON ida y vuelta: quita los `undefined` (Firestore los rechaza) y desacopla la copia del estado vivo. */
function limpio(datos: DatosLocales): DatosLocales {
  return JSON.parse(JSON.stringify(datos)) as DatosLocales
}

function coleccion(uid: string) {
  return collection(db!, 'usuarios', uid, 'respaldos')
}

/**
 * Guarda el estado actual antes de una operación que lo sobrescribe (Borrar
 * todo, Cargar JSON, restaurar, subir los datos de invitado). Con sesión va a
 * `usuarios/{uid}/respaldos/{id}`; como invitado, a IndexedDB. Se conservan los
 * últimos `MAX_RESPALDOS`. En Firestore no se espera la confirmación del
 * servidor (sin conexión quedaría colgado): la escritura queda en cola antes
 * que las que vienen después, y la poda de los viejos se hace aparte. No se guarda
 * un respaldo de un estado vacío.
 */
export async function guardarRespaldo(uid: string | null, datos: DatosLocales): Promise<void> {
  // Un estado vacío no hay nada que proteger, y varios seguidos desplazarían al último respaldo con datos.
  if (!hayDatosLocalesParaMigrar(datos)) return
  const fecha = new Date().toISOString()
  const copia = limpio(datos)
  if (uid) {
    setDoc(doc(coleccion(uid), fecha), { fecha, datos: copia })
      .then(() => podar(uid))
      .catch(() => {})
    return
  }
  const previos = (await leerDocumento<Respaldo[]>(CLAVE_LOCAL)) ?? []
  await guardarDocumento(CLAVE_LOCAL, [{ id: fecha, fecha, datos: copia }, ...previos].slice(0, MAX_RESPALDOS))
}

/** Borra los respaldos que pasen del máximo (los más viejos). Mejor esfuerzo: si falla, se poda la próxima vez. */
async function podar(uid: string): Promise<void> {
  const snap = await getDocs(query(coleccion(uid), orderBy('fecha', 'desc'), limit(MAX_RESPALDOS + 10)))
  await Promise.all(snap.docs.slice(MAX_RESPALDOS).map((d) => deleteDoc(d.ref)))
}

/** Los respaldos guardados, del más nuevo al más viejo. */
export async function listarRespaldos(uid: string | null): Promise<Respaldo[]> {
  if (uid) {
    const snap = await getDocs(query(coleccion(uid), orderBy('fecha', 'desc'), limit(MAX_RESPALDOS)))
    return snap.docs.map((d) => ({ id: d.id, fecha: d.data().fecha as string, datos: d.data().datos as DatosLocales }))
  }
  return (await leerDocumento<Respaldo[]>(CLAVE_LOCAL)) ?? []
}
