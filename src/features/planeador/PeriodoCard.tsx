import { useDraftValue } from '../../components/useDraftValue'
import { candidatasParaPeriodo, porCodigo } from '../../domain/logic'
import type { OverridesPrerrequisitos } from '../../domain/logic'
import type { Asignatura, Historial, SemestrePlan } from '../../domain/types'

export function PeriodoCard({
  periodo,
  indice,
  todosLosPeriodos,
  todas,
  historial,
  overrides,
  maxCr,
  invalidos,
  excedeTope,
  bajoMinimo,
  onRenombrar,
  onEliminarPeriodo,
  onQuitarItem,
  onMoverItem,
  onAgregarItem,
}: {
  periodo: SemestrePlan
  indice: number
  todosLosPeriodos: SemestrePlan[]
  todas: Asignatura[]
  historial: Historial
  overrides: OverridesPrerrequisitos
  maxCr: number
  invalidos: string[]
  excedeTope: boolean
  bajoMinimo: boolean
  onRenombrar: (nombre: string) => void
  onEliminarPeriodo: () => void
  onQuitarItem: (posicion: number) => void
  onMoverItem: (posicion: number, aPeriodo: number) => void
  onAgregarItem: (codigo: string) => void
}) {
  const nombre = useDraftValue(periodo.n, onRenombrar)
  const creditos = periodo.c.reduce((a, c) => a + (c === 'LE' ? 3 : (porCodigo(todas, c)?.cr ?? 0)), 0)
  const candidatas = candidatasParaPeriodo(todas, historial, todosLosPeriodos, indice, overrides)

  return (
    <div className="flex min-h-[150px] flex-col gap-1.5 rounded-2xl border border-linea bg-blanco shadow-tarjeta p-2.5">
      <h3 className="flex items-center justify-between gap-1 text-sm">
        <input
          value={nombre.borrador}
          onChange={(e) => nombre.setBorrador(e.target.value)}
          onBlur={nombre.onBlur}
          onKeyDown={nombre.onKeyDown}
          className="w-24 rounded border border-linea px-1.5 py-0.5 font-semibold"
        />
        <span
          className={`text-xs ${excedeTope || bajoMinimo ? 'font-semibold text-oxido' : 'text-tinta-2'}`}
          title={bajoMinimo ? 'Menos de 10 créditos: el mínimo de pregrado (art. 10), salvo autorización' : `Tu tope: ${maxCr}`}
        >
          {creditos}/{maxCr} cr{bajoMinimo && ' · < 10'}
        </span>
        <button type="button" onClick={onEliminarPeriodo} className="text-tinta-2" aria-label="Eliminar periodo">
          ×
        </button>
      </h3>

      {periodo.c.map((codigo, posicion) => {
        const x = codigo === 'LE' ? null : porCodigo(todas, codigo)
        const invalido = invalidos.includes(codigo)
        return (
          <div
            key={`${codigo}-${posicion}`}
            className={`flex items-center justify-between gap-1.5 rounded-md border border-l-4 px-1.5 py-1 text-xs ${
              invalido ? 'border-oxido border-l-oxido bg-oxido-2' : 'border-linea border-l-plan bg-blanco'
            }`}
          >
            <span>
              {codigo === 'LE' ? 'Libre elección' : (x?.n ?? codigo)}
              {invalido && <span className="ml-1 rounded bg-oxido px-1 py-0.5 text-[10px] text-papel">falta prerrequisito</span>}
            </span>
            <span className="flex items-center gap-1">
              <span>{codigo === 'LE' ? 3 : (x?.cr ?? '?')}</span>
              {todosLosPeriodos.length > 1 && (
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) onMoverItem(posicion, Number(e.target.value))
                  }}
                  className="rounded border border-linea bg-blanco px-1 py-0.5 text-[11px]"
                  aria-label={`Mover ${x?.n ?? 'libre elección'}`}
                >
                  <option value="">mover a…</option>
                  {todosLosPeriodos.map((p, i) =>
                    i === indice ? null : (
                      <option key={i} value={i}>
                        {p.n}
                      </option>
                    ),
                  )}
                </select>
              )}
              <button type="button" onClick={() => onQuitarItem(posicion)} aria-label="Quitar" className="text-tinta-2">
                ×
              </button>
            </span>
          </div>
        )
      })}

      <details open={candidatas.length > 0 && creditos < maxCr}>
        <summary className="cursor-pointer text-xs text-tinta-2">Candidatas ({candidatas.length})</summary>
        <div className="mt-1 flex flex-wrap gap-1">
          {candidatas.map((x) => (
            <button
              key={x.c}
              type="button"
              onClick={() => onAgregarItem(x.c)}
              className="rounded-md border border-dashed border-linea px-1.5 py-0.5 text-xs text-tinta-2"
            >
              {x.n} ({x.cr})
            </button>
          ))}
          <button
            type="button"
            onClick={() => onAgregarItem('LE')}
            className="rounded-md border border-dashed border-linea px-1.5 py-0.5 text-xs text-tinta-2"
          >
            + Libre elección (3)
          </button>
        </div>
      </details>
    </div>
  )
}
