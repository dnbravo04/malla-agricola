package app.mallaagricola.domain

import kotlin.math.roundToInt

/** Hitos de avance sobre los 180 créditos del plan (10 %, 25 %, 50 %, 75 %, 90 % y el grado). Port de `features/inicio/hitos.ts`. */
private val HITOS = listOf(18, 45, 90, 135, 162, 180)

data class Hito(val faltan: Int?, val siguiente: Int?, val ultimo: Int)

fun hitoDeAvance(aprobados: Int): Hito {
    val siguiente = HITOS.firstOrNull { it > aprobados }
    val ultimo = HITOS.lastOrNull { it <= aprobados } ?: 0
    return Hito(siguiente?.let { it - aprobados }, siguiente, ultimo)
}

/** Frase de la pantalla de Inicio: reconoce lo hecho y dice lo siguiente, sin dramatismo si el PAPA va bajo. */
fun mensajeDeAvance(aprobados: Int, papa: Double?, meta: Double): String {
    val h = hitoDeAvance(aprobados)
    val siguiente = h.siguiente ?: return "¡Completaste los 180 créditos del plan!"
    fun pct(n: Int) = "${(n / 180.0 * 100).roundToInt()} %"
    val base = if (h.ultimo > 0) "Ya pasaste el ${pct(h.ultimo)} del plan. " else "Cada crédito aprobado cuenta. "
    val falta = "Te faltan ${h.faltan} créditos para el ${pct(siguiente)}."
    return if (papa != null && papa >= meta) "$base$falta Tu PAPA está sobre tu meta de ${"%.1f".format(java.util.Locale.US, meta)}: sigue así." else base + falta
}
