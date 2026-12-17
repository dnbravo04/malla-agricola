import type { ResumenCupo } from '../domain/logic'

/**
 * Art. 44 num. 4: si el cupo no alcanza para inscribir lo que falta, se pierde la calidad de estudiante.
 * El cálculo es una estimación hasta que el usuario lo compare con su SIA: antes es un aviso suave (ámbar);
 * después de marcarlo como calibrado en Ajustes, rojo.
 */
export function AvisoCupo({ cupo, calibrado }: { cupo: ResumenCupo; calibrado: boolean }) {
  if (cupo.margen >= 0) return null
  if (!calibrado) {
    return (
      <div role="status" className="rounded-lg border border-sol bg-sol-2 p-3 text-sm text-tinta">
        <b>Margen de cupo estimado: {cupo.margen}.</b> Con lo que tienes cargado, el cupo no alcanzaría para inscribir lo
        que falta (art. 44, num. 4). Es una estimación: compárala con el cupo de tu SIA en Ajustes y, cuando coincida,
        márcala como calibrada.
      </div>
    )
  }
  return (
    <div role="alert" className="rounded-lg border border-oxido bg-oxido-2 p-3 text-sm text-oxido">
      <b>El cupo de créditos no alcanza.</b> Te faltan {cupo.porInscribir} créditos por inscribir y te quedan{' '}
      {cupo.cupo - cupo.consumidos} de cupo ({-cupo.margen} de menos). No tener cupo para inscribir lo pendiente hace
      perder la calidad de estudiante (Acuerdo 008 de 2008, art. 44, num. 4). Aprobar créditos suma 2 de cupo
      adicional por cada uno (art. 11). Compara con el SIA en Ajustes.
    </div>
  )
}
