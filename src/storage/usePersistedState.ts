import { useEffect, useRef, useState } from 'react'
import { guardarDocumento, leerDocumento } from './idb'

/**
 * `sincronizado` y `sin_conexion` solo los produce `useFirestoreState` (Hito
 * 2) — este hook local no depende de red, así que se queda en `guardado`.
 */
export type EstadoGuardado = 'cargando' | 'guardando' | 'guardado' | 'sincronizado' | 'sin_conexion' | 'error'

const DEBOUNCE_MS = 600

/**
 * Estado respaldado en IndexedDB bajo `clave`, con escritura debounced (no
 * se escribe en cada tecla). La UI nunca espera al disco: `set` actualiza en
 * memoria al instante y programa el guardado.
 */
export function usePersistedState<T extends object>(
  clave: string,
  valorInicial: T,
): [T, (actualizar: T | ((anterior: T) => T)) => void, EstadoGuardado] {
  const [valor, setValor] = useState<T>(valorInicial)
  const [estado, setEstado] = useState<EstadoGuardado>('cargando')
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>()
  // Si el usuario ya escribió antes de que termine de cargar, no se le pisa con lo que había en disco.
  const escritoRef = useRef(false)

  useEffect(() => {
    let cancelado = false
    leerDocumento<T>(clave)
      .then((guardado) => {
        if (cancelado || escritoRef.current) return
        // Combina con el valor inicial: si el documento guardado es de antes de que se agregara un
        // campo nuevo al tipo (como pasó con snapshotsPapa en Hito 3), no llega undefined y truena.
        if (guardado !== undefined) setValor({ ...valorInicial, ...guardado })
        setEstado('guardado')
      })
      .catch(() => {
        if (!cancelado) setEstado('error')
      })
    return () => {
      cancelado = true
    }
    // valorInicial: se espera una referencia estable (una constante *_INICIAL de domain/documentos.ts), no un literal nuevo cada render.
  }, [clave, valorInicial])

  function actualizar(siguiente: T | ((anterior: T) => T)) {
    escritoRef.current = true
    setValor((anterior) => {
      const nuevo = typeof siguiente === 'function' ? (siguiente as (a: T) => T)(anterior) : siguiente
      clearTimeout(timeoutRef.current)
      setEstado('guardando')
      timeoutRef.current = setTimeout(() => {
        guardarDocumento(clave, nuevo)
          .then(() => setEstado('guardado'))
          .catch(() => setEstado('error'))
      }, DEBOUNCE_MS)
      return nuevo
    })
  }

  return [valor, actualizar, estado]
}
