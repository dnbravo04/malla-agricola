import { useEffect, useState, type KeyboardEvent } from 'react'

/**
 * Estado local de un input que solo confirma el valor hacia arriba en blur
 * o Enter. Así el input nunca pierde el foco por un re-render del estado
 * global mientras se escribe (bug #1 del prototipo).
 */
export function useDraftValue<T>(valor: T, confirmar: (nuevo: T) => void) {
  const [borrador, setBorrador] = useState(valor)

  useEffect(() => {
    setBorrador(valor)
  }, [valor])

  function onBlur() {
    if (borrador !== valor) confirmar(borrador)
  }

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key === 'Enter') (e.target as HTMLElement).blur()
  }

  return { borrador, setBorrador, onBlur, onKeyDown }
}
