import type { FuentePrerrequisito } from '../domain/types'

const CONFIG: Record<FuentePrerrequisito, { texto: string; clase: string; ayuda: string }> = {
  norma: {
    texto: 'norma · Acuerdo 030',
    clase: 'bg-riego-2 text-riego',
    ayuda: 'Verificado contra el texto del Acuerdo 030 de 2016, no contra tu SIA. Si el SIA te exige otra cosa, edítalo en Ajustes.',
  },
  sia: {
    texto: 'SIA · editado por ti',
    clase: 'bg-brote-2 text-brote-txt',
    ayuda: 'Lo cambiaste en Ajustes: se asume que lo revisaste contra tu SIA.',
  },
  inferido: {
    texto: 'inferido',
    clase: 'bg-sol-2 text-sol-txt',
    ayuda: 'Asignatura agregada a mano: no está verificado.',
  },
}

/** De dónde sale un prerrequisito. Nunca se muestra la norma como si fuera el SIA (ver CLAUDE.md). */
export function EtiquetaFuente({ fuente }: { fuente: FuentePrerrequisito }) {
  const { texto, clase, ayuda } = CONFIG[fuente]
  return (
    <span className={`rounded px-1 py-0.5 text-[11px] ${clase}`} title={ayuda}>
      {texto}
    </span>
  )
}
