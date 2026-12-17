import { useEffect, useRef, useState } from 'react'
import { Icono, type NombreIcono } from './Icono'

export const SECCIONES = [
  { id: 'inicio', etiqueta: 'Inicio', icono: 'inicio' },
  { id: 'malla', etiqueta: 'Malla', icono: 'malla' },
  { id: 'semestre', etiqueta: 'Semestre en curso', icono: 'semestre' },
  { id: 'notas', etiqueta: 'Notas y PAPA', icono: 'notas' },
  { id: 'plan', etiqueta: 'Planeador', icono: 'plan' },
  { id: 'horario', etiqueta: 'Horario y fechas', icono: 'horario' },
  { id: 'opt', etiqueta: 'Optativas', icono: 'opt' },
  { id: 'ajustes', etiqueta: 'Ajustes', icono: 'ajustes' },
] as const satisfies readonly { id: string; etiqueta: string; icono: NombreIcono }[]

export type TabId = (typeof SECCIONES)[number]['id']

/** Las cuatro de la barra inferior en móvil; el resto cuelga de «Más». */
const PRINCIPALES: TabId[] = ['inicio', 'malla', 'semestre', 'notas']

/** Barra lateral en escritorio (lg+): todas las secciones con su icono. */
export function BarraLateral({ activa, onCambiar, pie }: { activa: TabId; onCambiar: (id: TabId) => void; pie?: React.ReactNode }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-linea bg-blanco px-3 py-5 lg:flex">
      <div className="mb-6 px-3">
        <p className="text-lg font-bold leading-tight">Ingeniería Agrícola</p>
        <p className="text-xs text-tinta-2">UNAL Bogotá · plan 2016</p>
      </div>
      <nav className="flex flex-col gap-1" aria-label="Secciones">
        {SECCIONES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-current={activa === s.id ? 'page' : undefined}
            onClick={() => onCambiar(s.id)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium ${
              activa === s.id ? 'bg-riego-2 text-riego' : 'text-tinta-2 hover:bg-papel-2 hover:text-tinta'
            }`}
          >
            <Icono nombre={s.icono} />
            {s.etiqueta}
          </button>
        ))}
      </nav>
      <div className="mt-auto px-1 pt-4">{pie}</div>
    </aside>
  )
}

/** Barra inferior en móvil: 5 destinos como máximo (Inicio, Malla, Semestre, Notas y Más). */
export function BarraInferior({ activa, onCambiar }: { activa: TabId; onCambiar: (id: TabId) => void }) {
  const [abierto, setAbierto] = useState(false)
  const botonMas = useRef<HTMLButtonElement>(null)
  const enMas = !PRINCIPALES.includes(activa)

  useEffect(() => {
    if (!abierto) return
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false)
        botonMas.current?.focus()
      }
    }
    window.addEventListener('keydown', alTecla)
    return () => window.removeEventListener('keydown', alTecla)
  }, [abierto])

  const clase = (on: boolean) =>
    `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${on ? 'text-riego' : 'text-tinta-2'}`

  return (
    <>
      {abierto && (
        <div className="fixed inset-0 z-30 lg:hidden" onClick={() => setAbierto(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <div
            role="dialog"
            aria-label="Más secciones"
            onClick={(e) => e.stopPropagation()}
            className="hoja-entrada absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-linea bg-blanco p-4 pb-24"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-linea" />
            <div className="grid grid-cols-2 gap-2">
              {SECCIONES.filter((s) => !PRINCIPALES.includes(s.id)).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onCambiar(s.id)
                    setAbierto(false)
                  }}
                  className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium ${
                    activa === s.id ? 'border-riego bg-riego-2 text-riego' : 'border-linea text-tinta'
                  }`}
                >
                  <Icono nombre={s.icono} />
                  {s.etiqueta}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-linea bg-blanco/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {PRINCIPALES.map((id) => {
          const s = SECCIONES.find((x) => x.id === id)!
          const on = activa === id && !abierto
          return (
            <button key={id} type="button" aria-current={on ? 'page' : undefined} onClick={() => { setAbierto(false); onCambiar(id) }} className={clase(on)}>
              <span className={`flex h-7 w-12 items-center justify-center rounded-full ${on ? 'bg-riego-2' : ''}`}>
                <Icono nombre={s.icono} />
              </span>
              {s.etiqueta.split(' ')[0]}
            </button>
          )
        })}
        <button ref={botonMas} type="button" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)} className={clase(enMas || abierto)}>
          <span className={`flex h-7 w-12 items-center justify-center rounded-full ${enMas || abierto ? 'bg-riego-2' : ''}`}>
            <Icono nombre="mas" />
          </span>
          Más
        </button>
      </nav>
    </>
  )
}
