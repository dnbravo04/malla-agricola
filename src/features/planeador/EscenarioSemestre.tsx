import { useState } from 'react'
import { alertaPapa, escenarioReprobarEnCurso } from '../../domain/logic'
import type { Asignatura, Evaluacion, Historial, SemestrePlan } from '../../domain/types'

function fmt(n: number | null): string {
  return n == null || Number.isNaN(n) ? '—' : n.toFixed(2)
}

/**
 * "¿Y si repruebo todo lo que estoy cursando?": el peor caso del semestre.
 * Extiende el "¿Y si pierdo…?" (una asignatura) a todo lo en curso a la vez.
 * Los valores no se guardan: es solo una simulación.
 */
export function EscenarioSemestre({
  todas,
  historial,
  plan,
  evaluaciones,
  notaSup,
  ajusteCupo,
}: {
  todas: Asignatura[]
  historial: Historial
  plan: SemestrePlan[]
  evaluaciones: Record<string, Evaluacion[]>
  notaSup: number
  ajusteCupo: number
}) {
  const [nota, setNota] = useState(2.5)
  const r = escenarioReprobarEnCurso(todas, historial, plan, notaSup, evaluaciones, nota, ajusteCupo)
  if (!r.codigos.length) return null

  const nombres = r.codigos.map((c) => todas.find((x) => x.c === c)?.n ?? c)
  const alerta = alertaPapa(r.papaRealSiReprueba, null)

  return (
    <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
      <h2 className="text-base font-semibold">¿Y si repruebo todo lo de este semestre?</h2>
      <p className="mt-1 text-xs text-tinta-2">
        El peor caso: {nombres.join(', ')} ({r.creditos} cr) terminan reprobadas.
      </p>
      <div className="mt-2">
        <label className="mb-0.5 block text-xs text-tinta-2">
          Nota con la que las pierdes: <b>{nota.toFixed(1)}</b>
        </label>
        <input
          type="range"
          min={0}
          max={2.9}
          step={0.1}
          value={nota}
          onChange={(e) => setNota(Number(e.target.value))}
          className="w-full max-w-xs accent-riego"
        />
      </div>

      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-tinta-2">
            <th className="pb-1 font-medium"></th>
            <th className="pb-1 text-right font-medium">Hoy / si apruebas</th>
            <th className="pb-1 text-right font-medium">Si repruebas</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-papel-2">
            <td className="py-1">PAPA real al cerrar</td>
            <td className="py-1 text-right">{fmt(r.papaReal)} (hoy)</td>
            <td className={`py-1 text-right font-semibold ${alerta === 'grave' ? 'text-oxido' : ''}`}>{fmt(r.papaRealSiReprueba)}</td>
          </tr>
          <tr className="border-t border-papel-2">
            <td className="py-1">PAPA al final del plan (a {notaSup.toFixed(1)})</td>
            <td className="py-1 text-right">{fmt(r.papaFinal)}</td>
            <td className="py-1 text-right font-semibold">{fmt(r.papaFinalSiReprueba)}</td>
          </tr>
          <tr className="border-t border-papel-2">
            <td className="py-1">Margen de cupo (estimado)</td>
            <td className="py-1 text-right">{r.margen}</td>
            <td className={`py-1 text-right font-semibold ${r.margenSiReprueba < 0 ? 'text-oxido' : ''}`}>{r.margenSiReprueba}</td>
          </tr>
        </tbody>
      </table>

      {alerta === 'grave' && (
        <p className="mt-2 text-sm text-oxido">
          Con ese resultado el PAPA quedaría bajo 3.0: se pierde la calidad de estudiante (art. 44) y el reingreso solo se
          concede una vez y con PAPA de 2.7 o más (art. 46).
        </p>
      )}
      <p className="mt-2 text-xs text-tinta-2">
        Lo reprobado hay que volver a inscribirlo, por eso baja el margen de cupo. Las repetidas se asumen aprobadas con{' '}
        {notaSup.toFixed(1)} al final del plan; una asignatura de una sola oportunidad no se repite.
      </p>
    </div>
  )
}
