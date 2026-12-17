import { EmptyState } from '../../components/EmptyState'
import { catalogoCompleto, claseNecesidad, estaAprobada, notasProyectadas, papa, proyeccion, redondearNota } from '../../domain/logic'
import type { Evaluacion } from '../../domain/types'
import { useAppState } from '../../storage/AppStateContext'
import { BloqueAsistencia } from './BloqueAsistencia'
import { CerrarSemestre } from './CerrarSemestre'
import { FilaEvaluacion } from './FilaEvaluacion'
import { LectorPrograma } from './LectorPrograma'

const PLANTILLAS: { nombre: string; pesos: number[] }[] = [
  { nombre: '2 parciales + final', pesos: [30, 30, 40] },
  { nombre: '3 cortes iguales', pesos: [33, 33, 34] },
  { nombre: 'Parcial + quices + final', pesos: [30, 20, 50] },
]

function fmt(n: number | null): string {
  return n == null || Number.isNaN(n) ? '—' : n.toFixed(2)
}

export function Semestre() {
  const { historial, catalogo, semestre, config } = useAppState()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const enCurso = todas.filter((x) => historial.valor[x.c]?.e === 'curso')

  const papaHoy = papa(todas, historial.valor)
  const proyectadas = notasProyectadas(todas, historial.valor, semestre.valor.evals)
  const papaProyectado = papa(todas, historial.valor, proyectadas)

  function actualizarEvals(codigo: string, siguiente: Evaluacion[]) {
    semestre.set((prev) => ({ ...prev, evals: { ...prev.evals, [codigo]: siguiente } }))
  }

  function aplicarPlantilla(codigo: string, pesos: number[]) {
    actualizarEvals(
      codigo,
      pesos.map((w, i) => ({ n: `Corte ${i + 1}`, w, g: null, f: '', fuenteF: 'inferido' as const })),
    )
  }

  if (!enCurso.length) {
    return (
      <EmptyState titulo="No hay asignaturas en curso todavía.">
        Márcalas desde la Malla (estado "En curso") y aquí podrás cargar sus evaluaciones y asistencia.
      </EmptyState>
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm text-tinta-2">
        Pon fecha a cada evaluación para verla en Horario y fechas. Mínimo para aprobar: 3.0 en la definitiva
        redondeada a una décima (art. 30: desde 2.95 sube a 3.0). Las notas que se piden abajo ya cuentan con ese
        redondeo.
      </p>

      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <div className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
          <div>
            <b className="text-base">{fmt(papaHoy.papa)}</b> PAPA hoy
          </div>
          <div>
            <b className="text-base">{fmt(papaProyectado.papa)}</b> PAPA si cierras con las notas parciales
          </div>
          <div>
            <b className="text-base">{config.valor.metaPapa.toFixed(1)}</b> meta
          </div>
        </div>
      </div>

      <CerrarSemestre enCurso={enCurso} todas={todas} />

      {enCurso.map((x) => {
        const evals = semestre.valor.evals[x.c] ?? []
        const pr = proyeccion(evals, config.valor.metaPapa)
        const clase3 = claseNecesidad(pr.notaRequerida3)
        const claseMeta = claseNecesidad(pr.notaRequeridaMeta)

        return (
          <div key={x.c} className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              {x.n} <span className="rounded bg-papel-2 px-1.5 py-0.5 text-xs font-normal text-tinta-2">{x.cr} cr</span>
            </h2>

            <div className="mt-1.5 flex flex-wrap gap-x-8 gap-y-1 text-sm">
              <div>
                <b>{fmt(pr.puntosAsegurados)}</b> puntos asegurados (sobre 5.0)
              </div>
              <div>
                <b>{fmt(pr.promedioEvaluado)}</b> promedio de lo evaluado ({pr.pesoCalificado}%)
                {pr.promedioEvaluado != null && <> · {redondearNota(pr.promedioEvaluado).toFixed(1)} redondeado</>}
              </div>
            </div>

            {pr.pesoTotal !== 100 && evals.length > 0 && (
              <p className="mt-1.5 text-sm text-tinta-2">Los pesos suman {pr.pesoTotal}%, deberían sumar 100.</p>
            )}
            {pr.pesoTotal === 100 && pr.pesoRestante > 0 && (
              <p className={`mt-1.5 text-sm ${clase3 === 'no_alcanza' ? 'text-oxido' : clase3 === 'asegurado' ? 'text-brote-txt' : ''}`}>
                {clase3 === 'no_alcanza' && `Ya no alcanzas el 3.0: necesitarías ${fmt(pr.notaRequerida3)} en el ${pr.pesoRestante}% restante.`}
                {clase3 === 'asegurado' &&
                  `Ya tienes asegurado el 3.0. Para cerrar en ${config.valor.metaPapa.toFixed(1)} necesitas ${
                    claseMeta === 'no_alcanza' ? 'más de 5.0 (no alcanza)' : fmt(pr.notaRequeridaMeta)
                  } en lo que falta.`}
                {clase3 === 'pendiente' &&
                  `Para pasar necesitas ${fmt(pr.notaRequerida3)} en el ${pr.pesoRestante}% restante. Para ${config.valor.metaPapa.toFixed(1)}: ${
                    claseMeta === 'no_alcanza' ? 'ya no alcanza' : fmt(pr.notaRequeridaMeta)
                  }.`}
              </p>
            )}
            {pr.notaFinal != null && (
              <p className="mt-1.5 text-sm">
                Nota final proyectada: <b>{fmt(pr.notaFinal)}</b> → definitiva SIA <b>{redondearNota(pr.notaFinal).toFixed(1)}</b> (
                {estaAprobada(pr.notaFinal) ? 'aprobada' : 'reprobada'}). Cuando salga la definitiva, regístrala con «Cerrar
                semestre» o en la Malla como {estaAprobada(pr.notaFinal) ? 'aprobada' : 'reprobada'}.
              </p>
            )}

            {evals.length === 0 ? (
              <div className="mt-3">
                <EmptyState titulo="Todavía no hay evaluaciones cargadas.">
                  <div className="flex flex-wrap gap-1.5">
                    {PLANTILLAS.map((t) => (
                      <button
                        key={t.nombre}
                        type="button"
                        onClick={() => aplicarPlantilla(x.c, t.pesos)}
                        className="rounded-md border border-linea bg-blanco px-2.5 py-1 text-xs"
                      >
                        {t.nombre} ({t.pesos.join('/')})
                      </button>
                    ))}
                  </div>
                </EmptyState>
              </div>
            ) : (
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-tinta-2">
                    <th className="pb-1 font-medium">Evaluación</th>
                    <th className="pb-1 font-medium">Fecha</th>
                    <th className="pb-1 text-right font-medium">%</th>
                    <th className="pb-1 font-medium">Nota</th>
                    <th className="pb-1 text-right font-medium"></th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {evals.map((e, i) => (
                    <FilaEvaluacion
                      key={i}
                      evaluacion={e}
                      onCambiar={(parcial) => actualizarEvals(x.c, evals.map((y, j) => (j === i ? { ...y, ...parcial } : y)))}
                      onEliminar={() => actualizarEvals(x.c, evals.filter((_, j) => j !== i))}
                    />
                  ))}
                </tbody>
              </table>
            )}
            <div className="mt-2 flex flex-wrap items-start gap-1.5">
              {evals.length > 0 && (
                <button
                  type="button"
                  onClick={() => actualizarEvals(x.c, [...evals, { n: '', w: null, g: null, f: '', fuenteF: 'inferido' }])}
                  className="rounded-md border border-linea px-2.5 py-1 text-xs text-tinta-2"
                >
                  + evaluación
                </button>
              )}
              <LectorPrograma onConfirmar={(nuevas) => actualizarEvals(x.c, [...evals, ...nuevas])} />
            </div>

            <BloqueAsistencia
              asistencia={semestre.valor.asist[x.c]}
              onCambiar={(parcial) =>
                semestre.set((prev) => ({ ...prev, asist: { ...prev.asist, [x.c]: { ...prev.asist[x.c], ...parcial } } }))
              }
              onCrear={() => semestre.set((prev) => ({ ...prev, asist: { ...prev.asist, [x.c]: { tot: 32, lim: 20, faltas: [] } } }))}
            />
          </div>
        )
      })}
    </section>
  )
}
