import { EXIGIDOS, OPTATIVAS } from '../../domain/data'
import { catalogoCompleto, creditosPorTipologia, descendientes, porCodigo } from '../../domain/logic'
import { useAppState } from '../../storage/AppStateContext'

export function Optativas() {
  const { historial, catalogo, plan } = useAppState()
  const todas = catalogoCompleto(catalogo.valor.custom)
  const overrides = catalogo.valor.pre
  const cr = creditosPorTipologia(todas, historial.valor, plan.valor.plan).LE
  const total = cr.aprobados + cr.enCurso + cr.planeados

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">Comparador de optativas</h2>
        <p className="mt-1 text-xs text-tinta-2">
          Cada opción cumple el mismo espacio; lo que cambia es qué te destraba y qué tanto te sirve. Al elegir,
          agrégala en Ajustes con su código real.
        </p>
        {OPTATIVAS.map((grupo) => {
          const desc = descendientes(grupo.slot, todas, overrides)
          return (
            <div key={grupo.slot} className="mt-3">
              <h3 className="text-sm font-semibold">{grupo.t}</h3>
              {desc.size > 0 && (
                <p className="mt-1 text-xs text-tinta-2">
                  Este espacio destraba:{' '}
                  {[...desc].map((c) => (
                    <span key={c} className="mr-1 rounded bg-riego-2 px-1.5 py-0.5 text-[11px] text-riego">
                      {porCodigo(todas, c)?.n ?? c}
                    </span>
                  ))}
                </p>
              )}
              <table className="mt-1.5 w-full text-sm">
                <tbody>
                  {grupo.l.map((op) => (
                    <tr key={op.c} className="border-t border-papel-2">
                      <td className="py-1 pr-2 align-top">
                        {op.n} <span className="rounded bg-papel-2 px-1 py-0.5 text-[11px] text-tinta-2">{op.c} · {op.cr} cr</span>
                      </td>
                      <td className="py-1 text-xs text-tinta-2">{op.rec ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        })}
      </div>

      <div className="rounded-2xl border border-linea bg-blanco shadow-tarjeta p-3.5">
        <h2 className="text-base font-semibold">
          Libre elección: {cr.aprobados}
          {cr.enCurso > 0 && ` +${cr.enCurso} en curso`}
          {cr.planeados > 0 && ` +${cr.planeados} planeados`} de {EXIGIDOS.LE}
        </h2>
        <div className="mt-2 flex h-2.5 overflow-hidden rounded bg-papel-2">
          <div className="bg-brote" style={{ width: `${Math.min(100, (cr.aprobados / EXIGIDOS.LE) * 100)}%` }} />
          <div className="bg-sol" style={{ width: `${Math.min(100 - (cr.aprobados / EXIGIDOS.LE) * 100, (cr.enCurso / EXIGIDOS.LE) * 100)}%` }} />
          <div
            className="bg-plan"
            style={{
              width: `${Math.min(100 - ((cr.aprobados + cr.enCurso) / EXIGIDOS.LE) * 100, (cr.planeados / EXIGIDOS.LE) * 100)}%`,
            }}
          />
        </div>
        <p className="mt-1 text-xs text-tinta-2">{total} de {EXIGIDOS.LE} créditos cubiertos.</p>
        <p className="mt-2.5 text-sm">Es el 20% de la carrera y lo defines tú:</p>
        <ul className="mt-1.5 list-disc pl-4 text-sm">
          <li>
            <b>Profundización de Agrícola</b>: asignaturas del PEP y práctica estudiantil; el plan sugiere cursarlas como
            libre elección.
          </li>
          <li>
            <b>Informática</b>: materias de Sistemas que el SIA deje ver como LE (bases de datos, IoT, redes).
          </li>
          <li>
            <b>Otras facultades</b>: idiomas, humanidades, deportes formativos.
          </li>
          <li>
            <b>Excedentes</b> de agrupaciones optativas (una segunda optativa de física o de económicas) suelen contar
            como LE.
          </li>
        </ul>
      </div>
    </section>
  )
}
