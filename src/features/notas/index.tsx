import { useState } from 'react'
import type { SnapshotPapa } from '../../domain/documentos'
import { AvisoPapa } from '../../components/AvisoPapa'
import { EstadoBadge } from '../../components/EstadoBadge'
import {
  catalogoCompleto,
  filasHistorial,
  notasProyectadas,
  papa,
  papaFinal,
  promedioAcademico,
  puntosGraficaPapa,
} from '../../domain/logic'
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
  const pa = promedioAcademico(todas, h)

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
    if (promedioFuturo <= meta) return meta * p.creditos - p.suma > 0 ? Infinity : 0
    const r = (meta * p.creditos - p.suma) / (promedioFuturo - meta)
    return r > 0 ? Math.ceil(r) : 0
  }

  const filas = filasHistorial(todas, h)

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
        <AvisoPapa real={p.papa} proyectado={hayProyeccion ? pp.papa : null} />
        <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
          <h2 className="text-base font-semibold">Promedios</h2>
          <div className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
            <div>
              <b className="block text-lg">{fmt(p.papa)}</b>PAPA ({p.creditos} cr)
            </div>
            <div>
              <b className="block text-lg">{fmt(pa.papa)}</b>promedio académico ({pa.creditos} cr)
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
            PAPA (art. 42): todas las definitivas de todas las veces que cursaste cada asignatura, reprobadas incluidas.
            Promedio académico (art. 41): solo la última definitiva de cada una. Las validaciones sin nota no entran en
            ninguno.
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

        <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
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
                  <td className="py-1 text-right">{Number.isFinite(creditosParaMeta(g)) ? creditosParaMeta(g) : 'no alcanza'}</td>
                  <td className="py-1 text-right">
                    {Number.isFinite(creditosParaMeta(g)) ? Math.ceil(creditosParaMeta(g) / config.valor.maxCr) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
          <h2 className="text-base font-semibold">PAPA en el tiempo</h2>
          <PapaChart puntos={puntos} metaPapa={meta} />
          <p className="mt-1 text-xs text-tinta-2">
            Puntos llenos: real. Vacíos: proyección asumiendo {config.valor.notaSup.toFixed(1)} en lo no calificado
            (cámbialo en el Planeador).
          </p>
        </div>

        <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
          <h2 className="text-base font-semibold">Historial con nota</h2>
          {filas.length === 0 ? (
            <p className="mt-1.5 text-sm text-tinta-2">Todavía no has registrado ninguna asignatura.</p>
          ) : (
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-tinta-2">
                  <th className="pb-1 font-medium">Asignatura</th>
                  <th className="pb-1 font-medium">Periodo</th>
                  <th className="pb-1 font-medium">Estado</th>
                  <th className="pb-1 text-right font-medium">Cr</th>
                  <th className="pb-1 text-right font-medium">Nota</th>
                </tr>
              </thead>
              <tbody>
                {filas.map(({ asignatura: x, intento: d, actual }) => {
                  const borde =
                    d.e === 'aprobada' ? 'border-l-brote' : d.e === 'reprobada' ? 'border-l-oxido' : d.e === 'curso' ? 'border-l-sol' : 'border-l-piedra'
                  return (
                    <tr key={`${x.c}-${d.per}-${actual}`} className={`border-t border-l-2 border-papel-2 ${borde}`}>
                      <td className="py-1 pl-1.5">{x.n}</td>
                      <td className="py-1">{d.per}</td>
                      <td className="py-1">
                        <EstadoBadge estado={d.e} />
                      </td>
                      <td className="py-1 text-right">{x.cr}</td>
                      <td className="py-1 text-right">{d.g != null ? fmt(d.g) : d.val ? 'suf.' : '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {plan.valor.snapshotsPapa.length > 0 && (
          <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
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
