import { useAuth } from '../lib/AuthContext'
import { useAppState } from '../storage/AppStateContext'
import type { EstadoGuardado } from '../storage/usePersistedState'
import { useToast } from './Toast'

const TEXTO_ESTADO: Record<EstadoGuardado, string> = {
  cargando: 'Cargando…',
  guardando: 'Guardando…',
  guardado: 'Guardado en este dispositivo',
  sincronizado: 'Sincronizado',
  sin_conexion: 'Sin conexión, guardado local',
  error: 'Error al guardar',
}

/** Del peor al mejor: si una sola sección tiene error, eso es lo que se muestra, no un "todo bien" engañoso. */
const PRIORIDAD: EstadoGuardado[] = ['error', 'guardando', 'cargando', 'sin_conexion', 'sincronizado', 'guardado']

function peorEstado(estados: EstadoGuardado[]): EstadoGuardado {
  for (const e of PRIORIDAD) if (estados.includes(e)) return e
  return 'sincronizado'
}

/** Botón de Google/cerrar sesión + indicador de sincronización (siempre texto, nunca solo color). */
export function CuentaHeader() {
  const { usuario, cargando, firebaseListo, iniciarSesionConGoogle, cerrarSesion } = useAuth()
  const { config, historial, semestre, plan, catalogo } = useAppState()
  const mostrarToast = useToast()

  if (cargando) return null

  const estado = peorEstado([config.estado, historial.estado, semestre.estado, plan.estado, catalogo.estado])

  return (
    <div className="flex flex-col items-start gap-1 text-sm sm:items-end">
      <div className="flex items-center gap-2">
        {usuario ? (
          <>
            <span className="text-tinta-2">{usuario.displayName ?? usuario.email}</span>
            <button
              type="button"
              onClick={() => cerrarSesion()}
              className="whitespace-nowrap rounded-md border border-linea px-3 py-1.5 text-sm text-tinta-2 hover:border-tinta-2 hover:text-tinta"
            >
              Cerrar sesión
            </button>
          </>
        ) : (
          firebaseListo && (
            <button
              type="button"
              onClick={() => iniciarSesionConGoogle().catch(() => mostrarToast('No se pudo iniciar sesión'))}
              className="whitespace-nowrap rounded-md border border-tinta px-3 py-1.5 text-sm hover:bg-papel-2"
            >
              Iniciar sesión con Google
            </button>
          )
        )}
      </div>
      <span className="text-xs text-tinta-2">{TEXTO_ESTADO[estado]}</span>
    </div>
  )
}
