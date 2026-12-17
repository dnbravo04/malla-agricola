import { COMP, EXIGIDOS } from '../../domain/data'
import { creditosPorTipologia } from '../../domain/logic'
import type { Asignatura, Componente, Historial, SemestrePlan } from '../../domain/types'

/** Barras de progreso por tipología (aprobado/en curso/planeado vs. exigido) — equivalente al resumen de créditos del SIA. */
export function ResumenCreditos({
  todas,
  historial,
  plan,
}: {
  todas: Asignatura[]
  historial: Historial
  plan: SemestrePlan[]
}) {
  const cr = creditosPorTipologia(todas, historial, plan)

  return (
    <div className="mb-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:gap-x-6 lg:grid-cols-4">
      {(Object.keys(EXIGIDOS) as Componente[]).map((k) => {
        const ex = EXIGIDOS[k]
        const d = cr[k]
        const pa = Math.min(100, (d.aprobados / ex) * 100)
        const pc = Math.min(100 - pa, (d.enCurso / ex) * 100)
        const pp = Math.min(100 - pa - pc, (d.planeados / ex) * 100)
        return (
          <div key={k}>
            <div className="flex flex-wrap justify-between gap-x-2 text-sm">
              <span>{COMP[k]}</span>
              <small className="text-tinta-2">
                {d.aprobados}
                {d.enCurso > 0 && ` +${d.enCurso} en curso`}
                {d.planeados > 0 && ` +${d.planeados} planeados`} / {ex}
              </small>
            </div>
            <div className="mt-1 flex h-2 overflow-hidden rounded bg-papel-2">
              <div className="bg-brote" style={{ width: `${pa}%` }} />
              <div className="bg-sol" style={{ width: `${pc}%` }} />
              <div className="bg-plan" style={{ width: `${pp}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
