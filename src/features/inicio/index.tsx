import { Anillo } from '../../components/Anillo'
import { AvisoCupo } from '../../components/AvisoCupo'
import { AvisoPapa } from '../../components/AvisoPapa'
import { EmptyState } from '../../components/EmptyState'
import { Icono } from '../../components/Icono'
import {
  catalogoCompleto,
  creditosAprobadosDelPlan,
  notasProyectadas,
  papa,
  proximaEvaluacion,
  puntosGraficaPapa,
  resumenCupo,
} from '../../domain/logic'
import { useAppState } from '../../storage/AppStateContext'
import { ResumenCreditos } from '../malla/ResumenCreditos'
import { PapaChart } from '../notas/PapaChart'
import { mensajeDeAvance } from './hitos'

const fmt = (n: number | null) => (n == null || Number.isNaN(n) ? '—' : n.toFixed(2))

function Dato({ valor, etiqueta, nota }: { valor: string; etiqueta: string; nota?: string }) {
  return (
    <div className="rounded-2xl border border-linea bg-blanco p-4 shadow-tarjeta">
      <b className="block text-2xl font-bold leading-none tracking-tight">{valor}</b>
      <span className="mt-1.5 block text-xs text-tinta-2">{etiqueta}</span>
      {nota && <span className="mt-0.5 block text-[11px] text-tinta-2">{nota}</span>}
    </div>
  )
}

/** Pantalla de entrada: lo importante de hoy (avance, PAPA, próxima evaluación, avisos) y accesos al detalle. */
export function Inicio({ onIr }: { onIr: (id: 'semestre' | 'notas' | 'malla') => void }) {
  const { historial, catalogo, semestre, plan, config } = useAppState()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const h = historial.valor
  const real = papa(todas, h).papa
  const proyectado = papa(todas, h, notasProyectadas(todas, h, semestre.valor.evals)).papa
  const aprobados = creditosAprobadosDelPlan(todas, h)
  const cursando = todas.filter((x) => h[x.c]?.e === 'curso')
  const enCurso = cursando.reduce((a, x) => a + x.cr, 0)
  const cupo = resumenCupo(todas, h, config.valor.ajusteCupo ?? 0)
  const proxima = proximaEvaluacion(todas, h, semestre.valor.evals, new Date())
  const meta = config.valor.metaPapa
  const puntos = puntosGraficaPapa(todas, h, plan.valor.plan, config.valor.notaSup, semestre.valor.evals)
  const pct = Math.round((aprobados / 180) * 100)
  const dias = proxima ? (proxima.dias === 0 ? 'hoy' : proxima.dias === 1 ? 'mañana' : `en ${proxima.dias} días`) : null

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="flex min-w-0 flex-col gap-4">
        <section className="flex flex-col items-center gap-5 rounded-3xl border border-linea bg-blanco p-5 shadow-tarjeta sm:flex-row sm:items-center">
          <Anillo
            etiqueta={`${aprobados} de 180 créditos aprobados, ${enCurso} en curso`}
            total={180}
            tramos={[
              { valor: aprobados, color: 'var(--color-brote)' },
              { valor: enCurso, color: 'var(--color-sol)' },
            ]}
          >
            <b className="text-3xl font-bold leading-none">{pct}%</b>
            <span className="mt-1 text-[11px] text-tinta-2">del plan</span>
          </Anillo>
          <div className="min-w-0 text-center sm:text-left">
            <h2 className="text-xl font-bold">
              {aprobados} <span className="font-medium text-tinta-2">de 180 créditos</span>
            </h2>
            <p className="mt-1 text-sm text-tinta-2">{mensajeDeAvance(aprobados, real, meta)}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs sm:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brote-2 px-2.5 py-1 font-medium text-brote-txt">
                <span className="h-2 w-2 rounded-full bg-brote" /> {aprobados} aprobados
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sol-2 px-2.5 py-1 font-medium text-sol-txt">
                <span className="h-2 w-2 rounded-full bg-sol" /> {enCurso} en curso
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-piedra-2 px-2.5 py-1 font-medium text-piedra-txt">
                {180 - aprobados - enCurso} por ver
              </span>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Dato valor={fmt(real)} etiqueta="PAPA" nota={`meta ${meta.toFixed(1)}`} />
          <Dato valor={proyectado != null ? fmt(proyectado) : '—'} etiqueta="PAPA proyectado" nota="con lo evaluado hoy" />
          <Dato valor={String(cupo.margen)} etiqueta="Margen de cupo" nota={config.valor.cupoCalibrado ? undefined : 'estimado'} />
          <Dato valor={String(180 - aprobados)} etiqueta="Créditos pendientes" />
        </div>

        <div className="flex flex-col gap-3 empty:hidden">
          <AvisoPapa real={real} proyectado={proyectado} />
          <AvisoCupo cupo={cupo} calibrado={!!config.valor.cupoCalibrado} />
        </div>

        <section className="rounded-3xl border border-linea bg-blanco p-5 shadow-tarjeta">
          <h2 className="mb-3 text-base font-bold">Créditos por tipología</h2>
          <ResumenCreditos todas={todas} historial={h} plan={plan.valor.plan} />
        </section>

        <section className="rounded-3xl border border-linea bg-blanco p-5 shadow-tarjeta">
          <h2 className="mb-2 text-base font-bold">PAPA en el tiempo</h2>
          <PapaChart puntos={puntos} metaPapa={meta} />
        </section>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <section className="rounded-3xl border border-linea bg-blanco p-5 shadow-tarjeta">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
            <Icono nombre="reloj" className="text-riego" /> Lo próximo
          </h2>
          {proxima ? (
            <button type="button" onClick={() => onIr('semestre')} className="w-full rounded-2xl bg-riego-2 p-4 text-left">
              <b className="block text-2xl font-bold leading-none text-riego">{dias}</b>
              <span className="mt-1.5 block text-sm text-tinta">{proxima.texto}</span>
            </button>
          ) : (
            <EmptyState titulo="Sin evaluaciones con fecha">
              Cuando pongas fechas a tus evaluaciones en Semestre en curso, la próxima aparece aquí.
            </EmptyState>
          )}
        </section>

        <section className="rounded-3xl border border-linea bg-blanco p-5 shadow-tarjeta">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
            <Icono nombre="semestre" className="text-riego" /> En curso ({enCurso} cr)
          </h2>
          {cursando.length === 0 ? (
            <EmptyState titulo="Nada inscrito este periodo">Márcalas en la Malla o en Semestre en curso.</EmptyState>
          ) : (
            <ul className="flex flex-col divide-y divide-papel-2">
              {cursando.map((x) => (
                <li key={x.c}>
                  <button type="button" onClick={() => onIr('semestre')} className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm">
                    <span className="min-w-0 truncate font-medium">{x.n}</span>
                    <span className="shrink-0 rounded-full bg-sol-2 px-2 py-0.5 text-xs font-medium text-sol-txt">{x.cr} cr</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-linea bg-blanco p-5 shadow-tarjeta">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold">
            <Icono nombre="meta" className="text-riego" /> Tu meta de PAPA
          </h2>
          <p className="text-sm text-tinta-2">
            Meta {meta.toFixed(1)}. El detalle de cuánto necesitas este semestre está en{' '}
            <button type="button" onClick={() => onIr('notas')} className="font-medium text-riego underline underline-offset-2">
              Notas y PAPA
            </button>
            .
          </p>
        </section>
      </div>
    </div>
  )
}
