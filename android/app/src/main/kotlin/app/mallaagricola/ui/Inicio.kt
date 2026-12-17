package app.mallaagricola.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.mallaagricola.domain.COMP
import app.mallaagricola.domain.Asignatura
import app.mallaagricola.domain.EXIGIDOS
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.EstadoRegistro
import app.mallaagricola.domain.PuntoPapa
import app.mallaagricola.domain.creditosAprobadosDelPlan
import app.mallaagricola.domain.creditosPorTipologia
import app.mallaagricola.domain.mensajeDeAvance
import app.mallaagricola.domain.notasProyectadas
import app.mallaagricola.domain.papa
import app.mallaagricola.domain.proximaEvaluacion
import app.mallaagricola.domain.puntosGraficaPapa
import app.mallaagricola.domain.resumenCupo
import java.time.LocalDate
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

@Composable
private fun Tarjeta(modifier: Modifier = Modifier, contenido: @Composable () -> Unit) {
    Card(
        modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = Paleta.blanco),
        border = BorderStroke(1.dp, Paleta.linea),
    ) { Column(Modifier.padding(18.dp)) { contenido() } }
}

@Composable
private fun Dato(valor: String, etiqueta: String, nota: String?, modifier: Modifier) {
    Card(
        modifier,
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Paleta.blanco),
        border = BorderStroke(1.dp, Paleta.linea),
    ) {
        Column(Modifier.padding(14.dp)) {
            Text(valor, fontSize = 24.sp, fontWeight = FontWeight.Bold, color = Paleta.tinta)
            Text(etiqueta, fontSize = 12.sp, color = Paleta.tinta2, modifier = Modifier.padding(top = 4.dp))
            if (nota != null) Text(nota, fontSize = 11.sp, color = Paleta.tinta2)
        }
    }
}

/** Anillo de progreso: aprobado y en curso sobre el total; el trazo se llena al aparecer (el sistema puede apagar la animación). */
@Composable
private fun Anillo(aprobados: Int, enCurso: Int, total: Int, porcentaje: Int) {
    val avance = remember { Animatable(0f) }
    LaunchedEffect(aprobados, enCurso) { avance.animateTo(1f, tween(800)) }
    val fondo = Paleta.papel2
    val verde = Paleta.brote
    val ambar = Paleta.sol
    Box(Modifier.size(128.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.size(128.dp)) {
            val grosor = 12.dp.toPx()
            val lado = size.minDimension - grosor
            val esquina = Offset(grosor / 2, grosor / 2)
            val caja = Size(lado, lado)
            drawArc(fondo, 0f, 360f, false, esquina, caja, style = Stroke(grosor))
            val gradosAprob = 360f * aprobados / total * avance.value
            val gradosCurso = 360f * enCurso / total * avance.value
            if (gradosAprob > 1f) drawArc(verde, -90f, gradosAprob - 1f, false, esquina, caja, style = Stroke(grosor, cap = StrokeCap.Round))
            if (gradosCurso > 1f) drawArc(ambar, -90f + gradosAprob, gradosCurso - 1f, false, esquina, caja, style = Stroke(grosor, cap = StrokeCap.Round))
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("$porcentaje%", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = Paleta.tinta)
            Text("del plan", fontSize = 11.sp, color = Paleta.tinta2)
        }
    }
}

@Composable
private fun Chip(texto: String, fondo: Color, color: Color) {
    Text(texto, fontSize = 12.sp, fontWeight = FontWeight.Medium, color = color,
        modifier = Modifier.padding(end = 6.dp).background(fondo, RoundedCornerShape(50)).padding(horizontal = 10.dp, vertical = 4.dp))
}

@Composable
private fun TituloTarjeta(texto: String, icono: String? = null) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(bottom = 10.dp)) {
        if (icono != null) Icono(icono, Paleta.riego, Modifier.padding(end = 8.dp), 20.dp)
        Text(texto, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Paleta.tinta)
    }
}

