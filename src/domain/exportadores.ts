import { COMP } from './data'
import type { Asignatura, Historial } from './types'

interface FilaExport {
  codigo: string
  nombre: string
  creditos: number
  componente: string
  periodo: string
  estado: string
  nota: string
}

function capitalizar(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function filas(catalogo: Asignatura[], historial: Historial): FilaExport[] {
  return catalogo
    .filter((x) => historial[x.c])
    .sort((a, b) => (historial[a.c].per || '').localeCompare(historial[b.c].per || '') || a.s - b.s)
    .map((x) => {
      const d = historial[x.c]
      return {
        codigo: x.c,
        nombre: x.n,
        creditos: x.cr,
        componente: COMP[x.k],
        periodo: d.per,
        estado: capitalizar(d.e),
        nota: d.val ? 'suf.' : d.g != null ? d.g.toFixed(1) : '',
      }
    })
}

function escaparCsv(valor: string): string {
  return /[",\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor
}

const ENCABEZADO = ['Asignatura', 'Código', 'Créditos', 'Componente', 'Periodo', 'Estado', 'Nota']

function filaComoTexto(f: FilaExport): string[] {
  return [f.nombre, f.codigo, String(f.creditos), f.componente, f.periodo, f.estado, f.nota]
}

/** CSV del historial (aprobadas/reprobadas/en curso), ordenado por periodo. */
export function historialACsv(catalogo: Asignatura[], historial: Historial): string {
  const lineas = [ENCABEZADO, ...filas(catalogo, historial).map(filaComoTexto)]
  return lineas.map((l) => l.map(escaparCsv).join(',')).join('\n')
}

/** Tabla Markdown pegable en Notion. */
export function historialAMarkdown(catalogo: Asignatura[], historial: Historial): string {
  const tabla = [ENCABEZADO, ENCABEZADO.map(() => '---'), ...filas(catalogo, historial).map(filaComoTexto)]
  return tabla.map((f) => `| ${f.join(' | ')} |`).join('\n')
}
