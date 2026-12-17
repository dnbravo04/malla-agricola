import type { ReactNode } from 'react'

/** Anillo de progreso: tres tramos (aprobado, en curso, planeado) sobre un fondo; el trazo se llena al aparecer. */
export function Anillo({
  tramos,
  total,
  tamano = 132,
  grosor = 12,
  children,
  etiqueta,
}: {
  tramos: { valor: number; color: string }[]
  total: number
  tamano?: number
  grosor?: number
  children?: ReactNode
  etiqueta: string
}) {
  const r = (tamano - grosor) / 2
  const c = 2 * Math.PI * r
  let acumulado = 0
  return (
    <div className="relative shrink-0" style={{ width: tamano, height: tamano }} role="img" aria-label={etiqueta}>
      <svg width={tamano} height={tamano} viewBox={`0 0 ${tamano} ${tamano}`} className="-rotate-90">
        <circle cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke="var(--color-papel-2)" strokeWidth={grosor} />
        {tramos.map((t, i) => {
          const largo = Math.max(0, Math.min(t.valor, total - acumulado)) / total * c
          const desfase = (acumulado / total) * c
          acumulado += t.valor
          if (largo <= 0) return null
          return (
            <circle
              key={i}
              cx={tamano / 2}
              cy={tamano / 2}
              r={r}
              fill="none"
              stroke={t.color}
              strokeWidth={grosor}
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0, largo - 1)} ${c}`}
              strokeDashoffset={-desfase}
              className="anillo-tramo"
              style={{ '--largo': `${Math.max(0, largo - 1)}` } as React.CSSProperties}
            />
          )
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}
