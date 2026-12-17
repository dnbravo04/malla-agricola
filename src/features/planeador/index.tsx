import { useDraftValue } from '../../components/useDraftValue'
import { EmptyState } from '../../components/EmptyState'
import {
  autoPlan,
  catalogoCompleto,
  creditosPorTipologia,
  papaFinal,
  siguienteNombrePeriodo,
  validarPlan,
} from '../../domain/logic'
import { useAppState } from '../../storage/AppStateContext'
import { Escenario } from './Escenario'
import { EscenarioSemestre } from './EscenarioSemestre'
import { PeriodoCard } from './PeriodoCard'

function fmt(n: number | null): string {
  return n == null || Number.isNaN(n) ? '—' : n.toFixed(2)
}

export function Planeador() {
  const { historial, catalogo, plan, config, semestre } = useAppState()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const overrides = catalogo.valor.pre
  const periodos = plan.valor.plan

  const maxCr = useDraftValue(String(config.valor.maxCr), (v) => config.set((p) => ({ ...p, maxCr: Number(v) || 18 })))

  const validacion = validarPlan(periodos, todas, historial.valor, overrides, config.valor.maxCr)

  function actualizarPeriodo(indice: number, siguiente: (typeof periodos)[number]) {
    plan.set((prev) => ({ ...prev, plan: prev.plan.map((s, i) => (i === indice ? siguiente : s)) }))
  }

  const cr = creditosPorTipologia(todas, historial.valor, periodos)
  const noNiv = Object.keys(cr).filter((k) => k !== 'NIV') as (keyof typeof cr)[]
  const aprobadosYCurso = noNiv.reduce((a, k) => a + cr[k].aprobados + cr[k].enCurso, 0)
  const planeados = noNiv.reduce((a, k) => a + cr[k].planeados, 0)
  const restan = 180 - aprobadosYCurso - planeados
  const materiasInvalidas = validacion.reduce((a, v) => a + v.invalidos.length, 0)
  const periodosSobreTope = validacion.filter((v) => v.excedeTope).length
  const periodosBajoMinimo = validacion.filter((v) => v.bajoMinimo).length
  const ultimoPeriodo = periodos.length ? periodos[periodos.length - 1].n : '—'
  const semestresEstimados = Math.ceil(Math.max(0, restan) / config.valor.maxCr)
  const papaAlFinal = papaFinal(todas, historial.valor, periodos, config.valor.notaSup, semestre.valor.evals)

  const candidatosSimulador = todas.filter(
    (x) => historial.valor[x.c]?.e === 'curso' || periodos.some((s) => s.c.includes(x.c)),
  )

  return (
    <section className="flex flex-col gap-4">
      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <div className="mb-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-0.5 block text-xs text-tinta-2" title="El reglamento no fija un máximo; este tope es tuyo">
              Tu tope de créditos por semestre
            </label>
            <input
              value={maxCr.borrador}
              onChange={(e) => maxCr.setBorrador(e.target.value)}
              onBlur={maxCr.onBlur}
              onKeyDown={maxCr.onKeyDown}
              className="w-full rounded border border-linea px-2 py-1"
            />
          </div>
          <div>
            <label className="mb-0.5 block text-xs text-tinta-2">
              Nota promedio que asumes en lo planeado: <b>{config.valor.notaSup.toFixed(1)}</b>
            </label>
            <input
              type="range"
              min={3}
              max={5}
              step={0.1}
              value={config.valor.notaSup}
              onChange={(e) => config.set((p) => ({ ...p, notaSup: Number(e.target.value) }))}
              className="w-full accent-riego"
            />
          </div>
          <div className="flex flex-wrap items-end gap-1.5">
            <button
              type="button"
              onClick={() => plan.set((p) => ({ ...p, plan: [...p.plan, { n: siguienteNombrePeriodo(p.plan, historial.valor), c: [] }] }))}
              className="rounded-md border border-tinta px-2.5 py-1 text-sm"
            >
              + semestre
            </button>
            <button
              type="button"
              onClick={() => plan.set((p) => ({ ...p, plan: autoPlan(todas, historial.valor, overrides, config.valor.maxCr) }))}
              className="rounded-md border border-tinta px-2.5 py-1 text-sm"
            >
              Autollenar
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm('¿Vaciar el plan?')) plan.set((p) => ({ ...p, plan: [] }))
              }}
              className="rounded-md border border-oxido px-2.5 py-1 text-sm text-oxido"
            >
              Vaciar plan
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
          <div>
            <b>{planeados}</b> créditos planeados en {periodos.length} semestres
          </div>
          <div>
            <b>{restan}</b> créditos aún sin ubicar{restan > 0 && ` (≈ ${semestresEstimados} semestres más al tope)`}
          </div>
          <div>
            <b>{restan <= 0 ? ultimoPeriodo : '—'}</b> semestre de grado según este plan
          </div>
          <div>
            <b>{fmt(papaAlFinal)}</b> PAPA final si promedias {config.valor.notaSup.toFixed(1)} en lo planeado
          </div>
          {materiasInvalidas > 0 && (
            <div>
              <b className="text-oxido">{materiasInvalidas}</b> materias con prerrequisito pendiente
            </div>
          )}
          {periodosSobreTope > 0 && (
            <div>
              <b className="text-oxido">{periodosSobreTope}</b> semestres por encima de tu tope
            </div>
          )}
          {periodosBajoMinimo > 0 && (
            <div>
              <b className="text-oxido">{periodosBajoMinimo}</b> semestres con menos de 10 créditos
            </div>
          )}
        </div>
        <p className="mt-2 text-xs text-tinta-2">
          Se asume que apruebas todo lo planeado antes; si algo queda en rojo es porque le falta un prerrequisito en ese
          orden. "Autollenar" arma un plan tentativo respetando prerrequisitos y tu tope. El tope es una preferencia tuya:
          el Acuerdo 008 no fija un máximo, pero sí un mínimo de 10 créditos por periodo (art. 10), salvo autorización
          del Consejo de Facultad (para 2026-1 y 2026-2 el art. 10 se exceptuó: resoluciones 2 y 30 de 2026).
        </p>
      </div>

      {periodos.length === 0 ? (
        <EmptyState titulo="Tu plan está vacío.">Agrega un semestre o usa "Autollenar" para armar uno tentativo.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {periodos.map((periodo, i) => (
            <PeriodoCard
              key={i}
              periodo={periodo}
              indice={i}
              todosLosPeriodos={periodos}
              todas={todas}
              historial={historial.valor}
              overrides={overrides}
              maxCr={config.valor.maxCr}
              invalidos={validacion[i]?.invalidos ?? []}
              excedeTope={validacion[i]?.excedeTope ?? false}
              bajoMinimo={validacion[i]?.bajoMinimo ?? false}
              onRenombrar={(nombre) => actualizarPeriodo(i, { ...periodo, n: nombre || periodo.n })}
              onEliminarPeriodo={() => plan.set((p) => ({ ...p, plan: p.plan.filter((_, j) => j !== i) }))}
              onQuitarItem={(posicion) => actualizarPeriodo(i, { ...periodo, c: periodo.c.filter((_, k) => k !== posicion) })}
              onMoverItem={(posicion, aPeriodo) =>
                plan.set((p) => ({
                  ...p,
                  plan: p.plan.map((s, j) => {
                    if (j === i) return { ...s, c: s.c.filter((_, k) => k !== posicion) }
                    if (j === aPeriodo) return { ...s, c: [...s.c, periodo.c[posicion]] }
                    return s
                  }),
                }))
              }
              onAgregarItem={(codigo) => actualizarPeriodo(i, { ...periodo, c: [...periodo.c, codigo] })}
            />
          ))}
        </div>
      )}

      <Escenario
        candidatos={candidatosSimulador}
        todas={todas}
        historial={historial.valor}
        plan={periodos}
        evaluaciones={semestre.valor.evals}
        overrides={overrides}
        notaSup={config.valor.notaSup}
        sim={plan.valor.sim}
        onCambiarSim={(siguiente) => plan.set((p) => ({ ...p, sim: siguiente }))}
      />

      <EscenarioSemestre
        todas={todas}
        historial={historial.valor}
        plan={periodos}
        evaluaciones={semestre.valor.evals}
        notaSup={config.valor.notaSup}
        ajusteCupo={config.valor.ajusteCupo ?? 0}
      />
    </section>
  )
}
