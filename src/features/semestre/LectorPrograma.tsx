import { useState } from 'react'
import { extraerEvaluaciones } from '../../domain/lectorPrograma'
import type { Evaluacion } from '../../domain/types'

/**
 * Pega el texto de un programa de asignatura, extrae evaluaciones con
 * regex (sin IA) y las deja editables antes de confirmar — nunca se
 * guardan directo, es una heurística y puede fallar.
 */
export function LectorPrograma({ onConfirmar }: { onConfirmar: (evaluaciones: Evaluacion[]) => void }) {
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [sugeridas, setSugeridas] = useState<Evaluacion[] | null>(null)

  function cerrar() {
    setAbierto(false)
    setTexto('')
    setSugeridas(null)
  }

  function extraer() {
    const encontradas = extraerEvaluaciones(texto)
    setSugeridas(encontradas.map((e) => ({ n: e.nombre, w: e.peso, g: null, f: e.fecha ?? '', fuenteF: 'inferido' as const })))
  }

  function actualizarFila(i: number, parcial: Partial<Evaluacion>) {
    setSugeridas((prev) => prev && prev.map((e, j) => (j === i ? { ...e, ...parcial } : e)))
  }

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className="rounded-md border border-linea px-2.5 py-1 text-xs text-tinta-2">
        Leer programa
      </button>
    )
  }

  return (
    <div className="w-full rounded-md border border-linea bg-papel-2 p-2.5">
      <p className="text-xs text-tinta-2">
        Pega el texto del programa. Busca porcentajes, nombres y fechas cercanas — revísalo antes de confirmar, es
        una heurística y no siempre acierta.
      </p>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={'Parcial 1: 25% - 8 de octubre\nQuices: 20%\nExamen final: 30% - 11/12/2026'}
        className="mt-1.5 h-24 w-full rounded border border-linea p-2 font-mono text-xs"
      />
      <div className="mt-1.5 flex gap-1.5">
        <button type="button" onClick={extraer} className="rounded-md border border-tinta px-2.5 py-1 text-xs">
          Extraer
        </button>
        <button type="button" onClick={cerrar} className="rounded-md border border-linea px-2.5 py-1 text-xs text-tinta-2">
          Cancelar
        </button>
      </div>

      {sugeridas &&
        (sugeridas.length === 0 ? (
          <p className="mt-2 text-xs text-tinta-2">No se encontró ningún porcentaje en ese texto.</p>
        ) : (
          <div className="mt-2">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-tinta-2">
                  <th className="pb-1 font-medium">Nombre</th>
                  <th className="pb-1 font-medium">Fecha</th>
                  <th className="pb-1 text-right font-medium">%</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sugeridas.map((e, i) => (
                  <tr key={i} className="border-t border-linea">
                    <td className="py-1 pr-1">
                      <input
                        value={e.n}
                        onChange={(ev) => actualizarFila(i, { n: ev.target.value })}
                        className="w-full rounded border border-linea px-1 py-0.5"
                      />
                    </td>
                    <td className="py-1 pr-1">
                      <input
                        type="date"
                        value={e.f}
                        onChange={(ev) => actualizarFila(i, { f: ev.target.value })}
                        className="rounded border border-linea px-1 py-0.5"
                      />
                    </td>
                    <td className="py-1 pr-1 text-right">
                      <input
                        type="number"
                        value={e.w ?? ''}
                        onChange={(ev) => actualizarFila(i, { w: ev.target.value === '' ? null : Number(ev.target.value) })}
                        className="w-14 rounded border border-linea px-1 py-0.5 text-right"
                      />
                    </td>
                    <td className="py-1 text-right">
                      <button
                        type="button"
                        onClick={() => setSugeridas((prev) => prev && prev.filter((_, j) => j !== i))}
                        aria-label="Quitar"
                        className="text-tinta-2"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button
              type="button"
              onClick={() => {
                onConfirmar(sugeridas)
                cerrar()
              }}
              className="mt-2 rounded-md border border-tinta bg-tinta px-2.5 py-1 text-xs text-papel"
            >
              Confirmar y agregar ({sugeridas.length})
            </button>
          </div>
        ))}
    </div>
  )
}
