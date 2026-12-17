package app.mallaagricola.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import app.mallaagricola.domain.EstadoAsignatura
import java.util.Locale

/**
 * Paleta de la web (src/index.css), con su variante oscura. Los `*Txt` son los tonos para texto sobre
 * los fondos suaves: los colores base no llegan a 4.5:1 de contraste (WCAG AA) sobre ellos.
 * `oscuro` lo fija `MallaTheme` según el tema del sistema; al cambiarlo Android recrea la actividad.
 */
object Paleta {
    var oscuro = false
    private fun c(claro: Long, os: Long) = Color(if (oscuro) os else claro)

    val papel get() = c(0xFFEEF0E4, 0xFF151A12)
    val papel2 get() = c(0xFFE3E7D6, 0xFF1D2419)
    val tinta get() = c(0xFF1D2419, 0xFFE8ECDC)
    val tinta2 get() = c(0xFF55604F, 0xFFAAB4A0)
    val linea get() = c(0xFFC9CFB8, 0xFF35402F)
    val riego get() = c(0xFF2B6C8C, 0xFF6CB4D6)
    val riego2 get() = c(0xFFD6E6EE, 0xFF1B3441)
    val brote get() = c(0xFF4A7C34, 0xFF8CC470)
    val brote2 get() = c(0xFFDCEBD0, 0xFF22331A)
    val broteTxt get() = c(0xFF33581F, 0xFF8CC470)
    val sol get() = c(0xFFC48A15, 0xFFE2B04A)
    val sol2 get() = c(0xFFF6E7BF, 0xFF3A2D0E)
    val solTxt get() = c(0xFF7A5000, 0xFFE2B04A)
    val oxido get() = c(0xFFA33B2C, 0xFFEC8C7C)
    val oxido2 get() = c(0xFFF1D3CC, 0xFF43211B)
    val piedra get() = c(0xFF9BA192, 0xFF8D9484)
    val piedra2 get() = c(0xFFDEE1D6, 0xFF2A3125)
    val piedraTxt get() = c(0xFF5C6254, 0xFF8D9484)
    val blanco get() = c(0xFFFAFBF6, 0xFF1F271B)

    /** La banda de arriba es oscura en los dos temas (es la identidad de la app), con texto fijo claro. */
    val encabezado = Color(0xFF1D2419)
    val sobreEncabezado = Color(0xFFEEF0E4)
    val sobreEncabezado2 = Color(0xFF9BA192)
}

@Composable
fun MallaTheme(content: @Composable () -> Unit) {
    val oscuro = isSystemInDarkTheme()
    Paleta.oscuro = oscuro
    val primary = Paleta.riego
    val onPrimary = if (oscuro) Paleta.papel else Paleta.blanco
    val esquema = if (oscuro) {
        darkColorScheme(
            primary = primary, onPrimary = onPrimary, secondary = Paleta.brote,
            background = Paleta.papel, onBackground = Paleta.tinta, surface = Paleta.blanco, onSurface = Paleta.tinta,
            surfaceVariant = Paleta.papel2, onSurfaceVariant = Paleta.tinta2, outline = Paleta.linea,
            error = Paleta.oxido, errorContainer = Paleta.oxido2,
            // Los contenedores (pestaña activa, chips, riel del deslizador) salían en el lila por defecto de Material.
            primaryContainer = Paleta.riego2, onPrimaryContainer = Paleta.tinta,
            secondaryContainer = Paleta.riego2, onSecondaryContainer = Paleta.tinta,
        )
    } else {
        lightColorScheme(
            primary = primary, onPrimary = onPrimary, secondary = Paleta.brote,
            background = Paleta.papel, onBackground = Paleta.tinta, surface = Paleta.blanco, onSurface = Paleta.tinta,
            surfaceVariant = Paleta.papel2, onSurfaceVariant = Paleta.tinta2, outline = Paleta.linea,
            error = Paleta.oxido, errorContainer = Paleta.oxido2,
            // Los contenedores (pestaña activa, chips, riel del deslizador) salían en el lila por defecto de Material.
            primaryContainer = Paleta.riego2, onPrimaryContainer = Paleta.tinta,
            secondaryContainer = Paleta.riego2, onSecondaryContainer = Paleta.tinta,
        )
    }
    MaterialTheme(
        colorScheme = esquema,
        content = content,
    )
}

/** Color de fondo y de texto de cada estado de una asignatura (como las etiquetas de la web). */
fun colorEstado(e: EstadoAsignatura): Pair<Color, Color> = when (e) {
    EstadoAsignatura.aprobada -> Paleta.brote2 to Paleta.broteTxt
    EstadoAsignatura.reprobada -> Paleta.oxido2 to Paleta.oxido
    EstadoAsignatura.curso -> Paleta.sol2 to Paleta.solTxt
    EstadoAsignatura.cancelada -> Paleta.piedra2 to Paleta.tinta2
    EstadoAsignatura.disponible -> Paleta.riego2 to Paleta.riego
    EstadoAsignatura.bloqueada -> Paleta.piedra2 to Paleta.piedraTxt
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
