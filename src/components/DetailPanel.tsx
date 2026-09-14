import type { ReactNode } from 'react'

/**
 * Panel lateral en escritorio, hoja inferior en celular — mismo componente,
 * solo clases responsivas (bug #4 del prototipo: nada de detección de
 * viewport en JS).
 */
export function DetailPanel({
  abierto,
  onCerrar,
  children,
}: {
  abierto: boolean
  onCerrar: () => void
  children: ReactNode
}) {
  if (!abierto) return null
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 max-h-[75vh] overflow-y-auto rounded-t-xl border-t border-linea bg-blanco p-4 shadow-lg lg:static lg:z-auto lg:mt-4 lg:max-h-none lg:w-full lg:rounded-lg lg:border lg:p-4 lg:shadow-none">
      <div className="mb-2 flex justify-end lg:hidden">
        <button type="button" onClick={onCerrar} className="text-sm text-tinta-2" aria-label="Cerrar">
          Cerrar ✕
        </button>
      </div>
      {children}
    </div>
  )
}
