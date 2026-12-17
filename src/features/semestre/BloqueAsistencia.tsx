import { useState } from 'react'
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
  const [fechaNueva, setFechaNueva] = useState('')
  const [notaNueva, setNotaNueva] = useState('')

  if (!asistencia) {
    return (
      <button type="button" onClick={onCrear} className="mt-2 rounded-md border border-linea px-2.5 py-1 text-xs text-tinta-2">
        + control de asistencia
      </button>
    )
  }

  // Datos de antes de este cambio (Hito 3) pueden no traer `faltas` todavía — se leen como sin faltas registradas.
  const faltas = asistencia.faltas ?? []
  const max = faltasMaximas(asistencia.tot, asistencia.lim)
  const quedan = max - faltas.length
  const pct = asistencia.tot ? ((asistencia.tot - faltas.length) / asistencia.tot) * 100 : 100
  const perdida = perdidoPorFaltas(faltas.length, max)

  function agregarFalta() {
    if (!fechaNueva) return
    onCambiar({ faltas: [...faltas, { fecha: fechaNueva, nota: notaNueva.trim() || undefined }].sort((a, b) => a.fecha.localeCompare(b.fecha)) })
    setFechaNueva('')
    setNotaNueva('')
  }

  return (
    <div className="mt-2.5 border-t border-papel-2 pt-2">
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div>
          <b className={perdida ? 'text-oxido' : ''}>
            {faltas.length} / {max}
          </b>{' '}
          faltas usadas (tope {asistencia.lim}% de {asistencia.tot} sesiones)
        </div>
        <div>
          <b>{pct.toFixed(0)}%</b> asistencia actual
        </div>
      </div>

      {faltas.length > 0 && (
        <ul className="mt-1.5 flex flex-col gap-0.5 text-xs">
          {faltas.map((f, i) => (
            <li key={i} className="flex items-center gap-2">
              <span>{f.fecha}</span>
              {f.nota && <span className="text-tinta-2">— {f.nota}</span>}
              <button
                type="button"
                onClick={() => onCambiar({ faltas: faltas.filter((_, j) => j !== i) })}
                aria-label="Quitar falta"
                className="text-tinta-2"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
        <input type="date" value={fechaNueva} onChange={(e) => setFechaNueva(e.target.value)} className="rounded border border-linea px-1.5 py-1" />
        <input
          value={notaNueva}
          onChange={(e) => setNotaNueva(e.target.value)}
          placeholder="nota (opcional)"
          className="w-32 rounded border border-linea px-1.5 py-1"
        />
        <button type="button" onClick={agregarFalta} disabled={!fechaNueva} className="rounded-md border border-linea px-2 py-1 disabled:opacity-50">
          + registrar falta
        </button>
      </div>

      <div className="mt-1.5 text-xs text-tinta-2">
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
        % <span title="Acuerdo 008 de 2008, art. 22">(según el programa de la asignatura; 20% es solo el valor por defecto)</span>
      </div>

      {perdida && <p className="mt-1 text-xs text-oxido">Ya te pasaste del tope de ausencias del programa: la nota final queda en 0.0 sin importar tus notas (art. 32).</p>}
      {!perdida && quedan <= 2 && <p className="mt-1 text-xs text-oxido">Te quedan {quedan} faltas antes de perder el curso por asistencia.</p>}
      {!perdida && quedan > 2 && <p className="mt-1 text-xs text-tinta-2">Te quedan {quedan} faltas.</p>}
      {asistencia.nota && <p className="mt-1 text-xs text-tinta-2">{asistencia.nota}</p>}
    </div>
  )
}
