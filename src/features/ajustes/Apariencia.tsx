import { useState } from 'react'
import { PRESETS, construirTonos, esHex, type PresetId } from '../../lib/tema'
import { guardarPref, leerPref, semillasDe, type Modo, type PrefTema } from '../../lib/aplicarTema'

const MODOS: { id: Modo; etiqueta: string }[] = [
  { id: 'sistema', etiqueta: 'Sistema' },
  { id: 'claro', etiqueta: 'Claro' },
  { id: 'oscuro', etiqueta: 'Oscuro' },
]

/** Muestra de una paleta: fondo, superficie, acento y tres estados, tal como se verían en claro. */
function Muestra({ pref }: { pref: PrefTema }) {
  const t = construirTonos(semillasDe(pref), false)
  return (
    <span className="flex h-8 w-full overflow-hidden rounded-lg border" style={{ borderColor: t.borde, background: t.fondo }} aria-hidden="true">
      <span className="h-full w-1/4" style={{ background: t.superficie }} />
      <span className="h-full w-1/4" style={{ background: t.primario }} />
      <span className="h-full w-1/4" style={{ background: t.exito }} />
      <span className="h-full w-1/4" style={{ background: t.aviso }} />
    </span>
  )
}

/** Apariencia: paleta (4 preestablecidas o un color propio), y claro/oscuro/sistema. Es del dispositivo, no se sincroniza. */
export function Apariencia() {
  const [pref, setPref] = useState<PrefTema>(leerPref)
  const [borrador, setBorrador] = useState(pref.acento)

  function cambiar(p: Partial<PrefTema>) {
    const nueva = { ...pref, ...p }
    setPref(nueva)
    guardarPref(nueva)
  }

  return (
    <div className="rounded-3xl border border-linea bg-blanco p-5 shadow-tarjeta">
      <h2 className="text-base font-bold">Apariencia</h2>
      <p className="mt-1 text-sm text-tinta-2">Se guarda en este dispositivo. Todas las combinaciones mantienen el contraste legible.</p>

      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-medium">Modo</legend>
        <div className="inline-flex rounded-xl border border-linea p-1" role="radiogroup" aria-label="Modo">
          {MODOS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={pref.modo === m.id}
              onClick={() => cambiar({ modo: m.id })}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${pref.modo === m.id ? 'bg-primario text-sobre-primario' : 'text-tinta-2 hover:text-tinta'}`}
            >
              {m.etiqueta}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-medium">Paleta</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5" role="radiogroup" aria-label="Paleta">
          {(Object.keys(PRESETS) as Exclude<PresetId, 'propio'>[]).map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={pref.preset === id}
              onClick={() => cambiar({ preset: id })}
              className={`flex flex-col gap-2 rounded-2xl border-2 p-2.5 text-left text-xs font-medium ${pref.preset === id ? 'border-riego' : 'border-linea'}`}
            >
              <Muestra pref={{ ...pref, preset: id }} />
              {PRESETS[id].nombre}
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={pref.preset === 'propio'}
            onClick={() => cambiar({ preset: 'propio' })}
            className={`flex flex-col gap-2 rounded-2xl border-2 p-2.5 text-left text-xs font-medium ${pref.preset === 'propio' ? 'border-riego' : 'border-linea'}`}
          >
            <Muestra pref={{ ...pref, preset: 'propio' }} />
            Color propio
          </button>
        </div>
      </fieldset>

      {pref.preset === 'propio' && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium" htmlFor="acento-propio">
            Tu color
          </label>
          <input
            id="acento-propio"
            type="color"
            value={esHex(pref.acento) ? pref.acento : '#c2410c'}
            onChange={(e) => {
              setBorrador(e.target.value)
              cambiar({ acento: e.target.value })
            }}
            className="h-11 w-14 cursor-pointer rounded-2xl border border-linea bg-blanco shadow-tarjeta p-1"
          />
          <input
            type="text"
            aria-label="Color en hexadecimal"
            value={borrador}
            maxLength={7}
            onChange={(e) => {
              setBorrador(e.target.value)
              if (esHex(e.target.value)) cambiar({ acento: e.target.value.toLowerCase() })
            }}
            className="w-28 rounded-2xl border border-linea bg-blanco shadow-tarjeta px-3 py-2 text-sm"
          />
          <span className="text-xs text-tinta-2">Los colores de estado (aprobada, en curso, error) no cambian.</span>
        </div>
      )}
    </div>
  )
}
