package app.mallaagricola.domain

import java.time.LocalDate

/** Port de `lectorPrograma.ts`. */
data class EvaluacionSugerida(
    val nombre: String,
    val peso: Int?,
    /** ISO 'YYYY-MM-DD', o null si no se encontró fecha en el mismo segmento de texto. */
    val fecha: String?,
)

private val MESES = mapOf(
    "enero" to 1, "febrero" to 2, "marzo" to 3, "abril" to 4, "mayo" to 5, "junio" to 6, "julio" to 7,
    "agosto" to 8, "septiembre" to 9, "setiembre" to 9, "octubre" to 10, "noviembre" to 11, "diciembre" to 12,
)

private val PALABRAS_CLAVE = listOf(
    "parcial", "quiz", "taller", "examen", "proyecto", "seguimiento", "trabajo", "laboratorio",
    "exposición", "informe", "tarea", "corte",
)

private val FECHA_NUMERICA = Regex("""(\d{1,2})[/-](\d{1,2})[/-](\d{4})""")
private val FECHA_TEXTUAL = Regex("""(\d{1,2})\s+de\s+([a-zñáéíóú]+)(?:\s+de\s+(\d{4}))?""", RegexOption.IGNORE_CASE)
private val PESO = Regex("""(\d{1,3})\s?%""")

private fun extraerFecha(segmento: String, anioPorDefecto: Int): String? {
    FECHA_NUMERICA.find(segmento)?.let { m ->
        val (d, mes, y) = m.destructured
        return "$y-${mes.padStart(2, '0')}-${d.padStart(2, '0')}"
    }
    FECHA_TEXTUAL.find(segmento)?.let { m ->
        val (d, mesTexto, y) = m.destructured
        val mes = MESES[mesTexto.lowercase()] ?: return null
        return "${y.ifEmpty { anioPorDefecto.toString() }}-${mes.toString().padStart(2, '0')}-${d.padStart(2, '0')}"
    }
    return null
}

private fun extraerNombre(segmento: String, textoDelPeso: String): String {
    val antes = segmento.substring(0, segmento.indexOf(textoDelPeso)).trim()
    val limpio = antes.replace(Regex("""[-:•·(]+$"""), "").trim()
    if (limpio.isNotEmpty()) return limpio.take(60)
    val encontrada = PALABRAS_CLAVE.find { segmento.lowercase().contains(it) }
    return encontrada?.replaceFirstChar { it.uppercase() } ?: "Evaluación"
}

/**
 * Heurística con regex (sin IA): busca porcentajes en el texto de un programa de asignatura y arma
 * sugerencias con nombre y fecha cercanos. Prellena un formulario que el usuario revisa antes de guardar.
 */
fun extraerEvaluaciones(texto: String, hoy: LocalDate = LocalDate.now()): List<EvaluacionSugerida> =
    texto.split(Regex("""\r?\n|;""")).map { it.trim() }.filter { it.isNotEmpty() }.mapNotNull { segmento ->
        val peso = PESO.find(segmento) ?: return@mapNotNull null
        val valor = peso.groupValues[1].toInt()
        if (valor <= 0 || valor > 100) return@mapNotNull null
        EvaluacionSugerida(extraerNombre(segmento, peso.value), valor, extraerFecha(segmento, hoy.year))
    }
