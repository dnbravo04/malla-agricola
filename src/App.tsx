import { useState } from 'react'
import { CuentaHeader } from './components/CuentaHeader'
import { MigrationBanner } from './components/MigrationBanner'
import { BarraInferior, BarraLateral, SECCIONES, type TabId } from './components/Navegacion'
import { ToastProvider } from './components/Toast'
import { Ajustes } from './features/ajustes'
import { Horario } from './features/horario'
import { Inicio } from './features/inicio'
import { Malla } from './features/malla'
import { Notas } from './features/notas'
import { Optativas } from './features/optativas'
import { Planeador } from './features/planeador'
import { Semestre } from './features/semestre'
import { AuthProvider, useAuth } from './lib/AuthContext'
import { AppStateProvider } from './storage/AppStateContext'

function Contenido({ tab, onCambiarTab }: { tab: TabId; onCambiarTab: (t: TabId) => void }) {
  const { usuario } = useAuth()
  const titulo = SECCIONES.find((s) => s.id === tab)!.etiqueta

  return (
    <div className="flex min-h-screen">
      <BarraLateral activa={tab} onCambiar={onCambiarTab} pie={<CuentaHeader />} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-linea bg-papel/95 px-4 py-3 backdrop-blur lg:px-8">
          <h1 className="text-xl font-bold tracking-tight">{titulo}</h1>
          <div className="lg:hidden">
            <CuentaHeader />
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 pb-28 pt-4 lg:px-8 lg:pb-16">
          {usuario && (
            <div className="mb-4">
              <MigrationBanner uid={usuario.uid} />
            </div>
          )}
          <div key={tab} className="entrada">
            {tab === 'inicio' && <Inicio onIr={onCambiarTab} />}
            {tab === 'malla' && <Malla />}
            {tab === 'semestre' && <Semestre />}
            {tab === 'plan' && <Planeador />}
            {tab === 'notas' && <Notas />}
            {tab === 'horario' && <Horario />}
            {tab === 'opt' && <Optativas />}
            {tab === 'ajustes' && <Ajustes />}
          </div>
        </main>
      </div>
      <BarraInferior activa={tab} onCambiar={onCambiarTab} />
    </div>
  )
}

function App() {
  const [tab, setTab] = useState<TabId>('inicio')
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
