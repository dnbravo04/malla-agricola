import { useDraftValue } from '../../components/useDraftValue'
import { faltasMaximas, perdidoPorFaltas } from '../../domain/logic'
import type { Asistencia } from '../../domain/types'

export function BloqueAsistencia({
  asistencia,
  onCambiar,
  onCrear,
}: {
  asistencia?: Asistencia
  onCambiar: (parcial: Partial<Asistencia>) => void
  onCrear: () => void
}) {
  const tot = useDraftValue(asistencia ? String(asistencia.tot) : '', (v) => onCambiar({ tot: Math.max(1, Number(v) || 1) }))
  const lim = useDraftValue(asistencia ? String(asistencia.lim) : '', (v) => onCambiar({ lim: Math.max(1, Number(v) || 1) }))

  if (!asistencia) {
    return (
      <button type="button" onClick={onCrear} className="mt-2 rounded-md border border-linea px-2.5 py-1 text-xs text-tinta-2">
        + control de asistencia
      </button>
    )
  }

  const max = faltasMaximas(asistencia.tot, asistencia.lim)
  const quedan = max - asistencia.f
  const pct = asistencia.tot ? ((asistencia.tot - asistencia.f) / asistencia.tot) * 100 : 100
  const perdida = perdidoPorFaltas(asistencia.f, max)

  return (
    <div className="mt-2.5 border-t border-papel-2 pt-2">
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div>
          <b className={perdida ? 'text-oxido' : ''}>
            {asistencia.f} / {max}
          </b>{' '}
          faltas usadas (tope {asistencia.lim}% de {asistencia.tot} sesiones)
        </div>
        <div>
          <b>{pct.toFixed(0)}%</b> asistencia actual
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => onCambiar({ f: Math.max(0, asistencia.f - 1) })}
          className="rounded-md border border-linea px-2 py-0.5 text-xs"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => onCambiar({ f: asistencia.f + 1 })}
          className="rounded-md border border-linea px-2 py-0.5 text-xs"
        >
          + una falta
        </button>
        <span className="text-xs text-tinta-2">
          Sesiones en el semestre:{' '}
          <input
            value={tot.borrador}
            onChange={(e) => tot.setBorrador(e.target.value)}
            onBlur={tot.onBlur}
            onKeyDown={tot.onKeyDown}
            className="w-14 rounded border border-linea px-1 py-0.5 text-right"
          />{' '}
          · tope de ausencias:{' '}
          <input
            value={lim.borrador}
            onChange={(e) => lim.setBorrador(e.target.value)}
            onBlur={lim.onBlur}
            onKeyDown={lim.onKeyDown}
            className="w-12 rounded border border-linea px-1 py-0.5 text-right"
          />
          %
        </span>
      </div>
      {perdida && <p className="mt-1 text-xs text-oxido">Ya te pasaste del tope: la nota final queda en 0.0 sin importar tus notas.</p>}
      {!perdida && quedan <= 2 && <p className="mt-1 text-xs text-oxido">Te quedan {quedan} faltas antes de perder el curso por asistencia.</p>}
      {!perdida && quedan > 2 && <p className="mt-1 text-xs text-tinta-2">Te quedan {quedan} faltas.</p>}
      {asistencia.nota && <p className="mt-1 text-xs text-tinta-2">{asistencia.nota}</p>}
    </div>
  )
}
