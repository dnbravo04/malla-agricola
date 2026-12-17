import type { ReactNode } from 'react'

/**
 * Hoja inferior en celular y panel anclado abajo (sticky) en escritorio:
 * así se ve sin hacer scroll aunque la materia tocada esté arriba de la
 * Malla. Solo clases responsivas (bug #4 del prototipo: nada de detección
 * de viewport en JS).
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
    <div className="fixed inset-x-0 bottom-0 z-20 max-h-[75vh] overflow-y-auto rounded-t-xl border-t border-linea bg-blanco p-4 shadow-lg lg:sticky lg:bottom-0 lg:z-20 lg:mt-4 lg:max-h-[50vh] lg:w-full lg:rounded-lg lg:border lg:p-4 lg:shadow-[0_-4px_16px_rgba(0,0,0,0.12)]">
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={onCerrar} className="text-sm text-tinta-2" aria-label="Cerrar">
          Cerrar ✕
        </button>
      </div>
      {children}
    </div>
  )
}
