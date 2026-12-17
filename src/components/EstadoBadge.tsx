import type { EstadoAsignatura } from '../domain/types'

const CONFIG: Record<EstadoAsignatura, { texto: string; clase: string }> = {
  aprobada: { texto: 'Aprobada', clase: 'bg-brote-2 text-brote-txt' },
  reprobada: { texto: 'Reprobada', clase: 'bg-oxido-2 text-oxido' },
  curso: { texto: 'En curso', clase: 'bg-sol-2 text-sol-txt' },
  cancelada: { texto: 'Cancelada', clase: 'bg-piedra-2 text-tinta-2' },
  disponible: { texto: 'Disponible', clase: 'bg-riego-2 text-riego' },
  bloqueada: { texto: 'Bloqueada', clase: 'bg-piedra-2 text-tinta-2' },
}

/** El estado siempre se lee como palabra, nunca solo por color (bug #6 del prototipo). */
export function EstadoBadge({ estado }: { estado: EstadoAsignatura }) {
  const { texto, clase } = CONFIG[estado]
  return <span className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${clase}`}>{texto}</span>
}
