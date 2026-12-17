import { Fragment } from 'react'
import { useDraftValue } from '../../components/useDraftValue'
import { catalogoCompleto, diasHasta, porCodigo } from '../../domain/logic'
import type { BloqueHorario } from '../../domain/types'
import { useAppState } from '../../storage/AppStateContext'

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const HORA_INICIO = 7
const HORA_FIN = 21
const COLORES = [
  { fondo: 'bg-riego-2', borde: 'border-riego' },
  { fondo: 'bg-sol-2', borde: 'border-sol' },
  { fondo: 'bg-brote-2', borde: 'border-brote' },
  { fondo: 'bg-plan-2', borde: 'border-plan' },
  { fondo: 'bg-oxido-2', borde: 'border-oxido' },
]

function minutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function Horario() {
  const { historial, catalogo, semestre } = useAppState()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const enCurso = todas.filter((x) => historial.valor[x.c]?.e === 'curso')
  const colorPorCurso = new Map(enCurso.map((x, i) => [x.c, COLORES[i % COLORES.length]]))
  const horario = semestre.valor.horario

  function actualizarBloque(indice: number, parcial: Partial<BloqueHorario>) {
    semestre.set((prev) => ({
      ...prev,
      horario: prev.horario.map((b, i) => (i === indice ? { ...b, ...parcial } : b)),
    }))
  }

  const sinDia = horario.filter((b) => !b.d).length
  const horasSemana = horario.reduce((a, b) => a + Math.max(0, minutos(b.f) - minutos(b.i)) / 60, 0)

  const hoy = new Date()
  const fechas = Object.entries(semestre.valor.evals)
    .flatMap(([codigo, evs]) => evs.map((e) => ({ codigo, e })))
    .filter(({ e }) => e.f)
    .map(({ codigo, e }) => ({ codigo, e, dias: diasHasta(e.f, hoy)! }))
    .sort((a, b) => a.dias - b.dias)

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">Semana</h2>
        {sinDia > 0 ? (
          <p className="mb-2 mt-1 text-sm text-tinta-2">
            {sinDia} de {horario.length} bloques sin día — las horas y salones salen del PDF del SIA, los días casi nunca. Asígnalos abajo. Total: {horasSemana.toFixed(0)} h presenciales/semana.
          </p>
        ) : (
          <p className="mb-2 mt-1 text-sm text-tinta-2">{horasSemana.toFixed(0)} h presenciales por semana.</p>
        )}

        {enCurso.length === 0 ? (
          <p className="text-sm text-tinta-2">No tienes asignaturas en curso.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="grid grid-cols-[52px_repeat(6,1fr)] gap-0.5 text-xs" style={{ minWidth: 480 }}>
              <div />
              {DIAS.map((d) => (
                <div key={d} className="border-b border-linea pb-1 text-center font-semibold">
                  {d}
                </div>
              ))}
              {Array.from({ length: HORA_FIN - HORA_INICIO }, (_, i) => HORA_INICIO + i).map((hh) => (
                <Fragment key={hh}>
                  <div className="pr-1 text-right text-tinta-2">{hh}:00</div>
                  {DIAS.map((d) => {
                    const bloques = horario.filter((b) => b.d === d && Math.floor(minutos(b.i) / 60) === hh)
                    return (
                      <div key={`${hh}-${d}`} className="relative min-h-[24px] border-t border-papel-2">
                        {bloques.map((b, bi) => {
                          const dur = Math.max(0, minutos(b.f) - minutos(b.i)) / 60
                          const x = porCodigo(todas, b.c)
                          const color = colorPorCurso.get(b.c) ?? COLORES[0]
                          return (
                            <div
                              key={bi}
                              className={`absolute inset-x-px top-0 overflow-hidden rounded border-l-2 px-1 py-0.5 leading-tight ${color.fondo} ${color.borde}`}
                              style={{ height: dur * 24 - 2 }}
                            >
                              <b className="block truncate">{x?.n ?? b.c}</b>
                              {b.i}–{b.f}
                            </div>
                          )
                        })}
                      </div>
                    )
                  })}
                </Fragment>
              ))}
            </div>
          </div>
        )}

        <details className="mt-3" open={sinDia > 0}>
          <summary className="cursor-pointer text-sm text-tinta-2">Editar bloques del horario</summary>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-tinta-2">
                <th className="pb-1 font-medium">Asignatura</th>
                <th className="pb-1 font-medium">Día</th>
                <th className="pb-1 font-medium">Inicio</th>
                <th className="pb-1 font-medium">Fin</th>
                <th className="pb-1 font-medium">Salón</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {horario.map((b, i) => (
                <FilaBloque
                  key={i}
                  bloque={b}
                  cursos={enCurso}
                  onCambiar={(parcial) => actualizarBloque(i, parcial)}
                  onEliminar={() => semestre.set((prev) => ({ ...prev, horario: prev.horario.filter((_, j) => j !== i) }))}
                />
              ))}
            </tbody>
          </table>
          <button
            type="button"
            onClick={() =>
              semestre.set((prev) => ({
                ...prev,
                horario: [...prev.horario, { c: enCurso[0]?.c ?? '', d: '', fuenteD: 'inferido', i: '14:00', f: '16:00' }],
              }))
            }
            className="mt-2 rounded-md border border-linea px-2.5 py-1 text-xs text-tinta-2"
          >
            + bloque
          </button>
        </details>
      </div>

      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">Próximas fechas</h2>
        {fechas.length === 0 ? (
          <p className="mt-1.5 text-sm text-tinta-2">Ponle fecha a las evaluaciones en "Semestre en curso" y aparecen aquí.</p>
        ) : (
          <div className="mt-1.5 flex flex-col">
            {fechas.map(({ codigo, e, dias }, i) => {
              const x = porCodigo(todas, codigo)
              return (
                <div key={i} className="flex items-center justify-between gap-2 border-b border-papel-2 py-2 text-sm">
                  <div>
                    <div>
                      {e.n || 'Evaluación'} · {x?.n ?? codigo}
                    </div>
                    <div className="text-xs text-tinta-2">
                      {e.f}
                      {e.w != null && ` · ${e.w}%`}
                      {e.g != null && ` · nota ${e.g.toFixed(1)}`}
                    </div>
                    {dias < 0 && e.g == null && <div className="text-xs text-oxido">sin nota registrada</div>}
                  </div>
                  <div className={`whitespace-nowrap font-semibold ${dias < 0 ? 'font-normal text-tinta-2' : dias <= 7 ? 'text-oxido' : ''}`}>
                    {dias < 0 ? `hace ${-dias} d` : dias === 0 ? 'hoy' : `faltan ${dias} d`}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

function FilaBloque({
  bloque,
  cursos,
  onCambiar,
  onEliminar,
}: {
  bloque: BloqueHorario
  cursos: { c: string; n: string }[]
  onCambiar: (parcial: Partial<BloqueHorario>) => void
  onEliminar: () => void
}) {
  const salon = useDraftValue(bloque.a ?? '', (v) => onCambiar({ a: v }))
  return (
    <tr className="border-t border-papel-2">
      <td className="py-1 pr-2">
        <select value={bloque.c} onChange={(e) => onCambiar({ c: e.target.value })} className="rounded border border-linea bg-blanco px-1.5 py-1">
          {cursos.map((x) => (
            <option key={x.c} value={x.c}>
              {x.n}
            </option>
          ))}
        </select>
      </td>
      <td className="py-1 pr-2">
        <select
          value={bloque.d}
          onChange={(e) => onCambiar({ d: e.target.value, fuenteD: 'confirmado' })}
          className="rounded border border-linea bg-blanco px-1.5 py-1"
        >
          <option value="">—</option>
          {DIAS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        {bloque.d && bloque.fuenteD === 'inferido' && <span className="ml-1 text-[11px] text-sol-txt">inferido</span>}
      </td>
      <td className="py-1 pr-2">
        <input type="time" value={bloque.i} onChange={(e) => onCambiar({ i: e.target.value })} className="rounded border border-linea px-1.5 py-1" />
      </td>
      <td className="py-1 pr-2">
        <input type="time" value={bloque.f} onChange={(e) => onCambiar({ f: e.target.value })} className="rounded border border-linea px-1.5 py-1" />
      </td>
      <td className="py-1 pr-2">
        <input
          value={salon.borrador}
          onChange={(e) => salon.setBorrador(e.target.value)}
          onBlur={salon.onBlur}
          onKeyDown={salon.onKeyDown}
          className="w-full rounded border border-linea px-1.5 py-1"
        />
      </td>
      <td className="py-1">
        <button type="button" onClick={onEliminar} className="rounded-md border border-linea px-2 py-1 text-xs text-tinta-2">
          ×
        </button>
      </td>
    </tr>
  )
}
