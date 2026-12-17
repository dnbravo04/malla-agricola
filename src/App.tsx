import { useState } from 'react'
import { AvisoCupo } from './components/AvisoCupo'
import { AvisoPapa } from './components/AvisoPapa'
import { CuentaHeader } from './components/CuentaHeader'
import { Kpis } from './components/Kpis'
import { MigrationBanner } from './components/MigrationBanner'
import { Tabs, type TabId } from './components/Tabs'
import { ToastProvider } from './components/Toast'
import {
  catalogoCompleto,
  creditosAprobadosDelPlan,
  notasProyectadas,
  papa,
  proximaEvaluacion,
  resumenCupo,
} from './domain/logic'
import { Ajustes } from './features/ajustes'
import { Horario } from './features/horario'
import { Malla } from './features/malla'
import { Notas } from './features/notas'
import { Optativas } from './features/optativas'
import { Planeador } from './features/planeador'
import { Semestre } from './features/semestre'
import { AuthProvider, useAuth } from './lib/AuthContext'
import { AppStateProvider, useAppState } from './storage/AppStateContext'

function Contenido({ tab, onCambiarTab }: { tab: TabId; onCambiarTab: (t: TabId) => void }) {
  const { historial, catalogo, semestre, config } = useAppState()
  const { usuario } = useAuth()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const resultadoPapa = papa(todas, historial.valor)
  const papaProyectado = papa(todas, historial.valor, notasProyectadas(todas, historial.valor, semestre.valor.evals)).papa
  const aprobados = creditosAprobadosDelPlan(todas, historial.valor)
  const enCurso = todas.filter((x) => historial.valor[x.c]?.e === 'curso').reduce((a, x) => a + x.cr, 0)
  const cupo = resumenCupo(todas, historial.valor, config.valor.ajusteCupo ?? 0)
  const proxima = proximaEvaluacion(todas, historial.valor, semestre.valor.evals, new Date())

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-16 pt-5">
      <header className="flex flex-wrap items-end gap-x-8 gap-y-3 border-b-2 border-surco pb-3.5">
        <div>
          <h1 className="text-xl font-semibold">Ingeniería Agrícola — plan 2016 (Acuerdo 30)</h1>
          <p className="text-xs text-tinta-2">UNAL Bogotá · 180 créditos del plan + 16 de nivelación</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:ml-auto sm:w-auto sm:flex-row sm:items-start sm:gap-8">
          <Kpis papa={resultadoPapa.papa} aprobados={aprobados} enCurso={enCurso} pendientes={180 - aprobados} margenCupo={cupo.margen} cupoEstimado={!config.valor.cupoCalibrado} proxima={proxima ?? undefined} />
          <CuentaHeader />
        </div>
      </header>

      <div className="mt-3.5 empty:hidden">
        <AvisoPapa real={resultadoPapa.papa} proyectado={papaProyectado} />
      </div>
      <div className="mt-3.5 empty:hidden">
        <AvisoCupo cupo={cupo} calibrado={!!config.valor.cupoCalibrado} />
      </div>

      {usuario && (
        <div className="mt-3.5">
          <MigrationBanner uid={usuario.uid} />
        </div>
      )}

      <Tabs activa={tab} onCambiar={onCambiarTab} />

      {tab === 'malla' && <Malla />}
      {tab === 'semestre' && <Semestre />}
      {tab === 'plan' && <Planeador />}
      {tab === 'notas' && <Notas />}
      {tab === 'horario' && <Horario />}
      {tab === 'opt' && <Optativas />}
      {tab === 'ajustes' && <Ajustes />}
    </div>
  )
}

function App() {
  const [tab, setTab] = useState<TabId>('malla')
  return (
    <AuthProvider>
      <AppStateProvider>
        <ToastProvider>
          <Contenido tab={tab} onCambiarTab={setTab} />
        </ToastProvider>
      </AppStateProvider>
    </AuthProvider>
  )
}

export default App
