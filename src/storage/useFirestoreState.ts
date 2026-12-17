import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type DocumentData,
  type DocumentReference,
} from 'firebase/firestore'
import { useEffect, useRef, useState } from 'react'
import { db } from '../lib/firebase'
import type { EstadoGuardado } from './usePersistedState'

const DEBOUNCE_MS = 600

export type ClaveSeccion = 'config' | 'historial' | 'semestre' | 'plan' | 'catalogo'

/** `uid` no nulo solo existe cuando Firebase sí quedó configurado (ver AuthContext.tsx), así que `db` ya está listo acá. */
export function referenciaDoc(uid: string, clave: ClaveSeccion): DocumentReference<DocumentData> {
  return clave === 'config' ? doc(db!, 'usuarios', uid) : doc(db!, 'usuarios', uid, 'datos', clave)
}

/**
 * `historial` es un mapa dinámico por código de asignatura, así que en
 * Firestore va envuelto bajo `est` (como pide el pedido original) para no
 * mezclar códigos de asignatura con `actualizadoEn` al mismo nivel. Las
 * demás secciones tienen campos fijos (evals/asist/horario, etc.) y van
 * directo en el documento.
 */
export function envolver<T>(clave: ClaveSeccion, valor: T): DocumentData {
  return clave === 'historial' ? { est: valor } : (valor as DocumentData)
}
function desenvolver<T>(clave: ClaveSeccion, datos: DocumentData): T {
  return (clave === 'historial' ? (datos.est ?? {}) : datos) as T
}

/**
 * Estado respaldado en Firestore (`usuarios/{uid}` para 'config',
 * `usuarios/{uid}/datos/{clave}` para el resto), en tiempo real vía
 * `onSnapshot` y con el mismo debounce de 600 ms que la versión local. Si
 * `uid` es null no suscribe ni escribe nada — `useSectionState` es quien
 * decide si el resultado de este hook se usa o no (modo invitado usa
 * `usePersistedState` en su lugar).
 */
export function useFirestoreState<T extends object>(
  uid: string | null,
  clave: ClaveSeccion,
  valorInicial: T,
): [T, (actualizar: T | ((anterior: T) => T)) => void, EstadoGuardado] {
  const [valor, setValor] = useState<T>(valorInicial)
  const [estado, setEstado] = useState<EstadoGuardado>('cargando')
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>()
  // Bloquea un snapshot remoto mientras hay una escritura local pendiente (no se pisa lo que se acaba de escribir).
  const pendienteRef = useRef(false)

  useEffect(() => {
    pendienteRef.current = false
    if (!uid) {
      setValor(valorInicial)
      setEstado('cargando')
      return
    }
    setEstado('cargando')
    return onSnapshot(
      referenciaDoc(uid, clave),
      { includeMetadataChanges: true },
      (snap) => {
        if (!pendienteRef.current) {
          const datos = snap.data()
          if (datos) {
            // Reemplaza por completo (no mezcla con lo anterior): el snapshot ya trae el documento entero,
            // y mezclar con `anterior` dejaría códigos borrados en remoto pegados localmente.
            const recibido = desenvolver<Partial<T>>(clave, datos)
            setValor({ ...valorInicial, ...recibido })
          }
        }
        setEstado(snap.metadata.fromCache && !navigator.onLine ? 'sin_conexion' : 'sincronizado')
      },
      () => setEstado('error'),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, clave])

  function actualizar(siguiente: T | ((anterior: T) => T)) {
    if (!uid) return
    pendienteRef.current = true
    setValor((anterior) => {
      const nuevo = typeof siguiente === 'function' ? (siguiente as (a: T) => T)(anterior) : siguiente
      clearTimeout(timeoutRef.current)
      setEstado(navigator.onLine ? 'guardando' : 'sin_conexion')
      timeoutRef.current = setTimeout(() => {
        const cuerpo = { ...envolver(clave, nuevo), actualizadoEn: serverTimestamp() }
        // 'config' comparte documento con el perfil (displayName/email/creadoEn de AuthContext.tsx) y necesita
        // merge para no borrarlo. Los otros 4 documentos son solo de esta app: se reemplazan enteros, porque
        // Firestore con merge:true fusiona mapas anidados campo a campo y nunca borra una clave que ya no está
        // (un código de asignatura eliminado localmente reaparecería solo).
        // setDoc valida el cuerpo de forma síncrona: si lanza aquí, sin el try el bloqueo de snapshots quedaría puesto para siempre.
        let escritura: Promise<void>
        try {
          escritura = clave === 'config' ? setDoc(referenciaDoc(uid, clave), cuerpo, { merge: true }) : setDoc(referenciaDoc(uid, clave), cuerpo)
        } catch (e) {
          escritura = Promise.reject(e)
        }
        escritura
          .then(() => setEstado('sincronizado'))
          .catch(() => setEstado('error'))
          .finally(() => {
            pendienteRef.current = false
          })
      }, DEBOUNCE_MS)
      return nuevo
    })
  }

  return [valor, actualizar, estado]
}
