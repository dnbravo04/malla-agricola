import { useState, type ReactNode } from 'react'
import { useToast } from '../../components/Toast'
import { COMP } from '../../domain/data'
import {
  alternativas,
  catalogoCompleto,
  creditosAprobadosDelPlan,
  creditosDisciplinaresAprobados,
  descendientes,
  estadoAsignatura,
  fuentePrerrequisitos,
  porCodigo,
  prerrequisitos,
  estaAprobada,
  nivelacionNoExigible,
  periodoMasReciente,
  profundidad,
  redondearNota,
  registrarIntento,
  sePuedePlanear,
  siguienteNombrePeriodo,
  siguientePeriodoDesdeHistorial,
} from '../../domain/logic'
import type { EstadoAsignatura, Intento, Registro } from '../../domain/types'

type EstadoEditable = Registro['e']
import { useAppState } from '../../storage/AppStateContext'

const ROMANOS = ['nivelación', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

const TEXTO_ESTADO: Record<EstadoAsignatura, string> = {
  aprobada: 'Aprobada.',
  reprobada: 'Reprobada.',
  curso: 'La estás cursando.',
  cancelada: 'Cancelada.',
  disponible: 'Cumples los prerrequisitos: la puedes inscribir.',
  bloqueada: 'Bloqueada: te falta aprobar lo de abajo.',
}

interface ValoresFormulario {
  estadoSel: '' | EstadoEditable
  notaTexto: string
  periodo: string
  validacion: boolean
  sinDescuento: boolean
}

// Firma por valor del registro: si cambia (otra pestaña, Firestore, Cerrar semestre) el
// formulario se vuelve a montar con los datos nuevos; si llega un snapshot idéntico, no.
function firmaRegistro(r: Registro | undefined): string {
  return r ? [r.e, r.g, r.per, r.val ? 1 : 0, r.sinDescuento ? 1 : 0, r.previos?.length ?? 0].join('|') : '-'
}

const PERIODO = /^\d{4}-[12]S$/

function FormularioRegistro({
  registro,
  periodoReciente,
  periodoSiguiente,
  botones,
  onGuardar,
}: {
  registro: Registro | undefined
  /** Último periodo registrado en el historial: se propone para una materia sin registro. */
  periodoReciente: string
  /** Periodo que sigue al último registrado: se propone al volver a cursar una cerrada. */
  periodoSiguiente: string
  botones: ReactNode
  onGuardar: (v: ValoresFormulario) => void
}) {
  const [estadoSel, setEstadoSel] = useState<'' | EstadoEditable>(registro?.e ?? '')
  const [validacion, setValidacion] = useState(!!registro?.val)
  const [periodo, setPeriodo] = useState(registro?.per || periodoReciente)
  const [notaTexto, setNotaTexto] = useState(registro?.g != null ? String(registro.g) : '')
  const [sinDescuento, setSinDescuento] = useState(!!registro?.sinDescuento)

  const cerradoAntes = registro && registro.e !== 'curso' && registro.per ? registro : null
  const periodoValido = PERIODO.test(periodo)
  const admiteValidacion = estadoSel === 'aprobada' || estadoSel === 'reprobada'
  const nota = notaTexto === '' ? null : Number(notaTexto)
  const notaValida = nota == null || (!Number.isNaN(nota) && nota >= 0 && nota <= 5)
  const puedeGuardar = !estadoSel || (periodoValido && notaValida)

  function cambiarEstado(nuevo: '' | EstadoEditable) {
    setEstadoSel(nuevo)
    if (nuevo !== 'aprobada' && nuevo !== 'reprobada') setValidacion(false)
    // Volver a cursar una cerrada es un intento nuevo: se propone el periodo siguiente para no pisar el viejo.
    if (cerradoAntes && nuevo === 'curso' && periodo === cerradoAntes.per) setPeriodo(periodoSiguiente)
  }

  return (
    <div className="grid flex-none grid-cols-[auto_1fr] items-center gap-x-2.5 gap-y-2 text-sm lg:w-[320px]">
      <label htmlFor="d-estado">Estado</label>
      <select
        id="d-estado"
        value={estadoSel}
        onChange={(e) => cambiarEstado(e.target.value as '' | EstadoEditable)}
        className="rounded border border-linea bg-white px-1.5 py-1"
      >
        <option value="">{registro?.previos?.length ? 'Sin cursar (borra este intento)' : 'Sin cursar'}</option>
        <option value="curso">En curso</option>
        <option value="aprobada">Aprobada</option>
        <option value="reprobada">Reprobada</option>
        <option value="cancelada">Cancelada</option>
      </select>

      <label htmlFor="d-nota">Nota final</label>
      <input
        id="d-nota"
        type="number"
        step={0.1}
        min={0}
        max={5}
        placeholder={validacion ? 'vacía si no tiene nota' : '0.0 – 5.0'}
        value={notaTexto}
        disabled={!estadoSel || estadoSel === 'curso' || estadoSel === 'cancelada'}
        onChange={(e) => setNotaTexto(e.target.value)}
        className={`rounded border px-1.5 py-1 disabled:bg-papel-2 ${notaValida ? 'border-linea' : 'border-oxido'}`}
      />

      <label htmlFor="d-periodo">Periodo</label>
      <input
        id="d-periodo"
        placeholder="2026-2S"
        value={periodo}
        disabled={!estadoSel}
        onChange={(e) => setPeriodo(e.target.value.trim().toUpperCase())}
        className={`rounded border px-1.5 py-1 disabled:bg-papel-2 ${periodoValido || !estadoSel ? 'border-linea' : 'border-oxido'}`}
      />
      {estadoSel && !periodoValido && <p className="col-span-2 -mt-1 text-xs text-oxido">Formato: 2026-1S o 2026-2S.</p>}
      {estadoSel && periodoValido && cerradoAntes && periodo !== cerradoAntes.per && (
        <p className="col-span-2 -mt-1 text-xs text-tinta-2">
          Se guarda como un intento nuevo; el de {cerradoAntes.per} ({cerradoAntes.e}) sigue contando en el PAPA y el cupo.
        </p>
      )}

      <label htmlFor="d-val" title="Validación por suficiencia o por examen (art. 29)">
        Validación
      </label>
      <input
        id="d-val"
        type="checkbox"
        checked={validacion}
        disabled={!admiteValidacion}
        onChange={(e) => setValidacion(e.target.checked)}
        className="w-auto justify-self-start"
      />
      {validacion && (
        <p className="col-span-2 -mt-1 text-xs text-tinta-2">
          Con nota (validación por examen, art. 29) entra al PAPA como cualquier definitiva. Sin nota (p. ej. Inglés por
          suficiencia, que el SIA muestra como APROBADA) no entra al promedio.
        </p>
      )}

      {estadoSel === 'cancelada' && (
        <label className="col-span-2 flex items-start gap-1.5 text-xs text-tinta-2">
          <input type="checkbox" checked={sinDescuento} onChange={(e) => setSinDescuento(e.target.checked)} className="mt-0.5" />
          Cancelada antes de terminar la 2.ª semana o con autorización excepcional: no descuenta cupo (art. 16).
        </label>
      )}

      <div className="col-span-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={!puedeGuardar}
          onClick={() => onGuardar({ estadoSel, notaTexto, periodo, validacion, sinDescuento })}
          className="rounded-md border border-tinta bg-tinta px-3 py-1.5 text-papel disabled:opacity-50"
        >
          Guardar
        </button>
        {botones}
      </div>
    </div>
  )
}

export function Detalle({ codigo }: { codigo: string }) {
  const { historial, plan, catalogo } = useAppState()
  const mostrarToast = useToast()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const overrides = catalogo.valor.pre
  const x = porCodigo(todas, codigo)
  const registro = historial.valor[codigo]
  const estado = x ? estadoAsignatura(x, historial.valor, todas, overrides) : 'bloqueada'

  if (!x) return null

  const reqs = prerrequisitos(x, overrides)
  const fuenteReqs = fuentePrerrequisitos(x, overrides)
  const desc = descendientes(codigo, todas, overrides)
  const prof = profundidad(codigo, todas, overrides)
  const indicePlan = plan.valor.plan.findIndex((s) => s.c.includes(codigo))

  function guardar({ estadoSel, notaTexto, periodo, validacion, sinDescuento }: ValoresFormulario) {
    if (!estadoSel) {
      historial.set((prev) => {
        const copia = { ...prev }
        const anterior = registrarIntento(prev[codigo], null)
        if (anterior) copia[codigo] = anterior
        else delete copia[codigo]
        return copia
      })
      mostrarToast('Guardado')
      return
    }
    const cerrada = estadoSel === 'aprobada' || estadoSel === 'reprobada'
    // Art. 30: la definitiva se guarda en unidades y décimas. En curso o cancelada no lleva nota.
    const gg = !cerrada || notaTexto === '' ? null : redondearNota(Math.max(0, Math.min(5, Number(notaTexto))))
    const ee: EstadoEditable = gg != null ? (estaAprobada(gg) ? 'aprobada' : 'reprobada') : estadoSel
    const nuevo: Intento = { e: ee, g: gg, per: periodo }
    if (validacion) nuevo.val = true
    if (ee === 'cancelada' && sinDescuento) nuevo.sinDescuento = true
    historial.set((prev) => ({ ...prev, [codigo]: registrarIntento(prev[codigo], nuevo)! }))
    // Solo sale del plan si ya no hay que cursarla; una reprobada o cancelada se queda para repetirla.
    if (!sePuedePlanear(nuevo, x)) {
      plan.set((prev) => ({ ...prev, plan: prev.plan.map((s) => ({ ...s, c: s.c.filter((c) => c !== codigo) })) }))
    }
    mostrarToast('Guardado')
  }

  function alternarPlan() {
    plan.set((prev) => {
      if (indicePlan >= 0) {
        const copia = [...prev.plan]
        copia[indicePlan] = { ...copia[indicePlan], c: copia[indicePlan].c.filter((c) => c !== codigo) }
        return { ...prev, plan: copia }
      }
      if (prev.plan.length === 0) {
        return { ...prev, plan: [{ n: siguienteNombrePeriodo([], historial.valor), c: [codigo] }] }
      }
      const copia = [...prev.plan]
      copia[0] = { ...copia[0], c: [...copia[0].c, codigo] }
      return { ...prev, plan: copia }
    })
  }

  function eliminarCustom() {
    catalogo.set((prev) => ({ ...prev, custom: prev.custom.filter((y) => y.c !== codigo) }))
    historial.set((prev) => {
      const copia = { ...prev }
      delete copia[codigo]
      return copia
    })
  }

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:gap-5">
      <div className="flex-1">
        <h2 className="text-base font-semibold">
          {x.n} <span className="rounded bg-papel-2 px-1.5 py-0.5 text-xs text-tinta-2">{x.c}</span>
        </h2>
        <p className="mt-1 text-xs text-tinta-2">
          {x.cr} créditos · {COMP[x.k]} · semestre sugerido {ROMANOS[x.s]}
        </p>
        <p className="mt-2 text-sm">
          <b>{TEXTO_ESTADO[estado]}</b> {x.nota && <span className="text-tinta-2">{x.nota}</span>}
        </p>
        {registro?.previos?.length ? (
          <p className="mt-1 text-xs text-tinta-2">
            Intentos anteriores:{' '}
            {registro.previos.map((i) => `${i.per || 's. f.'} ${i.e}${i.g != null ? ` ${i.g.toFixed(1)}` : ''}`).join(' · ')}. Cuentan en el
            PAPA y en el cupo.
          </p>
        ) : null}

        {reqs.length > 0 ? (
          <div className="mt-2">
            <p className="text-xs text-tinta-2">
              Prerrequisitos{' '}
              {fuenteReqs === 'inferido' ? (
                <span className="rounded bg-sol-2 px-1 py-0.5 text-[11px] text-sol" title="Agregada a mano: no verificada">
                  inferido
                </span>
              ) : (
                <span className="text-[11px]">· {codigo in overrides ? 'editados por ti en Ajustes' : 'Acuerdo 030 de 2016'}</span>
              )}
            </p>
            <ul className="mt-1 flex flex-col gap-0.5 text-sm">
              {reqs.map((requisito) => (
                <li key={requisito}>
                  {alternativas(requisito).map((p, i) => {
                    const y = porCodigo(todas, p)
                    const e = historial.valor[p]?.e
                    const enPlan = plan.valor.plan.some((s) => s.c.includes(p))
                    const noExigible = nivelacionNoExigible(p, todas, historial.valor)
                    const color = e === 'aprobada' || noExigible ? 'text-brote' : e === 'curso' ? 'text-sol' : e === 'reprobada' ? 'text-oxido' : enPlan ? 'text-plan' : 'text-piedra'
                    const etiqueta = noExigible ? (e ? 'una sola oportunidad: no se exige' : 'no te la asignaron') : e === 'aprobada' ? 'aprobada' : e === 'curso' ? 'en curso' : e === 'reprobada' ? 'reprobada' : enPlan ? 'planeada' : 'pendiente'
                    return (
                      <span key={p} className={color}>
                        {i > 0 && <span className="text-tinta-2"> o </span>}● {y ? y.n : p}{' '}
                        <span className="rounded bg-papel-2 px-1 py-0.5 text-[11px] text-tinta-2">{etiqueta}</span>
                      </span>
                    )
                  })}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-2 text-xs text-tinta-2">Sin prerrequisitos de asignatura.</p>
        )}

        {x.minCr != null && (
          <p className="mt-2 text-xs text-tinta-2">
            Requiere {x.minCr} créditos aprobados del plan (llevas {creditosAprobadosDelPlan(todas, historial.valor)}).
          </p>
        )}
        {x.minCrDisciplinar != null && (
          <p className="mt-2 text-xs text-tinta-2">
            Requiere {x.minCrDisciplinar} créditos disciplinares aprobados (llevas{' '}
            {creditosDisciplinaresAprobados(todas, historial.valor)}) — Acuerdo 030 de 2016.
          </p>
        )}

        {desc.size > 0 ? (
          <details className="mt-3" open={desc.size <= 8}>
            <summary className="cursor-pointer text-xs text-tinta-2">
              <b>Ruta crítica:</b> de esta dependen {desc.size} materias; la cadena más larga detrás tiene {prof} niveles
            </summary>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {[...desc].map((c) => (
                <span key={c} className="rounded bg-oxido-2 px-1.5 py-0.5 text-[11px] text-oxido">
                  {porCodigo(todas, c)?.n ?? c}
                </span>
              ))}
            </div>
          </details>
        ) : (
          <p className="mt-2 text-xs text-tinta-2">No es prerrequisito de nada.</p>
        )}
      </div>

      <FormularioRegistro
        key={`${codigo}|${firmaRegistro(registro)}`}
        registro={registro}
        periodoReciente={periodoMasReciente(historial.valor)}
        periodoSiguiente={siguientePeriodoDesdeHistorial(historial.valor)}
        botones={
          <>
            {sePuedePlanear(registro, x) && (registro || x.s > 0) && (
              <button type="button" onClick={alternarPlan} className="rounded-md border border-tinta px-3 py-1.5">
                {indicePlan >= 0 ? 'Quitar del plan' : 'Meter al plan'}
              </button>
            )}
            {x.custom && (
              <button type="button" onClick={eliminarCustom} className="rounded-md border border-oxido px-3 py-1.5 text-oxido">
                Eliminar
              </button>
            )}
          </>
        }
        onGuardar={guardar}
      />
    </div>
  )
}
