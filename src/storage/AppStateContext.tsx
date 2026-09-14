import { createContext, useContext, type ReactNode } from 'react'
import {
  CATALOGO_INICIAL,
  CONFIG_INICIAL,
  HISTORIAL_INICIAL,
  PLAN_INICIAL,
  SEMESTRE_INICIAL,
  type CatalogoDoc,
  type ConfigDoc,
  type PlanDoc,
  type SemestreDoc,
} from '../domain/documentos'
import type { Historial } from '../domain/types'
import { usePersistedState, type EstadoGuardado } from './usePersistedState'

export interface Seccion<T> {
  valor: T
  set: (actualizar: T | ((anterior: T) => T)) => void
  estado: EstadoGuardado
}

export interface AppState {
  config: Seccion<ConfigDoc>
  historial: Seccion<Historial>
  semestre: Seccion<SemestreDoc>
  plan: Seccion<PlanDoc>
  catalogo: Seccion<CatalogoDoc>
}

const AppStateContext = createContext<AppState | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [config, setConfig, estadoConfig] = usePersistedState('config', CONFIG_INICIAL)
  const [historial, setHistorial, estadoHistorial] = usePersistedState<Historial>('historial', HISTORIAL_INICIAL)
  const [semestre, setSemestre, estadoSemestre] = usePersistedState('semestre', SEMESTRE_INICIAL)
  const [plan, setPlan, estadoPlan] = usePersistedState('plan', PLAN_INICIAL)
  const [catalogo, setCatalogo, estadoCatalogo] = usePersistedState('catalogo', CATALOGO_INICIAL)

  const value: AppState = {
    config: { valor: config, set: setConfig, estado: estadoConfig },
    historial: { valor: historial, set: setHistorial, estado: estadoHistorial },
    semestre: { valor: semestre, set: setSemestre, estado: estadoSemestre },
    plan: { valor: plan, set: setPlan, estado: estadoPlan },
    catalogo: { valor: catalogo, set: setCatalogo, estado: estadoCatalogo },
  }

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

// Provider y hook viven juntos a propósito (el hook no tiene sentido sin su Provider); afecta solo al HMR, no a la corrección.
// eslint-disable-next-line react-refresh/only-export-components
export function useAppState(): AppState {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState debe usarse dentro de <AppStateProvider>')
  return ctx
}
