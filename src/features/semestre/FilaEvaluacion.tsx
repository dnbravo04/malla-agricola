import { useDraftValue } from '../../components/useDraftValue'
import type { Evaluacion } from '../../domain/types'

export function FilaEvaluacion({
  evaluacion,
  onCambiar,
  onEliminar,
}: {
  evaluacion: Evaluacion
  onCambiar: (parcial: Partial<Evaluacion>) => void
  onEliminar: () => void
}) {
  const nombre = useDraftValue(evaluacion.n, (v) => onCambiar({ n: v }))
  const fecha = useDraftValue(evaluacion.f, (v) => onCambiar({ f: v, fuenteF: 'confirmado' }))
  const peso = useDraftValue(evaluacion.w == null ? '' : String(evaluacion.w), (v) =>
    onCambiar({ w: v === '' ? null : Number(v) }),
  )
  const nota = useDraftValue(evaluacion.g == null ? '' : String(evaluacion.g), (v) =>
    onCambiar({ g: v === '' ? null : Math.max(0, Math.min(5, Number(v))) }),
  )

  return (
    <tr className="border-b border-linea">
      <td className="py-1 pr-2">
        <input
          value={nombre.borrador}
          onChange={(e) => nombre.setBorrador(e.target.value)}
          onBlur={nombre.onBlur}
          onKeyDown={nombre.onKeyDown}
          placeholder="Parcial 1"
          className="w-full min-w-[130px] rounded border border-linea px-1.5 py-1 text-sm"
        />
      </td>
      <td className="py-1 pr-2">
        <input
          type="date"
          value={fecha.borrador}
          onChange={(e) => fecha.setBorrador(e.target.value)}
          onBlur={fecha.onBlur}
          className="rounded border border-linea px-1.5 py-1 text-sm"
        />
      </td>
      <td className="py-1 pr-2 text-right">
        <input
          type="number"
          min={0}
          max={100}
          value={peso.borrador}
          onChange={(e) => peso.setBorrador(e.target.value)}
          onBlur={peso.onBlur}
          onKeyDown={peso.onKeyDown}
          className="w-16 rounded border border-linea px-1.5 py-1 text-right text-sm"
        />
      </td>
      <td className="py-1 pr-2">
        <input
          type="range"
          min={0}
          max={5}
          step={0.1}
          value={evaluacion.g ?? 0}
          onChange={(e) => onCambiar({ g: Number(e.target.value) })}
          className="w-full accent-riego"
        />
      </td>
      <td className="py-1 pr-2 text-right">
        <input
          type="number"
          step={0.1}
          min={0}
          max={5}
          placeholder="—"
          value={nota.borrador}
          onChange={(e) => nota.setBorrador(e.target.value)}
          onBlur={nota.onBlur}
          onKeyDown={nota.onKeyDown}
          className="w-16 rounded border border-linea px-1.5 py-1 text-right text-sm"
        />
      </td>
      <td className="py-1">
        <button type="button" onClick={onEliminar} className="rounded-md border border-linea px-2 py-1 text-xs text-tinta-2">
          quitar
        </button>
      </td>
    </tr>
  )
}
