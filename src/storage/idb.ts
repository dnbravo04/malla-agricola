import { clear, createStore, get, set } from 'idb-keyval'

const tienda = createStore('malla-agricola', 'documentos')

export function leerDocumento<T>(clave: string): Promise<T | undefined> {
  return get<T>(clave, tienda)
}

export function guardarDocumento<T>(clave: string, valor: T): Promise<void> {
  return set(clave, valor, tienda)
}

/** Borra los 5 documentos locales de invitado. No toca Firestore — solo lo usa quien confirma explícitamente en Ajustes. */
export function borrarDatosLocales(): Promise<void> {
  return clear(tienda)
}
