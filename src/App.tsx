import { useState } from 'react'
import { Kpis } from './components/Kpis'
import { Tabs, type TabId } from './components/Tabs'
import { ToastProvider } from './components/Toast'
import {
  catalogoCompleto,
  creditosAprobadosDelPlan,
  creditosDisponibles,
  creditosPendientesPorAprobar,
  papa,
} from './domain/logic'
import { Horario } from './features/horario'
import { Malla } from './features/malla'
import { Notas } from './features/notas'
import { Planeador } from './features/planeador'
import { Semestre } from './features/semestre'
import { AppStateProvider, useAppState } from './storage/AppStateContext'

function Contenido({ tab, onCambiarTab }: { tab: TabId; onCambiarTab: (t: TabId) => void }) {
  const { historial, catalogo, config } = useAppState()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const resultadoPapa = papa(todas, historial.valor)
  const aprobados = creditosAprobadosDelPlan(todas, historial.valor)
  const enCurso = todas.filter((x) => historial.valor[x.c]?.e === 'curso').reduce((a, x) => a + x.cr, 0)
  const pendientes = creditosPendientesPorAprobar(todas, historial.valor)
  const disponibles = creditosDisponibles(config.valor.cupo + config.valor.adic, pendientes)

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-16 pt-5">
      <header className="flex flex-wrap items-end gap-x-8 gap-y-3 border-b-2 border-surco pb-3.5">
        <div>
          <h1 className="text-xl font-semibold">Ingeniería Agrícola — plan 2016 (Acuerdo 30)</h1>
          <p className="text-xs text-tinta-2">UNAL Bogotá · 180 créditos del plan + 16 de nivelación</p>
        </div>
        <div className="ml-auto">
          <Kpis papa={resultadoPapa.papa} aprobados={aprobados} enCurso={enCurso} pendientes={180 - aprobados} margenCupo={disponibles} />
        </div>
      </header>

      <Tabs activa={tab} onCambiar={onCambiarTab} />

      {tab === 'malla' && <Malla />}
      {tab === 'semestre' && <Semestre />}
      {tab === 'plan' && <Planeador />}
      {tab === 'notas' && <Notas />}
      {tab === 'horario' && <Horario />}
      {tab !== 'malla' && tab !== 'semestre' && tab !== 'plan' && tab !== 'notas' && tab !== 'horario' && (
        <p className="text-sm text-tinta-2">Esta pantalla se construye en el siguiente paso de Hito 1.</p>
      )}
    </div>
  )
}

function App() {
  const [tab, setTab] = useState<TabId>('malla')
  return (
    <AppStateProvider>
      <ToastProvider>
        <Contenido tab={tab} onCambiarTab={setTab} />
      </ToastProvider>
    </AppStateProvider>
  )
}

export default App
