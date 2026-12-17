function fmt(n: number | null): string {
  return n == null || Number.isNaN(n) ? '—' : n.toFixed(2)
}

interface KpisProps {
  papa: number | null
  aprobados: number
  enCurso: number
  pendientes: number
  margenCupo: number
  /** El margen aún no se calibró contra el SIA. */
  cupoEstimado?: boolean
  proxima?: { dias: number; texto: string }
}

/**
 * Una cifra manda (días a la próxima evaluación, o el PAPA si no hay
 * ninguna), el resto va secundario (bug #7 del prototipo: seis números del
 * mismo tamaño no comunican nada).
 */
export function Kpis({ papa, aprobados, enCurso, pendientes, margenCupo, cupoEstimado, proxima }: KpisProps) {
  const dias = proxima ? (proxima.dias === 0 ? 'hoy' : proxima.dias === 1 ? '1 día' : `${proxima.dias} días`) : ''
  const principal = proxima ? { valor: dias, etiqueta: proxima.texto } : { valor: fmt(papa), etiqueta: 'PAPA' }

  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
      <div className="flex flex-col">
        <b className="text-2xl font-semibold leading-none text-surco">{principal.valor}</b>
        <span className="text-xs text-tinta-2">{principal.etiqueta}</span>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-tinta-2">
        {proxima && (
          <span>
            <b className="text-tinta">{fmt(papa)}</b> PAPA
          </span>
        )}
        <span>
          <b className="text-tinta">{aprobados}/180</b> aprobados
        </span>
        <span>
          <b className="text-tinta">{enCurso}</b> en curso
        </span>
        <span>
          <b className="text-tinta">{pendientes}</b> pendientes
        </span>
        <span>
          <b className="text-tinta">{margenCupo}</b> margen de cupo{cupoEstimado && ' (est.)'}
        </span>
      </div>
    </div>
  )
}