/** Pantalla de entrada: lo importante de hoy (avance, PAPA, próxima evaluación, avisos) y accesos al detalle. */
@Composable
fun InicioScreen(estado: EstadoApp, catalogo: List<Asignatura>, hoy: LocalDate, onIr: (String) -> Unit) {
    val h = estado.historial
    val real = papa(catalogo, h).papa
    val proyectado = papa(catalogo, h, notasProyectadas(catalogo, h, estado.semestre.evals)).papa
    val aprobados = creditosAprobadosDelPlan(catalogo, h)
    val cursando = catalogo.filter { h[it.c]?.e == EstadoRegistro.curso }
    val enCurso = cursando.sumOf { it.cr }
    val cupo = resumenCupo(catalogo, h, estado.config.ajusteCupo ?: 0)
    val calibrado = estado.config.cupoCalibrado == true
    val meta = estado.config.metaPapa
    val proxima = proximaEvaluacion(catalogo, h, estado.semestre.evals, hoy)
    val pct = (aprobados / 180.0 * 100).roundToInt()
    val porTipo = creditosPorTipologia(catalogo, h, estado.plan.plan)
    val puntos = puntosGraficaPapa(catalogo, h, estado.plan.plan, estado.config.notaSup, estado.semestre.evals)

    Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 14.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Tarjeta {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                Anillo(aprobados, enCurso, 180, pct)
                Column(Modifier.weight(1f)) {
                    Text("$aprobados de 180 créditos", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Paleta.tinta)
                    Text(mensajeDeAvance(aprobados, real, meta), fontSize = 13.sp, color = Paleta.tinta2, modifier = Modifier.padding(top = 4.dp, bottom = 8.dp))
                    Row { Chip("$aprobados aprobados", Paleta.brote2, Paleta.broteTxt); Chip("$enCurso en curso", Paleta.sol2, Paleta.solTxt) }
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Dato(fmtPapa(real), "PAPA", "meta ${"%.1f".format(Locale.US, meta)}", Modifier.weight(1f))
            Dato(fmtPapa(proyectado), "PAPA proyectado", "con lo evaluado hoy", Modifier.weight(1f))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Dato(cupo.margen.toString(), "Margen de cupo", if (calibrado) null else "estimado", Modifier.weight(1f))
            Dato((180 - aprobados).toString(), "Créditos pendientes", null, Modifier.weight(1f))
        }
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            AvisoPapa(real, proyectado)
            AvisoCupo(cupo, calibrado)
        }
        Tarjeta {
            TituloTarjeta("Lo próximo", "reloj")
            if (proxima != null) {
                val dias = when (proxima.dias) { 0 -> "hoy"; 1 -> "mañana"; else -> "en ${proxima.dias} días" }
                Column(
                    Modifier.fillMaxWidth().background(Paleta.riego2, RoundedCornerShape(16.dp)).clickable { onIr("semestre") }.padding(14.dp),
                ) {
                    Text(dias, fontSize = 24.sp, fontWeight = FontWeight.Bold, color = Paleta.riego)
                    Text(proxima.texto, fontSize = 13.sp, color = Paleta.tinta)
                }
            } else {
                Text("Cuando pongas fechas a tus evaluaciones en Semestre, la próxima aparece aquí.", fontSize = 13.sp, color = Paleta.tinta2)
            }
        }
        Tarjeta {
            TituloTarjeta("En curso ($enCurso cr)", "semestre")
            if (cursando.isEmpty()) Text("Nada inscrito este periodo. Márcalas en la Malla.", fontSize = 13.sp, color = Paleta.tinta2)
            cursando.forEach { x ->
                Row(Modifier.fillMaxWidth().clickable { onIr("semestre") }.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(x.n, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Paleta.tinta, modifier = Modifier.weight(1f))
                    Chip("${x.cr} cr", Paleta.sol2, Paleta.solTxt)
                }
            }
        }
        Tarjeta {
            TituloTarjeta("Créditos por tipología")
            EXIGIDOS.forEach { (k, exigido) ->
                val d = porTipo.getValue(k)
                Column(Modifier.padding(bottom = 10.dp)) {
                    Row(Modifier.fillMaxWidth()) {
                        Text(COMP.getValue(k), fontSize = 13.sp, color = Paleta.tinta, modifier = Modifier.weight(1f))
                        Text(
                            "${d.aprobados}${if (d.enCurso > 0) " +${d.enCurso} en curso" else ""} / $exigido",
                            fontSize = 12.sp, color = Paleta.tinta2,
                        )
                    }
                    Barra(d.aprobados.toFloat() / exigido, d.enCurso.toFloat() / exigido, d.planeados.toFloat() / exigido)
                }
            }
        }
        Tarjeta {
            TituloTarjeta("PAPA en el tiempo")
            GraficaPapa(puntos, meta)
        }
    }
}

