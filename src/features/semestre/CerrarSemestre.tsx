import { useState } from 'react'
import { useToast } from '../../components/Toast'
import { cerrarSemestre, estaAprobada, notaPropuesta, papa, redondearNota } from '../../domain/logic'
import type { Asignatura } from '../../domain/types'
import { useAppState } from '../../storage/AppStateContext'

const PERIODO = /^\d{4}-[12]S$/

/**
 * Cierra el periodo: registra la definitiva de cada asignatura en curso y
 * archiva sus evaluaciones, asistencia y horario (para que no reaparezcan al
 * repetirla). Es un formulario local que solo escribe al confirmar.
 */
export function CerrarSemestre({ enCurso, todas }: { enCurso: Asignatura[]; todas: Asignatura[] }) {
  const { historial, semestre, plan } = useAppState()
  const mostrarToast = useToast()
  const [abierto, setAbierto] = useState(false)
  const periodoActual = enCurso.map((x) => historial.valor[x.c]?.per).find(Boolean) ?? ''
  const [periodo, setPeriodo] = useState(periodoActual)
  const [notas, setNotas] = useState<Record<string, string>>({})
  const [foto, setFoto] = useState(true)

  function abrir() {
    const iniciales: Record<string, string> = {}
    for (const x of enCurso) {
      const g = notaPropuesta(semestre.valor.evals[x.c] ?? [], semestre.valor.asist[x.c])
      iniciales[x.c] = g == null ? '' : g.toFixed(1)
    }
    setNotas(iniciales)
    setPeriodo(periodoActual)
    setAbierto(true)
  }

  const cierres = enCurso
    .filter((x) => notas[x.c] !== undefined && notas[x.c] !== '' && !Number.isNaN(Number(notas[x.c])))
    .map((x) => ({ codigo: x.c, g: Number(notas[x.c]) }))
  const periodoValido = PERIODO.test(periodo)

  function confirmar() {
    if (!periodoValido || !cierres.length) return
    const r = cerrarSemestre(historial.valor, semestre.valor, periodo, cierres)
    historial.set(r.historial)
    semestre.set(r.semestre)
    if (foto) {
      const p = papa(todas, r.historial)
      if (p.papa != null) {
        const snap = { periodo, papa: p.papa, creditos: p.creditos, fecha: new Date().toISOString().slice(0, 10) }
        // Reemplaza una foto previa del mismo periodo en vez de duplicarla.
        plan.set((prev) => ({ ...prev, snapshotsPapa: [...prev.snapshotsPapa.filter((s) => s.periodo !== periodo), snap] }))
      }
    }
    setAbierto(false)
    mostrarToast(`Periodo ${periodo} cerrado`)
  }

  if (!abierto) {
    return (
      <button type="button" onClick={abrir} className="self-start rounded-md border border-tinta px-3 py-1.5 text-sm">
        Cerrar semestre…
      </button>
    )
  }

  return (
    <div className="rounded-lg border border-tinta bg-blanco p-3.5">
      <h2 className="text-base font-semibold">Cerrar semestre</h2>
      <p className="mt-1 text-xs text-tinta-2">
        Escribe la definitiva de cada asignatura (se propone la que da tu registro, redondeada según el art. 30; 0.0 si
        te pasaste de faltas). Deja vacía la que todavía no tenga nota: sigue en curso. Sus evaluaciones, asistencia y
        horario se archivan con el periodo.
      </p>
      <div className="mt-2 flex items-center gap-2 text-sm">
        <label htmlFor="cs-periodo">Periodo</label>
        <input
          id="cs-periodo"
          value={periodo}
          onChange={(e) => setPeriodo(e.target.value.trim())}
          placeholder="2026-2S"
          className={`w-24 rounded border px-1.5 py-1 ${periodoValido ? 'border-linea' : 'border-oxido'}`}
        />
        {!periodoValido && <span className="text-xs text-oxido">Formato 2026-1S o 2026-2S</span>}
      </div>
      <table className="mt-2 w-full text-sm">
        <tbody>
          {enCurso.map((x) => {
            const texto = notas[x.c] ?? ''
            const n = texto === '' ? null : Number(texto)
            return (
              <tr key={x.c} className="border-t border-papel-2">
                <td className="py-1">{x.n}</td>
                <td className="w-24 py-1">
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={5}
                    aria-label={`Definitiva de ${x.n}`}
                    value={texto}
                    onChange={(e) => setNotas((prev) => ({ ...prev, [x.c]: e.target.value }))}
                    className="w-20 rounded border border-linea px-1.5 py-1"
                  />
                </td>
                <td className="w-40 py-1 text-xs">
                  {n == null || Number.isNaN(n) ? (
                    <span className="text-tinta-2">sigue en curso</span>
                  ) : estaAprobada(n) ? (
                    <span className="text-brote-txt">aprobada con {redondearNota(n).toFixed(1)}</span>
                  ) : (
                    <span className="text-oxido">reprobada con {redondearNota(n).toFixed(1)}</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <label className="mt-2 flex items-center gap-1.5 text-sm">
        <input type="checkbox" checked={foto} onChange={(e) => setFoto(e.target.checked)} />
        Guardar una foto del PAPA de este periodo
      </label>
      <div className="mt-2 flex gap-1.5">
        <button
          type="button"
          onClick={confirmar}
          disabled={!periodoValido || !cierres.length}
          className="rounded-md border border-tinta bg-tinta px-3 py-1.5 text-sm text-papel disabled:opacity-50"
        >
          Cerrar {cierres.length} asignatura{cierres.length === 1 ? '' : 's'}
        </button>
        <button type="button" onClick={() => setAbierto(false)} className="rounded-md border border-linea px-3 py-1.5 text-sm">
          Cancelar
        </button>
      </div>
    </div>
  )
}
