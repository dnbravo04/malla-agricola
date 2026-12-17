package app.mallaagricola.domain

import kotlin.math.atan2
import kotlin.math.cbrt
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Motor de temas: port 1:1 de `src/lib/tema.ts`. Construye la paleta completa (clara u oscura) a partir de
 * unas semillas en OKLCH y ajusta cada color hasta cumplir el contraste que le toca (WCAG AA: 4.5:1 en
 * texto, 3:1 en elementos gráficos). Si cambia uno de los dos, se cambia el otro.
 */
data class Semillas(val h: Double, val c: Double, val nh: Double, val nc: Double)

enum class PresetId(val nombre: String) {
    terracota("Terracota y salvia"), teal("Teal y ámbar"), indigo("Índigo y coral"), grafito("Grafito y lima"), propio("Color propio"),
}

val PRESETS: Map<PresetId, Semillas> = mapOf(
    PresetId.terracota to Semillas(40.0, 0.135, 85.0, 0.012),
    PresetId.teal to Semillas(195.0, 0.10, 200.0, 0.01),
    PresetId.indigo to Semillas(275.0, 0.16, 275.0, 0.01),
    PresetId.grafito to Semillas(128.0, 0.17, 255.0, 0.004),
)

/** Matiz fijo de cada estado: el significado no cambia con el tema. */
private const val H_EXITO = 150.0
private const val H_AVISO = 75.0
private const val H_PELIGRO = 25.0
private const val H_INFO = 240.0
private const val H_PLAN = 305.0
private const val H_NEUTRO = 110.0

data class Tonos(
    val fondo: String, val fondo2: String, val superficie: String, val borde: String, val texto: String, val texto2: String,
    val primario: String, val sobrePrimario: String, val primarioSuave: String, val primarioTxt: String,
    val exito: String, val exitoSuave: String, val exitoTxt: String,
    val aviso: String, val avisoSuave: String, val avisoTxt: String,
    val peligro: String, val peligroSuave: String, val peligroTxt: String,
    val info: String, val infoSuave: String, val infoTxt: String,
    val plan: String, val planSuave: String, val planTxt: String,
    val neutro: String, val neutroSuave: String, val neutroTxt: String,
)

private fun aLineal(v: Double) = if (v <= 0.04045) v / 12.92 else ((v + 0.055) / 1.055).pow(2.4)
private fun aGamma(v: Double) = if (v <= 0.0031308) 12.92 * v else 1.055 * v.pow(1 / 2.4) - 0.055

private fun oklchALineal(l0: Double, c: Double, h: Double): DoubleArray {
    val a = c * cos(Math.toRadians(h))
    val b = c * sin(Math.toRadians(h))
    val l = (l0 + 0.3963377774 * a + 0.2158037573 * b).pow(3)
    val m = (l0 - 0.1055613458 * a - 0.0638541728 * b).pow(3)
    val s = (l0 - 0.0894841775 * a - 1.291485548 * b).pow(3)
    return doubleArrayOf(
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    )
}

private fun dentro(rgb: DoubleArray) = rgb.all { it >= -0.0005 && it <= 1.0005 }

/** OKLCH → "#rrggbb". Si se sale del gamut sRGB, baja la saturación (no el matiz) hasta que quepa. */
fun hexDeOklch(l: Double, c: Double, h: Double): String {
    var cc = c
    var rgb = oklchALineal(l, cc, h)
    var i = 0
    while (i < 40 && !dentro(rgb)) {
        cc *= 0.93
        rgb = oklchALineal(l, cc, h)
        i++
    }
    return "#" + rgb.joinToString("") { v ->
        val g = aGamma(min(1.0, max(0.0, v)))
        (min(1.0, max(0.0, g)) * 255).roundToInt().toString(16).padStart(2, '0')
    }
}

private fun linealDeHex(hex: String): DoubleArray {
    val n = hex.substring(1).toInt(16)
    return doubleArrayOf(aLineal(((n shr 16) and 255) / 255.0), aLineal(((n shr 8) and 255) / 255.0), aLineal((n and 255) / 255.0))
}

data class Oklch(val l: Double, val c: Double, val h: Double)

fun oklchDeHex(hex: String): Oklch {
    val (r, g, b) = linealDeHex(hex)
    val l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    val m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    val s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    val ll = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
    val a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
    val bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    return Oklch(ll, hypot(a, bb), (Math.toDegrees(atan2(bb, a)) + 360) % 360)
}

private val HEX = Regex("^#[0-9a-fA-F]{6}$")
fun esHex(texto: String) = HEX.matches(texto)