@Composable
private fun Barra(aprobado: Float, enCurso: Float, planeado: Float) {
    val fondo = Paleta.papel2
    val c1 = Paleta.brote
    val c2 = Paleta.sol
    val c3 = Paleta.plan
    Canvas(Modifier.fillMaxWidth().padding(top = 4.dp).height(8.dp)) {
        val r = androidx.compose.ui.geometry.CornerRadius(size.height / 2)
        drawRoundRect(fondo, size = size, cornerRadius = r)
        val a = min(1f, aprobado)
        val b = min(1f - a, enCurso)
        val p = min(1f - a - b, planeado)
        var x = 0f
        for ((frac, color) in listOf(a to c1, b to c2, p to c3)) {
            if (frac > 0f) drawRoundRect(color, Offset(x, 0f), Size(size.width * frac, size.height), r)
            x += size.width * frac
        }
    }
}

@Composable
private fun GraficaPapa(puntos: List<PuntoPapa>, meta: Double) {
    if (puntos.isEmpty()) {
        Text("Aún no hay periodos cerrados ni plan para graficar.", fontSize = 13.sp, color = Paleta.tinta2)
        return
    }
    val medidor = rememberTextMeasurer()
    val linea = Paleta.primario
    val rejilla = Paleta.linea
    val blanco = Paleta.blanco
    val txt = Paleta.tinta2
    val etiquetaValor = Paleta.tinta
    val color = Paleta.riego
    val ymin = min(3.5, min(puntos.minOf { it.v }, meta)) - 0.1
    val ymax = max(4.6, max(puntos.maxOf { it.v }, meta)) + 0.1
    Canvas(Modifier.fillMaxWidth().height(190.dp)) {
        val izq = 30.dp.toPx(); val der = 24.dp.toPx(); val arr = 18.dp.toPx(); val aba = 26.dp.toPx()
        val ancho = size.width - izq - der
        val alto = size.height - arr - aba
        fun xs(i: Int) = izq + (if (puntos.size > 1) i.toFloat() / (puntos.size - 1) else 0.5f) * ancho
        fun ys(v: Double) = arr + (1 - ((v - ymin) / (ymax - ymin)).toFloat()) * alto
        val estilo = TextStyle(fontSize = 10.sp)
        for (v in listOf(3.5, 4.0, 4.5, 5.0).filter { it > ymin && it < ymax }) {
            drawLine(rejilla, Offset(izq, ys(v)), Offset(size.width - der, ys(v)), 1.dp.toPx())
            val t = medidor.measure("%.1f".format(Locale.US, v), estilo.copy(color = txt))
            drawText(t, topLeft = Offset(izq - 6.dp.toPx() - t.size.width, ys(v) - t.size.height / 2f))
        }
        val m = medidor.measure("meta %.1f".format(Locale.US, meta), estilo.copy(color = color))
        drawLine(color, Offset(izq, ys(meta)), Offset(size.width - der, ys(meta)), 1.dp.toPx(),
            pathEffect = androidx.compose.ui.graphics.PathEffect.dashPathEffect(floatArrayOf(12f, 9f)))
        drawText(m, topLeft = Offset(size.width - der - m.size.width, ys(meta) - m.size.height - 2.dp.toPx()))
        val ruta = Path()
        puntos.forEachIndexed { i, p -> if (i == 0) ruta.moveTo(xs(i), ys(p.v)) else ruta.lineTo(xs(i), ys(p.v)) }
        val area = Path().apply {
            addPath(ruta); lineTo(xs(puntos.size - 1), arr + alto); lineTo(xs(0), arr + alto); close()
        }
        drawPath(area, Brush.verticalGradient(listOf(linea.copy(alpha = 0.28f), linea.copy(alpha = 0f)), startY = arr, endY = arr + alto))
        drawPath(ruta, linea, style = Stroke(2.5.dp.toPx(), cap = StrokeCap.Round))
        puntos.forEachIndexed { i, p ->
            drawCircle(if (p.real) linea else blanco, 5.dp.toPx(), Offset(xs(i), ys(p.v)))
            drawCircle(if (p.real) blanco else linea, 5.dp.toPx(), Offset(xs(i), ys(p.v)), style = Stroke(2.dp.toPx()))
            if (puntos.size <= 6 || p.real || i == puntos.size - 1) {
                val v = medidor.measure("%.2f".format(Locale.US, p.v), estilo.copy(color = etiquetaValor, textAlign = TextAlign.Center))
                drawText(v, topLeft = Offset(xs(i) - v.size.width / 2f, ys(p.v) - 8.dp.toPx() - v.size.height))
                val n = medidor.measure(p.n, estilo.copy(color = txt))
                drawText(n, topLeft = Offset(min(max(xs(i) - n.size.width / 2f, 0f), size.width - n.size.width), size.height - n.size.height))
            }
        }
    }
}
