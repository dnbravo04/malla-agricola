export interface EvaluacionSugerida {
  nombre: string
  peso: number | null
  /** ISO 'YYYY-MM-DD', o null si no se encontró fecha en el mismo segmento de texto. */
  fecha: string | null
}

const MESES: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
}

const PALABRAS_CLAVE = [
  'parcial',
  'quiz',
  'taller',
  'examen',
  'proyecto',
  'seguimiento',
  'trabajo',
  'laboratorio',
  'exposición',
  'informe',
  'tarea',
  'corte',
]

function extraerFecha(segmento: string, anioPorDefecto: number): string | null {
  const numerica = segmento.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/)
  if (numerica) {
    const [, d, m, y] = numerica
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
  }
  const textual = segmento.match(/(\d{1,2})\s+de\s+([a-zñáéíóú]+)(?:\s+de\s+(\d{4}))?/i)
  if (textual) {
    const [, d, mesTexto, y] = textual
    const mes = MESES[mesTexto.toLowerCase()]
    if (mes) return `${y ?? anioPorDefecto}-${String(mes).padStart(2, '0')}-${d.padStart(2, '0')}`
  }
  return null
}

function extraerNombre(segmento: string, textoDelPeso: string): string {
  const antes = segmento.slice(0, segmento.indexOf(textoDelPeso)).trim()
  const limpio = antes.replace(/[-:•·(]+$/g, '').trim()
  if (limpio) return limpio.slice(0, 60)
  const encontrada = PALABRAS_CLAVE.find((p) => segmento.toLowerCase().includes(p))
  return encontrada ? encontrada.charAt(0).toUpperCase() + encontrada.slice(1) : 'Evaluación'
}

/**
 * Heurística con regex (sin IA): busca porcentajes en el texto de un programa
 * de asignatura y arma sugerencias de evaluación con nombre y fecha cercanos.
 * Pensada para prellenar un formulario que el usuario revisa y corrige antes
 * de guardar — no se asume que el resultado sea correcto.
 */
export function extraerEvaluaciones(texto: string, hoy: Date = new Date()): EvaluacionSugerida[] {
  const anioPorDefecto = hoy.getFullYear()
  const segmentos = texto
    .split(/\r?\n|;/)
    .map((s) => s.trim())
    .filter(Boolean)

  const resultado: EvaluacionSugerida[] = []
  for (const segmento of segmentos) {
    const pesoMatch = segmento.match(/(\d{1,3})\s?%/)
    if (!pesoMatch) continue
    const peso = Number(pesoMatch[1])
    if (peso <= 0 || peso > 100) continue
    resultado.push({
      nombre: extraerNombre(segmento, pesoMatch[0]),
      peso,
      fecha: extraerFecha(segmento, anioPorDefecto),
    })
  }
  return resultado
}
