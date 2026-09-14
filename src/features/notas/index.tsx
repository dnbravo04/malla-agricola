import { useState } from 'react'
import type { SnapshotPapa } from '../../domain/documentos'
import { catalogoCompleto, notasProyectadas, papa, papaFinal, puntosGraficaPapa } from '../../domain/logic'
import { useAppState } from '../../storage/AppStateContext'
import { PapaChart } from './PapaChart'

function fmt(n: number | null): string {
  return n == null || Number.isNaN(n) ? '—' : n.toFixed(2)
}

const METAS_TABLA = [4.5, 4.6, 4.7, 4.8, 5.0]

export function Notas() {
  const { historial, catalogo, plan, config, semestre } = useAppState()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const h = historial.valor

  const p = papa(todas, h)
  let sumaAprobadas = 0
  let creditosAprobadas = 0
  for (const x of todas) {
    const d = h[x.c]
    if (d?.e === 'aprobada' && d.g != null) {
      sumaAprobadas += d.g * x.cr
      creditosAprobadas += x.cr
    }
  }
  const soloAprobadas = creditosAprobadas ? sumaAprobadas / creditosAprobadas : null

  const extra = notasProyectadas(todas, h, semestre.valor.evals)
  const hayProyeccion = Object.keys(extra).length > 0
  const pp = papa(todas, h, extra)
  const papaConPlan = papaFinal(todas, h, plan.valor.plan, config.valor.notaSup, semestre.valor.evals)

  const enCurso = todas.filter((x) => h[x.c]?.e === 'curso')
  const creditosEnCurso = enCurso.reduce((a, x) => a + x.cr, 0)
  const meta = config.valor.metaPapa
  const necesita = creditosEnCurso ? (meta * (p.creditos + creditosEnCurso) - p.suma) / creditosEnCurso : null

  let mensaje: string
  if (necesita == null) mensaje = 'No tienes asignaturas en curso registradas.'
  else if (necesita > 5)
    mensaje = `Con ${creditosEnCurso} créditos en curso es imposible llegar a ${meta.toFixed(1)} este semestre: necesitarías ${fmt(necesita)}.`
  else if (necesita <= 0) mensaje = `Ya estás por encima de ${meta.toFixed(1)}; con aprobar te mantienes.`
  else mensaje = `Para cerrar el semestre en ${meta.toFixed(1)} necesitas un ponderado de ${fmt(necesita)} en tus ${creditosEnCurso} créditos en curso.`

  function creditosParaMeta(promedioFuturo: number): number {
    const r = (meta * p.creditos - p.suma) / (promedioFuturo - meta)
    return r > 0 ? Math.ceil(r) : 0
  }

  const filasHistorial = todas
    .filter((x) => h[x.c])
    .sort((a, b) => (h[a.c].per || '').localeCompare(h[b.c].per || '') || a.s - b.s)

  const puntos = puntosGraficaPapa(todas, h, plan.valor.plan, config.valor.notaSup, semestre.valor.evals)

  const [periodoCierre, setPeriodoCierre] = useState('')

  function cerrarPeriodo() {
    const periodo = periodoCierre.trim()
    if (!periodo || p.papa == null) return
    const nuevo: SnapshotPapa = { periodo, papa: p.papa, creditos: p.creditos, fecha: new Date().toISOString().slice(0, 10) }
    plan.set((prev) => ({ ...prev, snapshotsPapa: [...prev.snapshotsPapa, nuevo] }))
    setPeriodoCierre('')
  }

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <div className="rounded-lg border border-linea bg-blanco p-3.5">
          <h2 className="text-base font-semibold">Promedios</h2>
          <div className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
            <div>
              <b className="block text-lg">{fmt(p.papa)}</b>PAPA actual ({p.creditos} cr)
            </div>
            <div>
              <b className="block text-lg">{fmt(soloAprobadas)}</b>solo aprobadas ({creditosAprobadas} cr)
            </div>
            {hayProyeccion && (
              <div>
                <b className="block text-lg">{fmt(pp.papa)}</b>con las parciales de este semestre
              </div>
            )}
            <div>
              <b className="block text-lg">{fmt(papaConPlan)}</b>al final del plan a {config.valor.notaSup.toFixed(1)}
            </div>
          </div>
          <p className="mt-2 text-xs text-tinta-2">
            El PAPA pondera por créditos e incluye reprobadas. Las validaciones no tienen nota y no entran.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-papel-2 pt-2.5">
            <input
              value={periodoCierre}
              onChange={(e) => setPeriodoCierre(e.target.value)}
              placeholder="2026-2S"
              className="w-24 rounded border border-linea px-2 py-1 text-sm"
            />
            <button type="button" onClick={cerrarPeriodo} disabled={!periodoCierre.trim()} className="rounded-md border border-tinta px-2.5 py-1 text-sm disabled:opacity-50">
              Cerrar periodo
            </button>
            <span className="text-xs text-tinta-2">guarda una foto del PAPA de hoy ({fmt(p.papa)}), para ver la trayectoria real más adelante</span>
          </div>
        </div>

        <div className="rounded-lg border border-linea bg-blanco p-3.5">
          <h2 className="text-base font-semibold">Meta: PAPA {meta.toFixed(1)}</h2>
          <p className="mt-1.5 text-sm">{mensaje}</p>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-tinta-2">
                <th className="pb-1 font-medium">Si de aquí en adelante promedias…</th>
                <th className="pb-1 text-right font-medium">créditos para llegar a {meta.toFixed(1)}</th>
                <th className="pb-1 text-right font-medium">≈ semestres (al tope de {config.valor.maxCr})</th>
              </tr>
            </thead>
            <tbody>
              {METAS_TABLA.map((g) => (
                <tr key={g} className="border-t border-papel-2">
                  <td className="py-1">{g.toFixed(1)}</td>
                  <td className="py-1 text-right">{creditosParaMeta(g)}</td>
                  <td className="py-1 text-right">{Math.ceil(creditosParaMeta(g) / config.valor.maxCr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-lg border border-linea bg-blanco p-3.5">
          <h2 className="text-base font-semibold">PAPA en el tiempo</h2>
          <PapaChart puntos={puntos} metaPapa={meta} />
          <p className="mt-1 text-xs text-tinta-2">
            Puntos llenos: real. Vacíos: proyección asumiendo {config.valor.notaSup.toFixed(1)} en lo no calificado
            (cámbialo en el Planeador).
          </p>
        </div>

        <div className="rounded-lg border border-linea bg-blanco p-3.5">
          <h2 className="text-base font-semibold">Historial con nota</h2>
          {filasHistorial.length === 0 ? (
            <p className="mt-1.5 text-sm text-tinta-2">Todavía no has registrado ninguna asignatura.</p>
          ) : (
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-tinta-2">
                  <th className="pb-1 font-medium">Asignatura</th>
                  <th className="pb-1 font-medium">Periodo</th>
                  <th className="pb-1 text-right font-medium">Cr</th>
                  <th className="pb-1 text-right font-medium">Nota</th>
                </tr>
              </thead>
              <tbody>
                {filasHistorial.map((x) => {
                  const d = h[x.c]
                  const borde =
                    d.e === 'aprobada' ? 'border-l-brote' : d.e === 'reprobada' ? 'border-l-oxido' : d.e === 'curso' ? 'border-l-sol' : 'border-l-piedra'
                  return (
                    <tr key={x.c} className={`border-t border-l-2 border-papel-2 ${borde}`}>
                      <td className="py-1 pl-1.5">{x.n}</td>
                      <td className="py-1">{d.per}</td>
                      <td className="py-1 text-right">{x.cr}</td>
                      <td className="py-1 text-right">{d.val ? 'suf.' : d.e === 'curso' ? 'en curso' : fmt(d.g)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {plan.valor.snapshotsPapa.length > 0 && (
          <div className="rounded-lg border border-linea bg-blanco p-3.5">
            <h2 className="text-base font-semibold">Historial de PAPA por periodo cerrado</h2>
            <p className="mt-1 text-xs text-tinta-2">
              Una foto fija de cuando cerraste cada periodo — no se recalcula aunque después edites una nota vieja.
            </p>
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-tinta-2">
                  <th className="pb-1 font-medium">Periodo</th>
                  <th className="pb-1 text-right font-medium">PAPA</th>
                  <th className="pb-1 text-right font-medium">Créditos</th>
                  <th className="pb-1 font-medium">Cerrado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {plan.valor.snapshotsPapa.map((s, i) => (
                  <tr key={i} className="border-t border-papel-2">
                    <td className="py-1">{s.periodo}</td>
                    <td className="py-1 text-right">{s.papa.toFixed(2)}</td>
                    <td className="py-1 text-right">{s.creditos}</td>
                    <td className="py-1">{s.fecha}</td>
                    <td className="py-1 text-right">
                      <button
                        type="button"
                        onClick={() => plan.set((prev) => ({ ...prev, snapshotsPapa: prev.snapshotsPapa.filter((_, j) => j !== i) }))}
                        aria-label="Quitar"
                        className="text-tinta-2"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
