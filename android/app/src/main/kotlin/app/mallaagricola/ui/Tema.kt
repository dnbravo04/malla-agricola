package app.mallaagricola.ui

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.core.view.WindowCompat
import app.mallaagricola.Apariencia
import app.mallaagricola.ModoTema
import app.mallaagricola.R
import app.mallaagricola.domain.EstadoAsignatura
import app.mallaagricola.domain.PRESETS
import app.mallaagricola.domain.PresetId
import app.mallaagricola.domain.Tonos
import app.mallaagricola.domain.construirTonos
import java.util.Locale

/**
 * Paleta de la app: los mismos tokens que la web (papel, tinta, riego…) pero calculados por el motor de temas
 * (`domain/Tema.kt`) según la paleta elegida y el modo claro/oscuro. Todo par texto/fondo pasa AA por construcción.
 *   papel = fondo · blanco = tarjeta · tinta/tinta2 = texto · linea = borde · riego = acento (texto/borde)
 *   brote = aprobado · sol = en curso/aviso · oxido = error · piedra = neutro · plan = planeación
 * `tonos` es estado de Compose: al cambiar la paleta, todo lo que lee `Paleta` se recompone.
 */
object Paleta {
    var tonos: Tonos by mutableStateOf(construirTonos(PRESETS.getValue(PresetId.terracota), false))
    var oscuro = false
    private fun c(hex: String) = Color(0xFF000000 or hex.substring(1).toLong(16))

    val papel get() = c(tonos.fondo)
    val papel2 get() = c(tonos.fondo2)
    val blanco get() = c(tonos.superficie)
    val tinta get() = c(tonos.texto)
    val tinta2 get() = c(tonos.texto2)
    val linea get() = c(tonos.borde)
    val primario get() = c(tonos.primario)
    val sobrePrimario get() = c(tonos.sobrePrimario)
    val riego get() = c(tonos.primarioTxt)
    val riego2 get() = c(tonos.primarioSuave)
    val brote get() = c(tonos.exito)
    val brote2 get() = c(tonos.exitoSuave)
    val broteTxt get() = c(tonos.exitoTxt)
    val sol get() = c(tonos.aviso)
    val sol2 get() = c(tonos.avisoSuave)
    val solTxt get() = c(tonos.avisoTxt)
    val oxido get() = c(tonos.peligroTxt)
    val oxido2 get() = c(tonos.peligroSuave)
    val piedra get() = c(tonos.neutro)
    val piedra2 get() = c(tonos.neutroSuave)
    val piedraTxt get() = c(tonos.neutroTxt)
    val plan get() = c(tonos.plan)
    val plan2 get() = c(tonos.planSuave)
    val planTxt get() = c(tonos.planTxt)
}

/** Plus Jakarta Sans, la misma fuente que la web. */
private val Jakarta = FontFamily(
    Font(R.font.jakarta_regular, FontWeight.Normal),
    Font(R.font.jakarta_medium, FontWeight.Medium),
    Font(R.font.jakarta_semibold, FontWeight.SemiBold),
    Font(R.font.jakarta_bold, FontWeight.Bold),
)

private fun tipografia(): Typography {
    val b = Typography()
    return Typography(
        displayLarge = b.displayLarge.copy(fontFamily = Jakarta), displayMedium = b.displayMedium.copy(fontFamily = Jakarta),
        displaySmall = b.displaySmall.copy(fontFamily = Jakarta), headlineLarge = b.headlineLarge.copy(fontFamily = Jakarta),
        headlineMedium = b.headlineMedium.copy(fontFamily = Jakarta), headlineSmall = b.headlineSmall.copy(fontFamily = Jakarta),
        titleLarge = b.titleLarge.copy(fontFamily = Jakarta), titleMedium = b.titleMedium.copy(fontFamily = Jakarta),
        titleSmall = b.titleSmall.copy(fontFamily = Jakarta), bodyLarge = b.bodyLarge.copy(fontFamily = Jakarta),
        bodyMedium = b.bodyMedium.copy(fontFamily = Jakarta), bodySmall = b.bodySmall.copy(fontFamily = Jakarta),
        labelLarge = b.labelLarge.copy(fontFamily = Jakarta), labelMedium = b.labelMedium.copy(fontFamily = Jakarta),
        labelSmall = b.labelSmall.copy(fontFamily = Jakarta),
    )
}

@Composable
fun MallaTheme(content: @Composable () -> Unit) {
    val oscuro = when (Apariencia.modo) {
        ModoTema.claro -> false
        ModoTema.oscuro -> true
        ModoTema.sistema -> isSystemInDarkTheme()
    }
    val tonos = remember(Apariencia.preset, Apariencia.acento, oscuro) { construirTonos(Apariencia.semillas(), oscuro) }
    Paleta.oscuro = oscuro
    if (Paleta.tonos != tonos) Paleta.tonos = tonos

    val vista = LocalView.current
    SideEffect {
        val ventana = (vista.context as? Activity)?.window ?: return@SideEffect
        val controlador = WindowCompat.getInsetsController(ventana, vista)
        controlador.isAppearanceLightStatusBars = !oscuro
        controlador.isAppearanceLightNavigationBars = !oscuro
    }

    val primario = Paleta.primario
    val sobre = Paleta.sobrePrimario
    val esquema = if (oscuro) {
        darkColorScheme(
            primary = primario, onPrimary = sobre, secondary = Paleta.brote,
            background = Paleta.papel, onBackground = Paleta.tinta, surface = Paleta.blanco, onSurface = Paleta.tinta,
            surfaceVariant = Paleta.papel2, onSurfaceVariant = Paleta.tinta2, outline = Paleta.linea,
            error = Paleta.oxido, errorContainer = Paleta.oxido2,
            primaryContainer = Paleta.riego2, onPrimaryContainer = Paleta.riego,
            secondaryContainer = Paleta.riego2, onSecondaryContainer = Paleta.riego,
        )
    } else {
        lightColorScheme(
            primary = primario, onPrimary = sobre, secondary = Paleta.brote,
            background = Paleta.papel, onBackground = Paleta.tinta, surface = Paleta.blanco, onSurface = Paleta.tinta,
            surfaceVariant = Paleta.papel2, onSurfaceVariant = Paleta.tinta2, outline = Paleta.linea,
            error = Paleta.oxido, errorContainer = Paleta.oxido2,
            primaryContainer = Paleta.riego2, onPrimaryContainer = Paleta.riego,
            secondaryContainer = Paleta.riego2, onSecondaryContainer = Paleta.riego,
        )
    }
    MaterialTheme(colorScheme = esquema, typography = tipografia(), content = content)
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
