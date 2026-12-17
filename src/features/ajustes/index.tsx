import { useState } from 'react'
import { useDraftValue } from '../../components/useDraftValue'
import { EtiquetaFuente } from '../../components/EtiquetaFuente'
import { useToast } from '../../components/Toast'
import { COMP } from '../../domain/data'
import { CATALOGO_INICIAL, CONFIG_INICIAL, HISTORIAL_INICIAL, PLAN_INICIAL, SEMESTRE_INICIAL } from '../../domain/documentos'
import { catalogoCompleto, fuentePrerrequisitos, porCodigo, prerrequisitos, resumenCupo } from '../../domain/logic'
import { historialACsv, historialAMarkdown } from '../../domain/exportadores'
import { importarRespaldoPrototipo } from '../../domain/importador'
import type { Componente } from '../../domain/types'
import { useAuth } from '../../lib/AuthContext'
import { useAppState } from '../../storage/AppStateContext'
import { borrarDatosLocales } from '../../storage/idb'
import type { DatosLocales } from '../../storage/migracion'
import { guardarRespaldo, listarRespaldos, type Respaldo } from '../../storage/respaldo'
import { Apariencia } from './Apariencia'
import { NotificacionesToggle } from './NotificacionesToggle'

export function Ajustes() {
  const { historial, catalogo, plan, semestre, config } = useAppState()
  const { usuario } = useAuth()
  const mostrarToast = useToast()
  const todas = catalogoCompleto(catalogo.valor.custom)

  const cupo = useDraftValue(String(config.valor.cupo), (v) => config.set((p) => ({ ...p, cupo: Number(v) || 0 })))
  const adic = useDraftValue(String(config.valor.adic), (v) => config.set((p) => ({ ...p, adic: Number(v) || 0 })))
  const disp = useDraftValue(String(config.valor.disp), (v) => config.set((p) => ({ ...p, disp: Number(v) || 0 })))
  const metaPapa = useDraftValue(String(config.valor.metaPapa), (v) => config.set((p) => ({ ...p, metaPapa: Number(v) || 4.3 })))

  const rc = resumenCupo(todas, historial.valor, config.valor.ajusteCupo ?? 0)
  const ajusteCupo = useDraftValue(String(config.valor.ajusteCupo ?? 0), (v) =>
    config.set((p) => ({ ...p, ajusteCupo: Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0 })),
  )

  const [nombre, setNombre] = useState('')
  const [codigo, setCodigo] = useState('')
  const [creditosNuevo, setCreditosNuevo] = useState('3')
  const [componente, setComponente] = useState<Componente>('LE')
  const [semestreNuevo, setSemestreNuevo] = useState('3')

  function agregarAsignatura() {
    if (!nombre.trim()) {
      mostrarToast('Ponle nombre')
      return
    }
    const c = codigo.trim() || `X${Date.now()}`
    if (porCodigo(todas, c)) {
      mostrarToast('Ese código ya existe')
      return
    }
    catalogo.set((prev) => ({
      ...prev,
      custom: [...prev.custom, { c, n: nombre.trim(), cr: Number(creditosNuevo) || 3, k: componente, s: Number(semestreNuevo) || 3, p: [], custom: true }],
    }))
    setNombre('')
    setCodigo('')
    mostrarToast('Agregada a la malla')
  }

  const [asignaturaPre, setAsignaturaPre] = useState('')
  const codigoSeleccionado = asignaturaPre || todas.find((x) => x.s > 0)?.c || ''
  const asignaturaSel = porCodigo(todas, codigoSeleccionado)
  const [preTexto, setPreTexto] = useState(() => (asignaturaSel ? prerrequisitos(asignaturaSel, catalogo.valor.pre).join(', ') : ''))

  function guardarPrerrequisitos() {
    const lista = preTexto
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    catalogo.set((prev) => ({ ...prev, pre: { ...prev.pre, [codigoSeleccionado]: lista } }))
    mostrarToast('Prerrequisitos guardados')
  }

  const [json, setJson] = useState('')

  function exportar() {
    const respaldo = { config: config.valor, historial: historial.valor, semestre: semestre.valor, plan: plan.valor, catalogo: catalogo.valor }
    const texto = JSON.stringify(respaldo, null, 1)
    setJson(texto)
    navigator.clipboard?.writeText(texto).then(
      () => mostrarToast('Copiado'),
      () => mostrarToast('Cópialo del cuadro'),
    )
  }

  function descargarCsv() {
    const csv = historialACsv(todas, historial.valor)
    const enlace = document.createElement('a')
    enlace.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    enlace.download = 'malla-agricola-historial.csv'
    enlace.click()
    URL.revokeObjectURL(enlace.href)
  }

  function copiarMarkdown() {
    const md = historialAMarkdown(todas, historial.valor)
    navigator.clipboard?.writeText(md).then(
      () => mostrarToast('Copiado — pégalo en Notion'),
      () => mostrarToast('No se pudo copiar'),
    )
  }

  const uid = usuario?.uid ?? null

  function estadoActual(): DatosLocales {
    return { config: config.valor, historial: historial.valor, semestre: semestre.valor, plan: plan.valor, catalogo: catalogo.valor }
  }

  function reemplazarTodo(d: DatosLocales) {
    config.set(() => d.config)
    historial.set(() => d.historial)
    semestre.set(() => d.semestre)
    plan.set(() => d.plan)
    catalogo.set(() => d.catalogo)
  }

  async function borrarTodo() {
    if (!confirm('¿Borrar todo y volver a empezar? Antes se guarda un respaldo que puedes restaurar.')) return
    await guardarRespaldo(uid, estadoActual())
    reemplazarTodo({
      config: CONFIG_INICIAL,
      historial: HISTORIAL_INICIAL,
      semestre: SEMESTRE_INICIAL,
      plan: PLAN_INICIAL,
      catalogo: CATALOGO_INICIAL,
    })
    mostrarToast('Borrado. Hay un respaldo de lo anterior.')
  }

  const [respaldos, setRespaldos] = useState<Respaldo[] | null>(null)

  async function verRespaldos() {
    try {
      setRespaldos(await listarRespaldos(uid))
    } catch {
      mostrarToast('No se pudieron leer los respaldos — revisa tu conexión')
    }
  }

  async function restaurarRespaldo(respaldo: Respaldo) {
    const fecha = new Date(respaldo.fecha).toLocaleString('es-CO')
    if (!confirm(`¿Restaurar el respaldo del ${fecha}? Lo que tienes ahora se guarda como un respaldo nuevo.`)) return
    await guardarRespaldo(uid, estadoActual())
    reemplazarTodo(respaldo.datos)
    setRespaldos(null)
    mostrarToast('Respaldo restaurado')
  }

  async function importarPrototipo() {
    let datos: unknown
    try {
      datos = JSON.parse(json)
    } catch {
      mostrarToast('Ese JSON no es válido')
      return
    }
    const r = importarRespaldoPrototipo(datos)
    if (!r.ok) {
      mostrarToast(r.error)
      return
    }
    await guardarRespaldo(uid, estadoActual())
    reemplazarTodo(r.datos)
    mostrarToast('Respaldo cargado. Lo que había quedó como respaldo anterior.')
  }

  return (
    <section className="flex flex-col gap-4">
      <Apariencia />
      {usuario && (
        <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
          <h2 className="text-base font-semibold">Cuenta</h2>
          <p className="mt-1 text-sm text-tinta-2">
            Sesión iniciada como <b>{usuario.email}</b>. Tus datos viven en la nube; este dispositivo también guarda una
            copia local de cuando eras invitado (si la hubo).
          </p>
          <button
            type="button"
            onClick={() => {
              if (!confirm('¿Borrar los datos guardados en este dispositivo como invitado? Tu cuenta en la nube no se toca.')) return
              borrarDatosLocales().then(() => mostrarToast('Datos locales de invitado borrados'))
            }}
            className="mt-2 rounded-md border border-oxido px-3 py-1.5 text-sm text-oxido"
          >
            Borrar datos locales de invitado
          </button>
          <NotificacionesToggle uid={usuario.uid} />
        </div>
      )}

      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">Cupo de créditos</h2>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Campo label="Cupo total según SIA (referencia)" draft={cupo} />
          <Campo label="Adicionales según SIA (referencia)" draft={adic} />
          <Campo label="Disponibles según SIA (referencia)" draft={disp} />
          <Campo label="Meta de PAPA" draft={metaPapa} step={0.1} />
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2 rounded-md bg-papel-2 p-2.5">
          <Campo label="Ajuste al margen (créditos, puede ser negativo)" draft={ajusteCupo} />
          <label className="flex items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={!!config.valor.cupoCalibrado}
              onChange={(e) => config.set((p) => ({ ...p, cupoCalibrado: e.target.checked }))}
            />
            Ya lo comparé con mi SIA y coincide
          </label>
          <p className="basis-full text-xs text-tinta-2">
            El margen es una estimación hasta que lo compares con el SIA (¿cuenta la nivelación para el adicional? ¿está
            todo tu historial cargado?). Mientras no lo marques como calibrado, el aviso de cupo es ámbar, no rojo. Si
            difiere, escribe aquí la diferencia para ajustarlo.
          </p>
        </div>
        <table className="mt-3 text-sm">
          <tbody>
            <tr>
              <td className="pr-4">Cupo (180 + adicional + 16 de nivelación)</td>
              <td className="text-right font-semibold">{rc.cupo}</td>
            </tr>
            <tr>
              <td className="pr-4 text-tinta-2">· adicional ganado (2 por crédito aprobado, tope 80)</td>
              <td className="text-right">{rc.adicional}</td>
            </tr>
            <tr>
              <td className="pr-4">Inscritos en todos los intentos</td>
              <td className="text-right">− {rc.consumidos}</td>
            </tr>
            <tr>
              <td className="pr-4">Disponibles</td>
              <td className="text-right font-semibold">{rc.cupo - rc.consumidos}</td>
            </tr>
            <tr>
              <td className="pr-4">Falta por inscribir para graduarte</td>
              <td className="text-right">− {rc.porInscribir}</td>
            </tr>
            <tr className="border-t border-papel-2">
              <td className="pr-4">Margen{config.valor.cupoCalibrado ? '' : ' (estimado)'}</td>
              <td className={`text-right font-semibold ${rc.margen < 0 && config.valor.cupoCalibrado ? 'text-oxido' : ''}`}>
                {rc.margen}
                {rc.ajuste !== 0 && <span className="font-normal text-tinta-2"> (incluye ajuste de {rc.ajuste})</span>}
              </td>
            </tr>
          </tbody>
        </table>
        <p className="mt-2 text-xs text-tinta-2">
          Calculado con el Acuerdo 008 de 2008: art. 11 (cupo), 12 y 29 (lo inscrito y lo validado se descuenta), 16 (una
          cancelación descuenta salvo que fuera antes de terminar la 2.ª semana o autorizada: márcala en la Malla). No
          aplica el parágrafo 2 del art. 29 (validación tras reprobar, solo descuenta el 50%). Las cifras del SIA quedan
          como referencia para comparar: si no coinciden, revisa el historial de intentos de cada asignatura.
        </p>
      </div>

      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">Agregar asignatura (libre elección, optativa, profundización)</h2>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <label className="mb-0.5 block text-xs text-tinta-2">Nombre</label>
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} className="w-full rounded border border-linea px-2 py-1" />
          </div>
          <div>
            <label className="mb-0.5 block text-xs text-tinta-2">Código</label>
            <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="2015970" className="w-full rounded border border-linea px-2 py-1" />
          </div>
          <div>
            <label className="mb-0.5 block text-xs text-tinta-2">Créditos</label>
            <input value={creditosNuevo} onChange={(e) => setCreditosNuevo(e.target.value)} className="w-full rounded border border-linea px-2 py-1" />
          </div>
          <div>
            <label className="mb-0.5 block text-xs text-tinta-2">Componente</label>
            <select value={componente} onChange={(e) => setComponente(e.target.value as Componente)} className="w-full rounded border border-linea bg-blanco px-2 py-1">
              <option value="LE">Libre elección</option>
              <option value="FOpt">Fund. optativa</option>
              <option value="DOpt">Disciplinar optativa</option>
              <option value="NIV">Nivelación</option>
            </select>
          </div>
          <div>
            <label className="mb-0.5 block text-xs text-tinta-2">Semestre sugerido</label>
            <input value={semestreNuevo} onChange={(e) => setSemestreNuevo(e.target.value)} className="w-full rounded border border-linea px-2 py-1" />
          </div>
          <div className="flex items-end">
            <button type="button" onClick={agregarAsignatura} className="rounded-md border border-tinta bg-tinta px-3 py-1.5 text-sm text-papel">
              Agregar
            </button>
          </div>
        </div>
        {catalogo.valor.custom.length > 0 && (
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-tinta-2">
                <th className="pb-1 font-medium">Asignatura</th>
                <th className="pb-1 font-medium">Código</th>
                <th className="pb-1 font-medium">Comp.</th>
                <th className="pb-1 text-right font-medium">Cr</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {catalogo.valor.custom.map((x) => (
                <tr key={x.c} className="border-t border-papel-2">
                  <td className="py-1">{x.n}</td>
                  <td className="py-1">{x.c}</td>
                  <td className="py-1">{COMP[x.k]}</td>
                  <td className="py-1 text-right">{x.cr}</td>
                  <td className="py-1 text-right">
                    <button
                      type="button"
                      onClick={() => catalogo.set((prev) => ({ ...prev, custom: prev.custom.filter((y) => y.c !== x.c) }))}
                      className="rounded-md border border-linea px-2 py-0.5 text-xs text-tinta-2"
                    >
                      eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">Editar prerrequisitos</h2>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr_auto]">
          <div>
            <label className="mb-0.5 block text-xs text-tinta-2">Asignatura</label>
            <select
              value={codigoSeleccionado}
              onChange={(e) => {
                setAsignaturaPre(e.target.value)
                const x = porCodigo(todas, e.target.value)
                setPreTexto(x ? prerrequisitos(x, catalogo.valor.pre).join(', ') : '')
              }}
              className="w-full rounded border border-linea bg-blanco px-2 py-1"
            >
              {todas
                .filter((x) => x.s > 0)
                .map((x) => (
                  <option key={x.c} value={x.c}>
                    {x.n} ({x.c})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="mb-0.5 block text-xs text-tinta-2">
              Prerrequisitos (códigos separados por coma; A|B = A o B; vacío = ninguno){' '}
              {codigoSeleccionado && (
                asignaturaSel && <EtiquetaFuente fuente={fuentePrerrequisitos(asignaturaSel, catalogo.valor.pre)} />
              )}
            </label>
            <input value={preTexto} onChange={(e) => setPreTexto(e.target.value)} className="w-full rounded border border-linea px-2 py-1" />
          </div>
          <div className="flex items-end">
            <button type="button" onClick={guardarPrerrequisitos} className="rounded-md border border-tinta px-3 py-1.5 text-sm">
              Guardar
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">Exportar historial</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={descargarCsv} className="rounded-md border border-tinta px-3 py-1.5 text-sm">
            Descargar CSV
          </button>
          <button type="button" onClick={copiarMarkdown} className="rounded-md border border-tinta px-3 py-1.5 text-sm">
            Copiar Markdown (Notion)
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">Respaldo</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={exportar} className="rounded-md border border-tinta px-3 py-1.5 text-sm">
            Copiar respaldo (JSON)
          </button>
          <button type="button" onClick={importarPrototipo} className="rounded-md border border-tinta px-3 py-1.5 text-sm">
            Cargar el JSON de abajo
          </button>
          <button type="button" onClick={verRespaldos} className="rounded-md border border-tinta px-3 py-1.5 text-sm">
            Ver respaldos automáticos
          </button>
          <button type="button" onClick={borrarTodo} className="rounded-md border border-oxido px-3 py-1.5 text-sm text-oxido">
            Borrar todo
          </button>
        </div>
        {respaldos && (
          <div className="mt-2 rounded-md bg-papel-2 p-2.5 text-sm">
            {respaldos.length === 0 ? (
              <p className="text-tinta-2">Todavía no hay respaldos: se crean solos antes de Borrar todo, Cargar o restaurar.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {respaldos.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-2">
                    <span>{new Date(r.fecha).toLocaleString('es-CO')}</span>
                    <span className="text-xs text-tinta-2">{Object.keys(r.datos.historial).length} asignaturas en el historial</span>
                    <button type="button" onClick={() => restaurarRespaldo(r)} className="ml-auto rounded-md border border-tinta px-2.5 py-1 text-xs">
                      Restaurar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <p className="mt-2 text-xs text-tinta-2">
          "Cargar" acepta tanto un respaldo de esta app como el JSON exportado del prototipo original — las fechas y
          días del prototipo quedan marcados como inferidos. Antes de "Cargar" y de "Borrar todo" se guarda
          automáticamente un respaldo de lo que había ({usuario ? 'en tu cuenta' : 'en este dispositivo'}); se guardan los
          últimos 5, y al restaurar uno, lo actual queda como respaldo nuevo.
        </p>
        <textarea
          value={json}
          onChange={(e) => setJson(e.target.value)}
          placeholder="Pega aquí un respaldo para restaurarlo"
          className="mt-2 h-24 w-full rounded border border-linea p-2 font-mono text-xs"
        />
      </div>
    </section>
  )
}

function Campo({ label, draft, step }: { label: string; draft: ReturnType<typeof useDraftValue<string>>; step?: number }) {
  return (
    <div>
      <label className="mb-0.5 block text-xs text-tinta-2">{label}</label>
      <input
        type="number"
        step={step}
        value={draft.borrador}
        onChange={(e) => draft.setBorrador(e.target.value)}
        onBlur={draft.onBlur}
        onKeyDown={draft.onKeyDown}
        className="w-full rounded border border-linea px-2 py-1"
      />
    </div>
  )
}
