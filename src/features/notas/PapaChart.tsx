import type { PuntoPapa } from '../../domain/logic'

/** Solo dibuja: la serie de puntos y la meta ya vienen calculadas (puntosGraficaPapa). */
export function PapaChart({ puntos, metaPapa }: { puntos: PuntoPapa[]; metaPapa: number }) {
  if (!puntos.length) return <p className="text-sm text-tinta-2">Aún no hay periodos cerrados ni plan para graficar.</p>

  const W = Math.max(460, 60 + puntos.length * 52)
  const H = 190
  const L = 36
  const R = 10
  const T = 14
  const B = 28
  const valores = puntos.map((p) => p.v)
  const ymin = Math.min(3.5, ...valores, metaPapa) - 0.1
  const ymax = Math.max(4.6, ...valores, metaPapa) + 0.1
  const xs = (i: number) => L + 18 + (puntos.length > 1 ? i / (puntos.length - 1) : 0.5) * (W - L - R - 36)
  const ys = (v: number) => T + (1 - (v - ymin) / (ymax - ymin)) * (H - T - B)
  const path = puntos.map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(p.v).toFixed(1)}`).join(' ')
  const area = `${path} L${xs(puntos.length - 1).toFixed(1)},${H - B} L${xs(0).toFixed(1)},${H - B} Z`
  const lineas = [3.5, 4, 4.5, 5].filter((v) => v > ymin && v < ymax)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="PAPA por periodo">
      <defs>
        <linearGradient id="papa-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--color-primario)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--color-primario)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {lineas.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={ys(v)} y2={ys(v)} stroke="var(--color-linea)" strokeOpacity={0.7} />
          <text x={L - 6} y={ys(v) + 4} fontSize={10} textAnchor="end" fill="var(--color-tinta-2)">
            {v.toFixed(1)}
          </text>
        </g>
      ))}
      <line x1={L} x2={W - R} y1={ys(metaPapa)} y2={ys(metaPapa)} stroke="var(--color-surco)" strokeDasharray="4 3" />
      <text x={W - R} y={ys(metaPapa) - 4} fontSize={10} textAnchor="end" fill="var(--color-surco)">
        meta {metaPapa.toFixed(1)}
      </text>
      <path d={area} fill="url(#papa-area)" />
      <path d={path} fill="none" stroke="var(--color-primario)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {puntos.map((p, i) => {
        const mostrar = puntos.length <= 8 || p.real || i === puntos.length - 1 || i % 2 === 0
        return (
          <g key={i}>
            <circle
              cx={xs(i)}
              cy={ys(p.v)}
              r={5}
              fill={p.real ? 'var(--color-primario)' : 'var(--color-blanco)'}
              stroke={p.real ? 'var(--color-blanco)' : 'var(--color-primario)'}
              strokeWidth={2}
            />
            {mostrar && (
              <>
                <text x={xs(i)} y={ys(p.v) - 8} fontSize={10} textAnchor="middle" fill="var(--color-tinta)">
                  {p.v.toFixed(2)}
                </text>
                <text x={xs(i)} y={H - 8} fontSize={10} textAnchor="middle" fill="var(--color-tinta-2)">
                  {p.n}
                </text>
              </>
            )}
          </g>
        )
      })}
    </svg>
  )
}
