package app.mallaagricola.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import app.mallaagricola.domain.EstadoAsignatura
import java.util.Locale

/** Paleta de la web (src/index.css). */
object Paleta {
    val papel = Color(0xFFEEF0E4)
    val papel2 = Color(0xFFE3E7D6)
    val tinta = Color(0xFF1D2419)
    val tinta2 = Color(0xFF55604F)
    val linea = Color(0xFFC9CFB8)
    val riego = Color(0xFF2B6C8C)
    val riego2 = Color(0xFFD6E6EE)
    val brote = Color(0xFF4A7C34)
    val brote2 = Color(0xFFDCEBD0)
    val sol = Color(0xFFC48A15)
    val sol2 = Color(0xFFF6E7BF)
    val oxido = Color(0xFFA33B2C)
    val oxido2 = Color(0xFFF1D3CC)
    val piedra = Color(0xFF9BA192)
    val piedra2 = Color(0xFFDEE1D6)
    val blanco = Color(0xFFFAFBF6)
}

@Composable
fun MallaTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = Paleta.riego,
            onPrimary = Paleta.blanco,
            secondary = Paleta.brote,
            background = Paleta.papel,
            onBackground = Paleta.tinta,
            surface = Paleta.blanco,
            onSurface = Paleta.tinta,
            surfaceVariant = Paleta.papel2,
            onSurfaceVariant = Paleta.tinta2,
            outline = Paleta.linea,
            error = Paleta.oxido,
            errorContainer = Paleta.oxido2,
        ),
        content = content,
    )
}

/** Color de fondo y de texto de cada estado de una asignatura (como las etiquetas de la web). */
fun colorEstado(e: EstadoAsignatura): Pair<Color, Color> = when (e) {
    EstadoAsignatura.aprobada -> Paleta.brote2 to Paleta.brote
    EstadoAsignatura.reprobada -> Paleta.oxido2 to Paleta.oxido
    EstadoAsignatura.curso -> Paleta.riego2 to Paleta.riego
    EstadoAsignatura.cancelada -> Paleta.piedra2 to Paleta.tinta2
    EstadoAsignatura.disponible -> Paleta.sol2 to Paleta.sol
    EstadoAsignatura.bloqueada -> Paleta.piedra2 to Paleta.piedra
}

fun etiquetaEstado(e: EstadoAsignatura): String = when (e) {
    EstadoAsignatura.aprobada -> "aprobada"
    EstadoAsignatura.reprobada -> "reprobada"
    EstadoAsignatura.curso -> "en curso"
    EstadoAsignatura.cancelada -> "cancelada"
    EstadoAsignatura.disponible -> "disponible"
    EstadoAsignatura.bloqueada -> "bloqueada"
}

/** PAPA con dos decimales, o '—'. */
fun fmtPapa(n: Double?): String = if (n == null || n.isNaN()) "—" else String.format(Locale.US, "%.2f", n)

/** Nota con una décima, o '—'. */
fun fmtNota(n: Double?): String = if (n == null || n.isNaN()) "—" else String.format(Locale.US, "%.1f", n)

/** Acepta coma o punto; solo 0.0–5.0. */
fun parseNota(texto: String): Double? = texto.trim().replace(',', '.').toDoubleOrNull()?.takeIf { it in 0.0..5.0 }
