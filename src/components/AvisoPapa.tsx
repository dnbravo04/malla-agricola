import { alertaPapa } from '../domain/logic'

function fmt(n: number | null): string {
  return n == null ? '—' : n.toFixed(2)
}

/** Aviso de PAPA bajo: art. 44 num. 3 (pérdida de calidad) y art. 46 (reingreso). No sale si todo está bien. */
export function AvisoPapa({ real, proyectado }: { real: number | null; proyectado: number | null }) {
  const nivel = alertaPapa(real, proyectado)
  if (!nivel) return null
  const grave = nivel === 'grave'
  return (
    <div
      role={grave ? 'alert' : 'status'}
      className={`rounded-lg border p-3 text-sm ${grave ? 'border-oxido bg-oxido-2 text-oxido' : 'border-sol bg-sol-2 text-tinta'}`}
    >
      <b>{grave ? 'PAPA por debajo de 3.0.' : 'PAPA cerca del límite.'}</b> Real {fmt(real)}
      {proyectado != null && <>, proyectado {fmt(proyectado)}</>}. Con un PAPA menor que 3.0 se pierde la calidad de
      estudiante (Acuerdo 008 de 2008, art. 44). El reingreso se concede una sola vez y exige un PAPA de 2.7 o más
      (art. 46).
    </div>
  )
}
