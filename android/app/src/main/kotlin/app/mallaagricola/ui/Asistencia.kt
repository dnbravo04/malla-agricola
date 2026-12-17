package app.mallaagricola.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.mallaagricola.domain.Asistencia
import app.mallaagricola.domain.Evaluacion
import app.mallaagricola.domain.Falta
import app.mallaagricola.domain.Fuente
import app.mallaagricola.domain.extraerEvaluaciones
import app.mallaagricola.domain.faltasMaximas
import app.mallaagricola.domain.perdidoPorFaltas
import java.time.LocalDate

/** Control de asistencia de una asignatura (art. 22 y 32): faltas usadas contra el tope que fija el programa. */
@Composable
fun BloqueAsistencia(asistencia: Asistencia?, guardar: (Asistencia?) -> Unit) {
    if (asistencia == null) {
        OutlinedButton(onClick = { guardar(Asistencia(tot = 32, lim = 20)) }) { Text("+ control de asistencia") }
        return
    }
    val max = faltasMaximas(asistencia.tot, asistencia.lim)
    val quedan = max - asistencia.faltas.size
    val perdida = perdidoPorFaltas(asistencia.faltas.size, max)
    val pct = if (asistencia.tot > 0) (asistencia.tot - asistencia.faltas.size) * 100.0 / asistencia.tot else 100.0
    var fecha by remember { mutableStateOf(LocalDate.now().toString()) }
    var nota by remember { mutableStateOf("") }
    val fechaValida = runCatching { LocalDate.parse(fecha) }.isSuccess

    Column(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 4.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("${asistencia.faltas.size} / $max", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = if (perdida) Paleta.oxido else Paleta.tinta)
            Text("faltas usadas (tope ${asistencia.lim}% de ${asistencia.tot} sesiones) · ${"%.0f".format(pct)}% de asistencia", fontSize = 13.sp, modifier = Modifier.weight(1f, fill = false))
        }
        asistencia.faltas.forEachIndexed { i, f ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(f.fecha + (f.nota?.let { " — $it" } ?: ""), fontSize = 13.sp, modifier = Modifier.weight(1f))
                TextButton(onClick = { guardar(asistencia.copy(faltas = asistencia.faltas.filterIndexed { j, _ -> j != i })) }) { Text("Quitar", color = Paleta.tinta2) }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(fecha, { fecha = it.trim() }, label = { Text("Fecha (AAAA-MM-DD)") }, isError = !fechaValida, singleLine = true, modifier = Modifier.weight(1f))
            OutlinedTextField(nota, { nota = it }, label = { Text("Nota") }, singleLine = true, modifier = Modifier.weight(1f))
        }
        OutlinedButton(
            enabled = fechaValida,
            onClick = {
                guardar(asistencia.copy(faltas = (asistencia.faltas + Falta(fecha, nota.trim().ifEmpty { null })).sortedBy { it.fecha }))
                nota = ""
            },
        ) { Text("+ registrar falta") }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CampoEntero("Sesiones", asistencia.tot, Modifier.weight(1f)) { guardar(asistencia.copy(tot = maxOf(1, it))) }
            CampoEntero("Tope de ausencias (%)", asistencia.lim, Modifier.weight(1f)) { guardar(asistencia.copy(lim = it.coerceIn(1, 100))) }
        }
        Text("El tope lo fija el programa de cada asignatura (Acuerdo 008, art. 22); 20% es solo el valor por defecto.", fontSize = 12.sp, color = Paleta.tinta2)
        when {
            perdida -> Text("Ya te pasaste del tope de ausencias del programa: la nota final queda en 0.0 sin importar tus notas (art. 32).", fontSize = 12.sp, color = Paleta.oxido)
            quedan <= 2 -> Text("Te quedan $quedan faltas antes de perder el curso por asistencia.", fontSize = 12.sp, color = Paleta.oxido)
            else -> Text("Te quedan $quedan faltas.", fontSize = 12.sp, color = Paleta.tinta2)
        }
        TextButton(onClick = { guardar(null) }) { Text("Quitar el control de asistencia", color = Paleta.tinta2) }
    }
}

@Composable
private fun CampoEntero(etiqueta: String, valor: Int, modifier: Modifier, alCambiar: (Int) -> Unit) {
    var texto by remember(valor) { mutableStateOf(valor.toString()) }
    OutlinedTextField(
        value = texto,
        onValueChange = { v -> texto = v.filter(Char::isDigit); texto.toIntOrNull()?.let(alCambiar) },
        label = { Text(etiqueta, fontSize = 11.sp) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        modifier = modifier,
    )
}

/**
 * Pega el texto de un programa de asignatura, extrae evaluaciones con regex (sin IA) y las deja
 * editables antes de confirmar: es una heurística y puede fallar, nunca se guarda directo.
 */
@Composable
fun DialogoLectorPrograma(alConfirmar: (List<Evaluacion>) -> Unit, alCancelar: () -> Unit) {
    var texto by remember { mutableStateOf("") }
    var filas by remember { mutableStateOf<List<Evaluacion>?>(null) }

    AlertDialog(
        onDismissRequest = alCancelar,
        title = { Text("Leer programa") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (filas == null) {
                    Text("Pega el texto del programa. Busca porcentajes, nombres y fechas cercanas; revísalo antes de confirmar, no siempre acierta.", fontSize = 13.sp, color = Paleta.tinta2)
                    OutlinedTextField(texto, { texto = it }, placeholder = { Text("Parcial 1: 25% - 8 de octubre\nQuices: 20%") }, minLines = 5, modifier = Modifier.fillMaxWidth())
                } else if (filas!!.isEmpty()) {
                    Text("No se encontró ningún porcentaje en ese texto.", fontSize = 13.sp, color = Paleta.tinta2)
                } else {
                    filas!!.forEachIndexed { i, e ->
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(e.n, { v -> filas = filas!!.mapIndexed { j, x -> if (j == i) x.copy(n = v) else x } }, label = { Text("Nombre") }, singleLine = true, modifier = Modifier.weight(1.4f))
                            OutlinedTextField(
                                e.w?.toInt()?.toString() ?: "", { v -> filas = filas!!.mapIndexed { j, x -> if (j == i) x.copy(w = v.toDoubleOrNull()) else x } },
                                label = { Text("%") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(0.7f),
                            )
                            TextButton(onClick = { filas = filas!!.filterIndexed { j, _ -> j != i } }) { Text("×") }
                        }
                        OutlinedTextField(e.f, { v -> filas = filas!!.mapIndexed { j, x -> if (j == i) x.copy(f = v.trim()) else x } }, label = { Text("Fecha (AAAA-MM-DD)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    }
                }
            }
        },
        confirmButton = {
            if (filas == null) {
                Button(enabled = texto.isNotBlank(), onClick = {
                    filas = extraerEvaluaciones(texto).map { Evaluacion(n = it.nombre, w = it.peso?.toDouble(), g = null, f = it.fecha ?: "", fuenteF = Fuente.inferido) }
                }) { Text("Extraer") }
            } else {
                Button(enabled = filas!!.isNotEmpty(), onClick = { alConfirmar(filas!!) }) { Text("Confirmar y agregar (${filas!!.size})") }
            }
        },
        dismissButton = { TextButton(onClick = alCancelar) { Text("Cancelar") } },
    )
}
