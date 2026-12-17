import { descendientes, papaFinal, porCodigo, profundidad } from '../../domain/logic'
import type { OverridesPrerrequisitos } from '../../domain/logic'
import type { Asignatura, Evaluacion, Historial, SemestrePlan } from '../../domain/types'

function fmt(n: number | null): string {
  return n == null || Number.isNaN(n) ? '—' : n.toFixed(2)
}

export function Escenario({
  candidatos,
  todas,
  historial,
  plan,
  evaluaciones,
  overrides,
  notaSup,
  sim,
  onCambiarSim,
}: {
  candidatos: Asignatura[]
  todas: Asignatura[]
  historial: Historial
  plan: SemestrePlan[]
  evaluaciones: Record<string, Evaluacion[]>
  overrides: OverridesPrerrequisitos
  notaSup: number
  sim: { c: string; g: number }
  onCambiarSim: (siguiente: { c: string; g: number }) => void
}) {
  const codigo = candidatos.some((x) => x.c === sim.c) ? sim.c : (candidatos[0]?.c ?? '')
  const x = codigo ? porCodigo(todas, codigo) : undefined

  if (!x) {
    return (
      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">¿Y si pierdo…?</h2>
        <p className="mt-1 text-sm text-tinta-2">No hay materias en curso ni planeadas.</p>
      </div>
    )
  }

  const desc = descendientes(x.c, todas, overrides)
  const prof = profundidad(x.c, todas, overrides)
  const semAfectados = [...desc].filter((c) => plan.some((s) => s.c.includes(c))).length
  const finalBase = papaFinal(todas, historial, plan, notaSup, evaluaciones)
  const finalSim = papaFinal(todas, historial, plan, notaSup, evaluaciones, { [x.c]: sim.g }, [x.c])
  const indicePlan = plan.findIndex((s) => s.c.includes(x.c))

  return (
    <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
      <h2 className="text-base font-semibold">¿Y si pierdo…?</h2>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className="mb-0.5 block text-xs text-tinta-2">Asignatura</label>
          <select
            value={x.c}
            onChange={(e) => onCambiarSim({ c: e.target.value, g: sim.g })}
            className="w-full rounded border border-linea bg-blanco px-2 py-1 text-sm"
          >
            {candidatos.map((y) => (
              <option key={y.c} value={y.c}>
                {y.n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-0.5 block text-xs text-tinta-2">
            Nota con la que la pierdes: <b>{sim.g.toFixed(1)}</b>
          </label>
          <input
            type="range"
            min={0}
            max={2.9}
            step={0.1}
            value={sim.g}
            onChange={(e) => onCambiarSim({ c: x.c, g: Number(e.target.value) })}
            className="w-full accent-riego"
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-sm">
        <div>
          <b>{desc.size}</b> materias dependen de ella ({semAfectados} ya en tu plan)
        </div>
        <div>
          <b>{prof}</b> niveles de cadena que se corren un semestre
        </div>
        <div>
          <b>{fmt(finalSim)}</b> PAPA al graduarte si la repites (vs. {fmt(finalBase)} sin perderla)
        </div>
        <div>
          <b>{x.cr}</b> créditos de cupo que se te queman
        </div>
      </div>

      <p className="mt-2 text-sm text-tinta-2">
        {desc.size
          ? `Perderla te corre un semestre: ${[...desc]
              .slice(0, 8)
              .map((c) => porCodigo(todas, c)?.n ?? c)
              .join(', ')}${desc.size > 8 ? '…' : ''}. Como la repetición ocupa cupo del semestre siguiente, el grado se corre al menos un periodo${
              prof > 1 ? ` y la cadena de ${prof} niveles no se puede comprimir` : ''
            }.`
          : 'No frena nada más: el costo es solo PAPA y cupo.'}
        {indicePlan >= 0 && ` Está planeada para ${plan[indicePlan].n}.`}
      </p>
    </div>
  )
}
