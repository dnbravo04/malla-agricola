import { useState } from 'react'
import { AsignaturaCard, type Resaltado } from '../../components/AsignaturaCard'
import { DetailPanel } from '../../components/DetailPanel'
import { LE_SLOTS } from '../../domain/data'
import {
  ancestros,
  catalogoCompleto,
  cumpleRequisitos,
  descendientes,
  estadoAsignatura,
  nivelacionNoExigible,
  prerrequisitos,
  resumenEvaluaciones,
  redondearNota,
  sePuedePlanear,
} from '../../domain/logic'
import type { Asignatura, EstadoAsignatura } from '../../domain/types'
import { useAppState } from '../../storage/AppStateContext'
import { Detalle } from './Detalle'
import { ResumenCreditos } from './ResumenCreditos'

type Filtro = 'todas' | 'F' | 'D' | 'disponible' | 'proximo' | 'bloqueada' | 'plan'

const ETIQUETAS_FILTRO: Record<Filtro, string> = {
  todas: 'Todas',
  F: 'Fundamentación',
  D: 'Disciplinar',
  disponible: 'Puedo inscribir ya',
  proximo: 'Podré el próximo semestre',
  bloqueada: 'Bloqueadas',
  plan: 'En mi plan',
}

const AVISO_VACIO: Partial<Record<Filtro, string>> = {
  disponible: 'Ahora mismo no puedes inscribir nada nuevo: todo lo que sigue depende de lo que estás cursando.',
  proximo: 'Nada nuevo se abre con lo que tienes en curso.',
  bloqueada: 'No hay materias bloqueadas.',
  plan: 'Tu plan está vacío: ármalo en el Planeador.',
}

const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

