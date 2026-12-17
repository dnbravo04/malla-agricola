import type { Asignatura, EstadoAsignatura } from '../domain/types'

const BORDE: Record<EstadoAsignatura, string> = {
  aprobada: 'border-l-brote',
  reprobada: 'border-l-oxido',
  curso: 'border-l-sol',
  cancelada: 'border-l-piedra',
  disponible: 'border-l-riego',
  bloqueada: 'border-l-piedra',
}

const FONDO: Record<EstadoAsignatura, string> = {
  aprobada: 'bg-brote-2',
  reprobada: 'bg-oxido-2',
  curso: 'bg-sol-2',
  cancelada: 'bg-piedra-2',
  disponible: 'bg-blanco',
  bloqueada: 'bg-piedra-2',
}

export type Resaltado = 'foco' | 'atras' | 'adelante'

export function AsignaturaCard({
  asignatura,
  estado,
  etiqueta,
  atenuada,
  resaltado,
  enPlan,
  onClick,
}: {
  asignatura: Asignatura
  estado: EstadoAsignatura
  etiqueta: string
  atenuada?: boolean
  resaltado?: Resaltado
  /** Está metida en el planeador y todavía no se registró un estado real. */
  enPlan?: boolean
  onClick: () => void
}) {
  const anillo =
    resaltado === 'foco'
      ? 'ring-2 ring-tinta'
      : resaltado === 'atras'
        ? 'ring-2 ring-riego'
        : resaltado === 'adelante'
          ? 'ring-2 ring-oxido'
          : enPlan
            ? 'ring-2 ring-plan'
            : estado === 'disponible'
              ? 'ring-1 ring-riego'
              : ''

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-16 w-full flex-col gap-0.5 rounded-md border border-l-4 border-linea p-1.5 text-left text-xs transition-opacity ${BORDE[estado]} ${FONDO[estado]} ${anillo} ${atenuada ? 'opacity-20' : ''} ${estado === 'bloqueada' ? 'border-dashed' : ''}`}
    >
      <span className="leading-tight font-medium break-words hyphens-auto" lang="es">{asignatura.n}</span>
      <span className="flex flex-wrap justify-between gap-x-1 text-tinta-2">
        <span>{asignatura.cr} cr</span>
        <span className="font-semibold text-tinta">{etiqueta}</span>
      </span>
    </button>
  )
}
