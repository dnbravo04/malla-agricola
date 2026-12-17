package app.mallaagricola.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.mallaagricola.domain.Asignatura
import app.mallaagricola.domain.Componente
import app.mallaagricola.domain.EXIGIDOS
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.OPTATIVAS
import app.mallaagricola.domain.creditosPorTipologia
import app.mallaagricola.domain.descendientes
import app.mallaagricola.domain.porCodigo

/** Comparador de optativas y avance de libre elección (equivale a la pestaña Optativas de la web). */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OptativasScreen(estado: EstadoApp, catalogo: List<Asignatura>) {
    val overrides = estado.catalogo.pre
    val le = creditosPorTipologia(catalogo, estado.historial, estado.plan.plan).getValue(Componente.LE)
    val exigidos = EXIGIDOS.getValue(Componente.LE)

    LazyColumn(contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Caja {
                Text("Libre elección: ${le.aprobados}" + (if (le.enCurso > 0) " +${le.enCurso} en curso" else "") + (if (le.planeados > 0) " +${le.planeados} planeados" else "") + " de $exigidos", fontWeight = FontWeight.SemiBold)
                Row(Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(5.dp)).background(Paleta.papel2)) {
                    val pa = minOf(1f, le.aprobados / exigidos.toFloat())
                    val pc = minOf(1f - pa, le.enCurso / exigidos.toFloat())
                    val pp = minOf(1f - pa - pc, le.planeados / exigidos.toFloat())
                    if (pa > 0f) Box(Modifier.weight(pa).height(10.dp).background(Paleta.brote))
                    if (pc > 0f) Box(Modifier.weight(pc).height(10.dp).background(Paleta.sol))
                    if (pp > 0f) Box(Modifier.weight(pp).height(10.dp).background(Paleta.riego))
                    if (1f - pa - pc - pp > 0f) Box(Modifier.weight(1f - pa - pc - pp).height(10.dp))
                }
                Text("${le.aprobados + le.enCurso + le.planeados} de $exigidos créditos cubiertos. Es el 20% de la carrera y lo defines tú:", fontSize = 13.sp, color = Paleta.tinta2)
                Text("• Profundización de Agrícola: asignaturas del PEP y práctica estudiantil.", fontSize = 13.sp)
                Text("• Informática: materias de Sistemas que el SIA deje ver como LE (bases de datos, IoT, redes).", fontSize = 13.sp)
                Text("• Otras facultades: idiomas, humanidades, deportes formativos.", fontSize = 13.sp)
                Text("• Excedentes de agrupaciones optativas (una segunda de física o de económicas) suelen contar como LE.", fontSize = 13.sp)
            }
        }
        item {
            Text(
                "Cada opción cumple el mismo espacio; lo que cambia es qué te destraba y qué tanto te sirve. Al elegir, agrégala en Ajustes con su código real.",
                fontSize = 13.sp,
                color = Paleta.tinta2,
            )
        }
        OPTATIVAS.forEach { grupo ->
            item(key = grupo.slot) {
                val desc = descendientes(grupo.slot, catalogo, overrides)
                Caja {
                    Text(grupo.t, fontWeight = FontWeight.SemiBold)
                    if (desc.isNotEmpty()) {
                        Text("Este espacio destraba:", fontSize = 12.sp, color = Paleta.tinta2)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            desc.forEach { c -> Etiqueta(porCodigo(catalogo, c)?.n ?: c, Paleta.riego2, Paleta.riego) }
                        }
                    }
                    grupo.l.forEach { op ->
                        Column(Modifier.padding(top = 4.dp)) {
                            Text("${op.n}  ·  ${op.c} · ${op.cr} cr", fontSize = 14.sp)
                            op.rec?.let { Text(it, fontSize = 12.sp, color = Paleta.tinta2) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Caja(contenido: @Composable () -> Unit) {
    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = Paleta.blanco), border = BorderStroke(1.dp, Paleta.linea)) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) { contenido() }
    }
}
