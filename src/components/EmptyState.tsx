import type { ReactNode } from 'react'

/** Invita a la acción en vez de regañar (bug #5 del prototipo: nada de "los porcentajes suman 0%" en rojo). */
export function EmptyState({
  titulo,
  children,
  accion,
}: {
  titulo: string
  children?: ReactNode
  accion?: ReactNode
}) {
  return (
    <div className="rounded-lg border border-dashed border-linea bg-blanco p-4 text-sm text-tinta-2">
      <p className="font-medium text-tinta">{titulo}</p>
      {children && <div className="mt-1">{children}</div>}
      {accion && <div className="mt-3">{accion}</div>}
    </div>
  )
}
