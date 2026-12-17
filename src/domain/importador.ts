import type { CatalogoDoc, ConfigDoc, PlanDoc, SemestreDoc, SnapshotPapa } from './documentos'
import type { OverridesPrerrequisitos } from './logic'
import type { Asignatura, Asistencia, BloqueHorario, Evaluacion, Historial, SemestrePlan } from './types'

export interface DatosImportados {
  config: ConfigDoc
  historial: Historial
  semestre: SemestreDoc
  plan: PlanDoc
  catalogo: CatalogoDoc
}

export type ResultadoImportacion = { ok: true; datos: DatosImportados } | { ok: false; error: string }

function comoObjeto(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
}
function comoTexto(v: unknown, porDefecto = ''): string {
  return typeof v === 'string' ? v : porDefecto
}
function comoNumero(v: unknown, porDefecto: number): number {
  return typeof v === 'number' && !Number.isNaN(v) ? v : porDefecto
}
function comoNumeroONulo(v: unknown): number | null {
  return typeof v === 'number' && !Number.isNaN(v) ? v : null
}
function comoLista(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

/**
 * Traduce el JSON que exporta el prototipo (`malla_agricola_4.html`, botón
 * "Copiar respaldo (JSON)") a los 5 documentos de esta app (ver el plan de
 * Hito 1 en DECISIONES.md). Las fechas de evaluación y los días de horario
 * importados quedan siempre `fuente: 'inferido'` — nunca se asume que un
 * dato viejo fue confirmado, aunque en el prototipo ya se viera con un día
 * asignado.
 */
export function importarRespaldoPrototipo(json: unknown): ResultadoImportacion {
  let raiz = comoObjeto(json)
  // Respaldo de esta misma app ("Copiar respaldo (JSON)"): los 5 documentos por separado. Se aplana a la
  // forma del prototipo y se conservan las fuentes ya confirmadas y el archivo de semestres cerrados.
  const propio = typeof raiz.est !== 'object' && typeof raiz.historial === 'object' && raiz.historial !== null
  if (propio) {
    raiz = {
      ...comoObjeto(raiz.config),
      est: raiz.historial,
      ...comoObjeto(raiz.semestre),
      ...comoObjeto(raiz.plan),
      ...comoObjeto(raiz.catalogo),
    }
  }
  const fuente = (v: unknown) => (propio && v === 'confirmado' ? ('confirmado' as const) : ('inferido' as const))
  if (typeof raiz.est !== 'object' || raiz.est === null) {
    return { ok: false, error: 'Ese JSON no tiene un historial (est) reconocible. ¿Es un respaldo del tracker?' }
  }

  const evals: Record<string, Evaluacion[]> = {}
  const evalsOriginal = comoObjeto(raiz.evals)
  for (const codigo of Object.keys(evalsOriginal)) {
    evals[codigo] = comoLista(evalsOriginal[codigo]).map((e) => {
      const o = comoObjeto(e)
      return {
        n: comoTexto(o.n),
        w: comoNumeroONulo(o.w),
        g: comoNumeroONulo(o.g),
        f: comoTexto(o.f),
        fuenteF: fuente(o.fuenteF),
      }
    })
  }

  const horario: BloqueHorario[] = comoLista(raiz.horario).map((b) => {
    const o = comoObjeto(b)
    return {
      c: comoTexto(o.c),
      d: comoTexto(o.d),
      fuenteD: fuente(o.fuenteD),
      i: comoTexto(o.i),
      f: comoTexto(o.f),
      a: comoTexto(o.a) || undefined,
    }
  })

  // El prototipo guardaba un contador (`f`); esta app guarda faltas con fecha. Un contador viejo no
  // se puede convertir en fechas, así que se importa sin faltas registradas (se pierde el conteo, no
  // fechas que nunca existieron). Si el JSON ya trae `faltas` (respaldo de esta misma app), se respeta.
  const asist: Record<string, Asistencia> = {}
  const asistOriginal = comoObjeto(raiz.asist)
  for (const codigo of Object.keys(asistOriginal)) {
    const o = comoObjeto(asistOriginal[codigo])
    asist[codigo] = {
      tot: comoNumero(o.tot, 32),
      lim: comoNumero(o.lim, 20),
      faltas: Array.isArray(o.faltas)
        ? o.faltas.map((f) => {
            const fo = comoObjeto(f)
            return { fecha: comoTexto(fo.fecha), nota: comoTexto(fo.nota) || undefined }
          })
        : [],
      nota: comoTexto(o.nota) || undefined,
    }
  }

  // Nunca lo tuvo el prototipo (es nuevo de Hito 3); si se reimporta un respaldo de esta misma app, se conserva.
  const snapshotsPapa: SnapshotPapa[] = comoLista(raiz.snapshotsPapa).map((s) => {
    const o = comoObjeto(s)
    return { periodo: comoTexto(o.periodo), papa: comoNumero(o.papa, 0), creditos: comoNumero(o.creditos, 0), fecha: comoTexto(o.fecha) }
  })

  const sim = comoObjeto(raiz.sim)

  return {
    ok: true,
    datos: {
      config: {
        metaPapa: comoNumero(raiz.metaPapa, 4.3),
        maxCr: comoNumero(raiz.maxCr, 18),
        notaSup: comoNumero(raiz.notaSup, 4.0),
        cupo: comoNumero(raiz.cupo, 205),
        adic: comoNumero(raiz.adic, 0),
        disp: comoNumero(raiz.disp, 0),
        ...(typeof raiz.ajusteCupo === 'number' ? { ajusteCupo: raiz.ajusteCupo } : {}),
        ...(raiz.cupoCalibrado === true ? { cupoCalibrado: true } : {}),
      },
      historial: raiz.est as Historial,
      semestre: {
        evals,
        asist,
        horario,
        ...(propio && typeof raiz.archivo === 'object' && raiz.archivo !== null
          ? { archivo: raiz.archivo as SemestreDoc['archivo'] }
          : {}),
      },
      plan: {
        plan: comoLista(raiz.plan) as SemestrePlan[],
        sim: { c: comoTexto(sim.c), g: comoNumero(sim.g, 2.5) },
        snapshotsPapa,
      },
      catalogo: {
        custom: comoLista(raiz.custom) as Asignatura[],
        pre: comoObjeto(raiz.pre) as OverridesPrerrequisitos,
      },
    },
  }
}
