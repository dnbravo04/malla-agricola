package app.mallaagricola.ui

import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Mismos iconos de trazo que la web (src/components/Icono.tsx), dibujados desde las mismas rutas SVG. */
private val RUTAS = mapOf(
    "inicio" to "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
    "malla" to "M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z",
    "semestre" to "M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z",
    "plan" to "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14",
    "notas" to "M3 3v18h18 M7 15l4-5 3 3 5-7",
    "horario" to "M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4",
    "opt" to "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
    "ajustes" to "M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M7 10v4 M17 16v4",
    "mas" to "M5 12h.01 M12 12h.01 M19 12h.01",
    "reloj" to "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2",
    "meta" to "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 12h.01",
)

private val cache = HashMap<String, ImageVector>()

private fun vector(nombre: String): ImageVector = cache.getOrPut(nombre) {
    ImageVector.Builder(nombre, 24.dp, 24.dp, 24f, 24f).addPath(
        PathParser().parsePathString(RUTAS.getValue(nombre)).toNodes(),
        stroke = SolidColor(Color.Black),
        strokeLineWidth = if (nombre == "mas") 3f else 1.75f,
        strokeLineCap = StrokeCap.Round,
        strokeLineJoin = StrokeJoin.Round,
    ).build()
}

@Composable
fun Icono(nombre: String, color: Color, modifier: Modifier = Modifier, tamano: Dp = 22.dp) {
    Icon(vector(nombre), contentDescription = null, tint = color, modifier = modifier.size(tamano))
}