export function Malla() {
  const { historial, catalogo, plan, semestre } = useAppState()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const overrides = catalogo.valor.pre

  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [dependeDe, setDependeDe] = useState('')
  const [abierto, setAbierto] = useState<string | null>(null)

  const enPlan = (codigo: string) => plan.valor.plan.some((s) => s.c.includes(codigo))

  // Se calcula una vez por render: cada llamada a descendientes recorre todo el catálogo.
  const descPorCodigo = new Map(todas.map((x) => [x.c, descendientes(x.c, todas, overrides)]))
  const desc = (codigo: string) => descPorCodigo.get(codigo) ?? new Set<string>()

  function pasaFiltro(x: Asignatura, estado: EstadoAsignatura): boolean {
    if (dependeDe) return desc(dependeDe).has(x.c) || x.c === dependeDe
    if (filtro === 'todas') return true
    if (filtro === 'F') return x.k === 'FO' || x.k === 'FOpt'
    if (filtro === 'D') return x.k === 'DO' || x.k === 'DOpt' || x.k === 'TG'
    if (filtro === 'plan') return enPlan(x.c)
    if (filtro === 'proximo') {
      if (!sePuedePlanear(historial.valor[x.c], x) || (!historial.valor[x.c] && x.s === 0)) return false
      const reqs = prerrequisitos(x, overrides)
      const libre = (p: string) => nivelacionNoExigible(p, todas, historial.valor)
      const okAhoraOEnCurso = cumpleRequisitos(reqs, (p) => {
        const e = historial.valor[p]?.e
        return e === 'aprobada' || e === 'curso' || libre(p)
      })
      const yaDisponible = cumpleRequisitos(reqs, (p) => historial.valor[p]?.e === 'aprobada' || libre(p))
      return okAhoraOEnCurso && !yaDisponible
    }
    return estado === filtro
  }

  const abiertoAncestros = abierto ? ancestros(abierto, todas, overrides) : null
  const abiertoDescendientes = abierto ? desc(abierto) : null

  function resaltadoDe(codigo: string): Resaltado | undefined {
    if (!abierto) return undefined
    if (codigo === abierto) return 'foco'
    if (abiertoAncestros?.has(codigo)) return 'atras'
    if (abiertoDescendientes?.has(codigo)) return 'adelante'
    return undefined
  }

  function etiquetaDe(x: Asignatura, estado: EstadoAsignatura): string {
    const d = historial.valor[x.c]
    if (d?.g != null) return redondearNota(d.g).toFixed(1)
    if (d?.val) return 'suf.'
    if (estado === 'curso') {
      const resumen = resumenEvaluaciones(semestre.valor.evals[x.c] ?? [])
      return resumen.promedioEvaluado != null ? `~${redondearNota(resumen.promedioEvaluado).toFixed(1)}` : 'en curso'
    }
    const indicePlan = plan.valor.plan.findIndex((s) => s.c.includes(x.c))
    if (indicePlan >= 0) return plan.valor.plan[indicePlan].n
    if (estado === 'disponible') return 'libre'
    if (estado === 'bloqueada') return 'bloqueada'
    return ''
  }

  function tarjeta(x: Asignatura) {
    const estado = estadoAsignatura(x, historial.valor, todas, overrides)
    return (
      <AsignaturaCard
        key={x.c}
        asignatura={x}
        estado={estado}
        etiqueta={etiquetaDe(x, estado)}
        atenuada={!pasaFiltro(x, estado)}
        resaltado={resaltadoDe(x.c)}
        enPlan={enPlan(x.c) && sePuedePlanear(historial.valor[x.c], x)}
        onClick={() => setAbierto(abierto === x.c ? null : x.c)}
      />
    )
  }

  const semestres = Array.from({ length: 10 }, (_, i) => i + 1)
  const nivelacion = todas.filter((a) => a.s === 0)

  const opcionesDep = todas
    .filter((x) => desc(x.c).size > 0)
    .sort((a, b) => desc(b.c).size - desc(a.c).size)

  const hayVisibles = todas.some((x) => x.s > 0 && pasaFiltro(x, estadoAsignatura(x, historial.valor, todas, overrides)))

  return (
    <section>
      <ResumenCreditos todas={todas} historial={historial.valor} plan={plan.valor.plan} />

      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-sm">
        {(Object.keys(ETIQUETAS_FILTRO) as Filtro[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => {
              setFiltro(f)
              setDependeDe('')
            }}
            className={`rounded-md border px-2.5 py-1 ${
              filtro === f && !dependeDe ? 'border-riego bg-riego-2 text-tinta' : 'border-linea bg-blanco text-tinta-2'
            }`}
          >
            {ETIQUETAS_FILTRO[f]}
          </button>
        ))}
        <span className="ml-1.5">Qué depende de:</span>
        <select
          value={dependeDe}
          onChange={(e) => setDependeDe(e.target.value)}
          className="rounded-md border border-linea bg-blanco px-2 py-1"
        >
          <option value="">—</option>
          {opcionesDep.map((x) => (
            <option key={x.c} value={x.c}>
              {x.n} ({desc(x.c).size})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setAbierto(null)
            setDependeDe('')
            setFiltro('todas')
          }}
          className="ml-auto text-tinta-2"
        >
          Quitar resaltado
        </button>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-tinta-2">
        <Leyenda color="border-l-2 border-brote bg-brote-2" texto="Aprobada" />
        <Leyenda color="border-l-2 border-sol bg-sol-2" texto="En curso" />
        <Leyenda color="border-l-2 border-oxido bg-oxido-2" texto="Reprobada" />
        <Leyenda color="bg-blanco ring-1 ring-riego" texto="Puedes inscribirla" />
        <Leyenda color="border border-dashed border-piedra bg-piedra-2" texto="Bloqueada" />
        <Leyenda color="bg-blanco ring-2 ring-plan" texto="En tu plan" />
        <span className="ml-auto">Al tocar una: azul = lo que necesita, rojo = lo que se atrasa si la pierdes</span>
      </div>

      {!hayVisibles && !dependeDe && AVISO_VACIO[filtro] && <p className="mb-2 text-sm text-oxido">{AVISO_VACIO[filtro]}</p>}

      <div className="hidden gap-1.5 pb-2 lg:grid lg:grid-cols-[repeat(11,minmax(0,1fr))]">
        {semestres.map((s) => (
          <div key={s} className="flex min-w-0 flex-col gap-1.5">
            <h3 className="flex justify-between border-b border-linea pb-1 text-xs text-tinta-2">
              <b className="font-semibold text-tinta">{ROMANOS[s]}</b>
              <span>{todas.filter((a) => a.s === s).reduce((a, x) => a + x.cr, 0) + (LE_SLOTS[s] ?? 0)} cr</span>
            </h3>
            {todas.filter((a) => a.s === s).map(tarjeta)}
            {LE_SLOTS[s] && (
              <div
                className={`rounded-md border border-dotted border-linea p-1.5 text-xs text-tinta-2 ${
                  abierto || dependeDe || filtro !== 'todas' ? 'opacity-20' : ''
                }`}
              >
                Libre elección
                <div>{LE_SLOTS[s]} cr sugeridos</div>
              </div>
            )}
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-1.5">
          <h3 className="flex justify-between border-b border-linea pb-1 text-xs text-tinta-2">
            <b className="font-semibold text-tinta">Niv.</b>
            <span>16 cr</span>
          </h3>
          {nivelacion.map(tarjeta)}
        </div>
      </div>

      <div className="flex flex-col gap-2 lg:hidden">
        {[...semestres, 0].map((s) => (
          <details key={s}>
            <summary className="cursor-pointer rounded-md border border-linea bg-blanco px-2 py-1.5 text-sm">
              {s === 0 ? 'Nivelación' : `Semestre ${ROMANOS[s]}`}
            </summary>
            <div className="mt-1.5 flex flex-col gap-1.5 pl-1">
              {(s === 0 ? nivelacion : todas.filter((a) => a.s === s)).map(tarjeta)}
            </div>
          </details>
        ))}
      </div>

      <DetailPanel abierto={abierto != null} onCerrar={() => setAbierto(null)}>
        {abierto && <Detalle key={abierto} codigo={abierto} />}
      </DetailPanel>
    </section>
  )
}

function Leyenda({ color, texto }: { color: string; texto: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <i className={`inline-block h-3 w-3 rounded-sm ${color}`} />
      {texto}
    </span>
  )
}
