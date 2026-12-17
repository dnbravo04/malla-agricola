import { useEffect, useRef } from 'react'

const TABS = [
  { id: 'malla', etiqueta: 'Malla' },
  { id: 'semestre', etiqueta: 'Semestre en curso' },
  { id: 'plan', etiqueta: 'Planeador' },
  { id: 'notas', etiqueta: 'Notas y PAPA' },
  { id: 'horario', etiqueta: 'Horario y fechas' },
  { id: 'opt', etiqueta: 'Optativas' },
  { id: 'ajustes', etiqueta: 'Ajustes' },
] as const

export type TabId = (typeof TABS)[number]['id']

/** Una sola fila que se desliza de lado (en móvil eran tres filas), pegada arriba al hacer scroll. */
export function Tabs({ activa, onCambiar }: { activa: TabId; onCambiar: (id: TabId) => void }) {
  const refActiva = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    refActiva.current?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [activa])
  return (
    <nav
      className="sticky top-0 z-20 -mx-4 mb-4 mt-3 flex gap-1.5 overflow-x-auto bg-papel/95 px-4 py-2 backdrop-blur [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="tablist"
      aria-label="Secciones"
    >
      {TABS.map((t) => (
        <button
          key={t.id}
          ref={activa === t.id ? refActiva : undefined}
          type="button"
          role="tab"
          aria-selected={activa === t.id}
          onClick={() => onCambiar(t.id)}
          className={`shrink-0 rounded-full border px-4 py-2 text-sm ${
            activa === t.id ? 'border-tinta bg-tinta text-papel' : 'border-linea text-tinta-2 hover:border-tinta-2 hover:text-tinta'
          }`}
        >
          {t.etiqueta}
        </button>
      ))}
    </nav>
  )
}
