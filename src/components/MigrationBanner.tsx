import { useEffect, useState } from 'react'
import { hayDatosLocalesParaMigrar, leerDatosLocales, migrarDatosLocales, remotoTieneDatos, type DatosLocales } from '../storage/migracion'
import { useAppState } from '../storage/AppStateContext'
import { guardarRespaldo } from '../storage/respaldo'
import { useToast } from './Toast'

/** Aparece solo al loguearse si hay datos de invitado que valga la pena subir. Nunca automático. */
export function MigrationBanner({ uid }: { uid: string }) {
  const mostrarToast = useToast()
  const { config, historial, semestre, plan, catalogo } = useAppState()
  const [datos, setDatos] = useState<DatosLocales | null>(null)
  const [oculto, setOculto] = useState(false)
  const [subiendo, setSubiendo] = useState(false)

  useEffect(() => {
    let cancelado = false
    leerDatosLocales().then((d) => {
      if (!cancelado && hayDatosLocalesParaMigrar(d)) setDatos(d)
    })
    return () => {
      cancelado = true
    }
  }, [])

  if (!datos || oculto) return null

  async function subir() {
    if (!datos) return
    setSubiendo(true)
    try {
      if (await remotoTieneDatos(uid)) {
        if (!confirm('Ya tienes datos guardados en tu cuenta. ¿Reemplazarlos con los de este dispositivo (invitado)?')) {
          setSubiendo(false)
          return
        }
        // Lo que hay en la nube (lo que muestra la app con la sesión iniciada) queda como respaldo restaurable.
        await guardarRespaldo(uid, {
          config: config.valor,
          historial: historial.valor,
          semestre: semestre.valor,
          plan: plan.valor,
          catalogo: catalogo.valor,
        })
      }
      await migrarDatosLocales(uid, datos)
      mostrarToast('Datos subidos a tu cuenta')
      setOculto(true)
    } catch {
      mostrarToast('No se pudo subir — revisa tu conexión e intenta de nuevo')
    } finally {
      setSubiendo(false)
    }
  }

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-plan bg-plan-2 px-3.5 py-2.5 text-sm">
      <span>Tienes datos guardados en este dispositivo como invitado. ¿Los subes a tu cuenta?</span>
      <div className="ml-auto flex gap-1.5">
        <button
          type="button"
          onClick={subir}
          disabled={subiendo}
          className="rounded-md border border-plan bg-blanco px-2.5 py-1 text-plan-txt disabled:opacity-50"
        >
          {subiendo ? 'Subiendo…' : 'Subir'}
        </button>
        <button type="button" onClick={() => setOculto(true)} className="rounded-md border border-linea px-2.5 py-1 text-tinta-2">
          Ahora no
        </button>
      </div>
    </div>
  )
}
