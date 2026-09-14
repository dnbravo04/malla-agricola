import { createStore, get, set } from 'idb-keyval'

const tienda = createStore('malla-agricola', 'documentos')

export function leerDocumento<T>(clave: string): Promise<T | undefined> {
  return get<T>(clave, tienda)
}

export function guardarDocumento<T>(clave: string, valor: T): Promise<void> {
  return set(clave, valor, tienda)
}
