import { useEffect, useState } from 'react'
import { useToast } from '../../components/Toast'
import { activarNotificaciones, estadoNotificaciones, type EstadoNotificaciones } from '../../lib/notificaciones'

const TEXTO: Record<EstadoNotificaciones, string> = {
  no_soportado: 'Este navegador no soporta notificaciones push.',
  sin_pedir: 'Avisa 7 y 1 día antes de una evaluación con fecha.',
  concedido: 'Notificaciones activadas.',
  denegado: 'Bloqueaste las notificaciones — actívalas desde los ajustes del navegador.',
}

export function NotificacionesToggle({ uid }: { uid: string }) {
  const mostrarToast = useToast()
  const [estado, setEstado] = useState<EstadoNotificaciones | null>(null)
  const [activando, setActivando] = useState(false)

  useEffect(() => {
    let cancelado = false
    estadoNotificaciones().then((e) => {
      if (!cancelado) setEstado(e)
    })
    return () => {
      cancelado = true
    }
  }, [])

  if (estado == null || estado === 'no_soportado') return null

  async function activar() {
    setActivando(true)
    try {
      const ok = await activarNotificaciones(uid)
      setEstado(ok ? 'concedido' : await estadoNotificaciones())
      mostrarToast(ok ? 'Notificaciones activadas' : 'No se pudo activar — revisa el permiso del navegador')
    } finally {
      setActivando(false)
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-papel-2 pt-2.5">
      {estado !== 'concedido' && (
        <button type="button" onClick={activar} disabled={activando} className="rounded-md border border-tinta px-2.5 py-1 text-sm disabled:opacity-50">
          {activando ? 'Activando…' : 'Activar notificaciones'}
        </button>
      )}
      <span className="text-xs text-tinta-2">{TEXTO[estado]}</span>
    </div>
  )
}
