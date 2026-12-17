package app.mallaagricola.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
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
import app.mallaagricola.AppViewModel
import app.mallaagricola.domain.Asignatura
import app.mallaagricola.domain.BloqueHorario
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.EstadoRegistro
import app.mallaagricola.domain.Fuente
import app.mallaagricola.domain.diasHasta
import app.mallaagricola.domain.porCodigo
import java.time.LocalDate

private val DIAS = listOf("Lun", "Mar", "Mié", "Jue", "Vie", "Sáb")
private val HORA = Regex("""^([01]?\d|2[0-3]):[0-5]\d$""")

private fun minutos(hhmm: String): Int {
    val (h, m) = hhmm.split(":").map { it.toIntOrNull() ?: 0 }.let { (it.getOrNull(0) ?: 0) to (it.getOrNull(1) ?: 0) }
    return h * 60 + m
}

/**
 * Horario y fechas. En el teléfono la semana va como agenda por día (una cuadrícula de 6 columnas no
 * cabe). Los días casi nunca salen del PDF del SIA: un bloque sin día se marca y se pide asignarlo;
 * uno con día que el usuario no confirmó se muestra como "inferido" (ver CLAUDE.md).
 */
@Composable
fun HorarioScreen(estado: EstadoApp, catalogo: List<Asignatura>, vm: AppViewModel, hoy: LocalDate) {
    val enCurso = catalogo.filter { estado.historial[it.c]?.e == EstadoRegistro.curso }
    val horario = estado.semestre.horario
    val sinDia = horario.count { it.d.isEmpty() }
    val horas = horario.sumOf { maxOf(0, minutos(it.f) - minutos(it.i)) } / 60.0
    val fechas = estado.semestre.evals
        .flatMap { (codigo, evs) -> evs.filter { it.f.isNotEmpty() }.map { codigo to it } }
        .mapNotNull { (codigo, e) -> diasHasta(e.f, hoy)?.let { Triple(codigo, e, it) } }
        .sortedBy { it.third }

    fun cambiarBloque(i: Int, nuevo: BloqueHorario) = vm.editarSemestre { s -> s.copy(horario = s.horario.mapIndexed { j, b -> if (j == i) nuevo else b }) }

    LazyColumn(contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Caja {
                Text("Semana", fontWeight = FontWeight.SemiBold)
                Text(
                    if (sinDia > 0) "$sinDia de ${horario.size} bloques sin día: las horas y salones salen del PDF del SIA, los días casi nunca. Asígnalos abajo. Total: ${"%.0f".format(horas)} h presenciales por semana."
                    else "${"%.0f".format(horas)} h presenciales por semana.",
                    fontSize = 13.sp,
                    color = Paleta.tinta2,
                )
                if (enCurso.isEmpty()) Text("No tienes asignaturas en curso.", fontSize = 14.sp, color = Paleta.tinta2)
                DIAS.forEach { dia ->
                    val bloques = horario.filter { it.d == dia }.sortedBy { minutos(it.i) }
                    if (bloques.isNotEmpty()) {
                        Text(dia, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
                        bloques.forEach { b ->
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text("${b.i}–${b.f}", fontSize = 13.sp, color = Paleta.tinta2)
                                Column {
                                    Text(porCodigo(catalogo, b.c)?.n ?: b.c, fontSize = 14.sp)
                                    val detalle = listOfNotNull(b.a?.takeIf { it.isNotBlank() }, if (b.fuenteD == Fuente.inferido) "día inferido" else null)
                                    if (detalle.isNotEmpty()) {
                                        Text(detalle.joinToString(" · "), fontSize = 12.sp, color = if (b.fuenteD == Fuente.inferido) Paleta.solTxt else Paleta.tinta2)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        item {
            Caja {
                Text("Bloques del horario", fontWeight = FontWeight.SemiBold)
                horario.forEachIndexed { i, b -> FilaBloque(b, enCurso, { cambiarBloque(i, it) }) { vm.editarSemestre { s -> s.copy(horario = s.horario.filterIndexed { j, _ -> j != i }) } } }
                OutlinedButton(
                    onClick = { vm.editarSemestre { s -> s.copy(horario = s.horario + BloqueHorario(c = enCurso.firstOrNull()?.c ?: "", i = "14:00", f = "16:00")) } },
                    enabled = enCurso.isNotEmpty(),
                ) { Text("+ bloque") }
            }
        }

        item {
            Caja {
                Text("Próximas fechas", fontWeight = FontWeight.SemiBold)
                if (fechas.isEmpty()) {
                    Text("Ponle fecha a las evaluaciones en «Evaluaciones» y aparecen aquí.", fontSize = 13.sp, color = Paleta.tinta2)
                }
                fechas.forEach { (codigo, e, dias) ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
                        Column(Modifier.weight(1f)) {
                            Text("${e.n.ifEmpty { "Evaluación" }} · ${porCodigo(catalogo, codigo)?.n ?: codigo}", fontSize = 14.sp)
                            Text(
                                e.f + (e.w?.let { " · ${it.toInt()}%" } ?: "") + (e.g?.let { " · nota ${fmtNota(it)}" } ?: ""),
                                fontSize = 12.sp,
                                color = Paleta.tinta2,
                            )
                            if (dias < 0 && e.g == null) Text("sin nota registrada", fontSize = 12.sp, color = Paleta.oxido)
                        }
                        Text(
                            if (dias < 0) "hace ${-dias} d" else if (dias == 0) "hoy" else "faltan $dias d",
                            fontSize = 13.sp,
                            fontWeight = if (dias in 0..7) FontWeight.SemiBold else FontWeight.Normal,
                            color = if (dias in 0..7) Paleta.oxido else Paleta.tinta2,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun Caja(contenido: @Composable () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = Paleta.blanco), border = BorderStroke(1.dp, Paleta.linea)) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) { contenido() }
    }
}

@Composable
private fun FilaBloque(b: BloqueHorario, cursos: List<Asignatura>, cambiar: (BloqueHorario) -> Unit, eliminar: () -> Unit) {
    var menuCurso by remember { mutableStateOf(false) }
    var menuDia by remember { mutableStateOf(false) }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.padding(bottom = 8.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedButton(onClick = { menuCurso = true }, modifier = Modifier.weight(1f)) { Text(cursos.find { it.c == b.c }?.n ?: "Asignatura", maxLines = 1) }
            DropdownMenu(expanded = menuCurso, onDismissRequest = { menuCurso = false }) {
                cursos.forEach { x -> DropdownMenuItem(text = { Text(x.n) }, onClick = { menuCurso = false; cambiar(b.copy(c = x.c)) }) }
            }
            OutlinedButton(onClick = { menuDia = true }) { Text(b.d.ifEmpty { "Día" }) }
            DropdownMenu(expanded = menuDia, onDismissRequest = { menuDia = false }) {
                DropdownMenuItem(text = { Text("—") }, onClick = { menuDia = false; cambiar(b.copy(d = "")) })
                DIAS.forEach { d -> DropdownMenuItem(text = { Text(d) }, onClick = { menuDia = false; cambiar(b.copy(d = d, fuenteD = Fuente.confirmado)) }) }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            CampoHora("Inicio", b.i, Modifier.weight(1f)) { cambiar(b.copy(i = it)) }
            CampoHora("Fin", b.f, Modifier.weight(1f)) { cambiar(b.copy(f = it)) }
            var salon by remember(b.a) { mutableStateOf(b.a ?: "") }
            OutlinedTextField(
                value = salon,
                onValueChange = { salon = it; cambiar(b.copy(a = it)) },
                label = { Text("Salón") },
                singleLine = true,
                modifier = Modifier.weight(1.2f),
            )
            TextButton(onClick = eliminar) { Text("Quitar", color = Paleta.tinta2) }
        }
    }
}

/** Solo guarda una hora válida (HH:mm); mientras se escribe, el texto a medias se queda en el campo. */
@Composable
private fun CampoHora(etiqueta: String, valor: String, modifier: Modifier, guardar: (String) -> Unit) {
    var texto by remember(valor) { mutableStateOf(valor) }
    OutlinedTextField(
        value = texto,
        onValueChange = { texto = it; if (HORA.matches(it)) guardar(it) },
        label = { Text(etiqueta) },
        isError = !HORA.matches(texto),
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        modifier = modifier,
    )
}
