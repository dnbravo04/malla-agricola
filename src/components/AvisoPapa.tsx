import { alertaPapa } from '../domain/logic'

function fmt(n: number | null): string {
  return n == null ? '—' : n.toFixed(2)
}

/** Aviso de PAPA bajo: art. 44 num. 3 (pérdida de calidad) y art. 46 (reingreso). No sale si todo está bien. */
export function AvisoPapa({ real, proyectado }: { real: number | null; proyectado: number | null }) {
  const nivel = alertaPapa(real, proyectado)
  if (!nivel) return null
  if (nivel === 'grave') {
    return (
      <div role="alert" className="rounded-lg border border-oxido bg-oxido-2 p-3 text-sm text-oxido">
        <b>PAPA por debajo de 3.0.</b> Real {fmt(real)}
        {proyectado != null && <>, proyectado {fmt(proyectado)}</>}. Con un PAPA menor que 3.0 se pierde la calidad de
        estudiante (Acuerdo 008 de 2008, art. 44). El reingreso se concede una sola vez y exige un PAPA de 2.7 o más
        (art. 46).
      </div>
    )
  }
  const realBajo = real != null && real < 3.3
  return (
    <div role="status" className="rounded-lg border border-sol bg-sol-2 p-3 text-sm text-tinta">
      {realBajo ? (
        <>
          <b>PAPA cerca del límite.</b> Real {fmt(real)}: te quedan pocas décimas sobre 3.0 (el aviso desde 3.3 es un
          margen de esta app, no de la norma).
        </>
      ) : (
        <>
          <b>Proyección por debajo de 3.0.</b> Hoy tu PAPA real es {fmt(real)}, pero con lo evaluado hasta ahora
          cerrarías en {fmt(proyectado)}. Es una estimación: cambia con cada nota nueva.
        </>
      )}{' '}
      Bajo 3.0 se pierde la calidad de estudiante (art. 44; reingreso una sola vez con PAPA de 2.7 o más, art. 46).
    </div>
  )
}
