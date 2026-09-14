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

export function Tabs({ activa, onCambiar }: { activa: TabId; onCambiar: (id: TabId) => void }) {
  return (
    <nav className="mb-4 mt-3 flex flex-wrap gap-1" role="tablist" aria-label="Secciones">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={activa === t.id}
          onClick={() => onCambiar(t.id)}
          className={`rounded-full border px-3.5 py-1.5 text-sm ${
            activa === t.id ? 'border-tinta bg-tinta text-papel' : 'border-linea text-tinta-2'
          }`}
        >
          {t.etiqueta}
        </button>
      ))}
    </nav>
  )
}
