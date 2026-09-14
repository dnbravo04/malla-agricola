import type { EstadoGuardado } from './usePersistedState'
import { usePersistedState } from './usePersistedState'
import { useFirestoreState, type ClaveSeccion } from './useFirestoreState'

/**
 * Invitado (`uid` null) -> IndexedDB local. Logueado -> Firestore. Se llaman
 * los dos hooks siempre (nunca condicionalmente) para no romper las reglas
 * de hooks; el que no aplica simplemente no se usa — el de IndexedDB, además,
 * se queda "tibio" con los datos locales, útil para el banner de migración.
 */
export function useSectionState<T extends object>(
  clave: ClaveSeccion,
  valorInicial: T,
  uid: string | null,
): [T, (actualizar: T | ((anterior: T) => T)) => void, EstadoGuardado] {
  const local = usePersistedState<T>(clave, valorInicial)
  const remoto = useFirestoreState<T>(uid, clave, valorInicial)
  return uid ? remoto : local
}