private fun luminancia(hex: String): Double {
    val (r, g, b) = linealDeHex(hex)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Relación de contraste WCAG entre dos colores hex. */
fun contraste(a: String, b: String): Double {
    val x = luminancia(a)
    val y = luminancia(b)
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)
}

/** Recorre la claridad desde `desde` hacia `hasta` hasta que `cumple(hex)`; si nunca cumple, devuelve el extremo. */
private fun buscar(h: Double, c: Double, desde: Double, hasta: Double, cumple: (String) -> Boolean): String {
    val paso = if (desde < hasta) 0.01 else -0.01
    var hex = hexDeOklch(desde, c, h)
    var l = desde
    while (if (paso > 0) l <= hasta else l >= hasta) {
        hex = hexDeOklch(l, c, h)
        if (cumple(hex)) return hex
        l += paso
    }
    return hex
}

fun semillasDeAcento(hex: String): Semillas {
    val o = oklchDeHex(hex)
    return Semillas(o.h, min(0.2, max(0.04, o.c)), o.h, 0.008)
}

fun construirTonos(s: Semillas, oscuro: Boolean): Tonos {
    val fondo = hexDeOklch(if (oscuro) 0.17 else 0.972, s.nc, s.nh)
    val fondo2 = hexDeOklch(if (oscuro) 0.21 else 0.945, s.nc, s.nh)
    val superficie = hexDeOklch(if (oscuro) 0.235 else 0.995, s.nc * 0.6, s.nh)
    val borde = hexDeOklch(if (oscuro) 0.33 else 0.89, s.nc * 1.2, s.nh)
    val texto = buscar(s.nh, s.nc, if (oscuro) 0.96 else 0.22, if (oscuro) 0.9 else 0.1) { contraste(it, fondo) >= 7 && contraste(it, superficie) >= 7 }
    val sobreTodo = { x: String -> contraste(x, fondo) >= 4.5 && contraste(x, fondo2) >= 4.5 && contraste(x, superficie) >= 4.5 }
    val texto2 = buscar(s.nh, s.nc * 1.5, if (oscuro) 0.78 else 0.46, if (oscuro) 0.95 else 0.3, sobreTodo)

    val claroEncima = "#ffffff"
    val oscuroEncima = hexDeOklch(0.18, s.nc, s.nh)
    var primario = hexDeOklch(if (oscuro) 0.76 else 0.55, s.c, s.h)
    var sobrePrimario = if (contraste(primario, claroEncima) >= contraste(primario, oscuroEncima)) claroEncima else oscuroEncima
    if (contraste(primario, sobrePrimario) < 4.5) {
        primario = buscar(s.h, s.c, if (oscuro) 0.76 else 0.55, if (oscuro) 0.9 else 0.3) { contraste(it, if (oscuro) oscuroEncima else claroEncima) >= 4.5 }
        sobrePrimario = if (oscuro) oscuroEncima else claroEncima
    }

    fun suave(h: Double, c: Double) = hexDeOklch(if (oscuro) 0.3 else 0.94, c * (if (oscuro) 0.4 else 0.28), h)
    fun txt(h: Double, c: Double, bgSuave: String) =
        buscar(h, c, if (oscuro) 0.86 else 0.42, if (oscuro) 0.97 else 0.2) { contraste(it, bgSuave) >= 4.5 && sobreTodo(it) }
    fun solido(h: Double, c: Double) =
        buscar(h, c, if (oscuro) 0.74 else 0.6, if (oscuro) 0.9 else 0.4) { contraste(it, fondo) >= 3 && contraste(it, superficie) >= 3 }

    class E(val base: String, val suave: String, val txt: String)
    fun estado(h: Double, c: Double): E { val bg = suave(h, c); return E(solido(h, c), bg, txt(h, c, bg)) }
    val exito = estado(H_EXITO, 0.13)
    val aviso = estado(H_AVISO, 0.13)
    val peligro = estado(H_PELIGRO, 0.13)
    val info = estado(H_INFO, 0.13)
    val plan = estado(H_PLAN, 0.13)
    val neutro = estado(H_NEUTRO, 0.015)
    val pSuave = suave(s.h, s.c)

    return Tonos(
        fondo, fondo2, superficie, borde, texto, texto2, primario, sobrePrimario, pSuave, txt(s.h, s.c, pSuave),
        exito.base, exito.suave, exito.txt, aviso.base, aviso.suave, aviso.txt, peligro.base, peligro.suave, peligro.txt,
        info.base, info.suave, info.txt, plan.base, plan.suave, plan.txt, neutro.base, neutro.suave, neutro.txt,
    )
}
