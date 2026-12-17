package app.mallaagricola.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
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
import app.mallaagricola.domain.Asistencia
import app.mallaagricola.domain.CierreAsignatura
import app.mallaagricola.domain.ClaseNecesidad
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.EstadoRegistro
import app.mallaagricola.domain.Evaluacion
import app.mallaagricola.domain.Fuente
import app.mallaagricola.domain.claseNecesidad
import app.mallaagricola.domain.notaPropuesta
import app.mallaagricola.domain.pesosValidos
import app.mallaagricola.domain.proximaEvaluacion
import app.mallaagricola.domain.proyeccion
import app.mallaagricola.domain.redondearNota
import java.time.LocalDate

@Composable
fun SemestreScreen(estado: EstadoApp, catalogo: List<Asignatura>, vm: AppViewModel, hoy: LocalDate) {
    val enCurso = catalogo.filter { estado.historial[it.c]?.e == EstadoRegistro.curso }
    var cerrando by remember { mutableStateOf(false) }
    val proxima = proximaEvaluacion(catalogo, estado.historial, estado.semestre.evals, hoy)

    if (enCurso.isEmpty()) {
        Text(
            "No tienes asignaturas en curso. En Malla, abre una asignatura y registrala como «En curso» para llevar sus evaluaciones aquí.",
            modifier = Modifier.padding(16.dp),
            color = Paleta.tinta2,
            fontSize = 14.sp,
        )
        return
    }

    LazyColumn(contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (proxima != null) {
            item {
                Text(
                    "Próxima evaluación: ${proxima.texto} — " + if (proxima.dias == 0) "hoy" else "en ${proxima.dias} días",
                    fontSize = 13.sp,
                    color = Paleta.riego,
                    fontWeight = FontWeight.Medium,
                )
            }
        }
        items(enCurso, key = { it.c }) { x ->
            TarjetaEnCurso(x, estado.semestre.evals[x.c] ?: emptyList(), estado.semestre.asist[x.c], estado.config.metaPapa, { vm.guardarEvaluaciones(x.c, it) }) { vm.guardarAsistencia(x.c, it) }
        }
        item { Button(onClick = { cerrando = true }, modifier = Modifier.fillMaxWidth()) { Text("Cerrar semestre") } }
    }

    if (cerrando) CerrarSemestre(enCurso, estado, vm) { cerrando = false }
}

@Composable
private fun TarjetaEnCurso(x: Asignatura, evals: List<Evaluacion>, asistencia: Asistencia?, metaPapa: Double, guardar: (List<Evaluacion>) -> Unit, guardarAsistencia: (Asistencia?) -> Unit) {
    var editando by remember { mutableStateOf<Int?>(null) }
    var leyendo by remember { mutableStateOf(false) }
    val p = proyeccion(evals, metaPapa)
    val r = p.resumen

    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = Paleta.blanco), border = BorderStroke(1.dp, Paleta.linea)) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(x.n, fontWeight = FontWeight.SemiBold)
            Text("${x.cr} cr", fontSize = 12.sp, color = Paleta.tinta2)

            if (evals.isEmpty()) Text("Sin evaluaciones todavía.", fontSize = 13.sp, color = Paleta.tinta2)
            evals.forEachIndexed { i, e ->
                Row(Modifier.fillMaxWidth().clickable { editando = i }, verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(e.n.ifEmpty { "Evaluación ${i + 1}" }, fontSize = 14.sp)
                        val fecha = if (e.f.isEmpty()) "sin fecha" else e.f + if (e.fuenteF == Fuente.inferido) " (estimada)" else ""
                        Text("${e.w?.let { "${it.toInt()}%" } ?: "—"} · $fecha", fontSize = 12.sp, color = Paleta.tinta2)
                    }
                    Text(fmtNota(e.g), fontWeight = FontWeight.Bold)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = { editando = evals.size }) { Text("Agregar evaluación") }
                OutlinedButton(onClick = { leyendo = true }) { Text("Leer programa") }
            }

            if (evals.isNotEmpty()) {
                if (!pesosValidos(evals)) {
                    Text("Los pesos suman ${r.pesoTotal.toInt()}%, deberían sumar 100 (no se bloquea, solo se advierte).", fontSize = 12.sp, color = Paleta.solTxt)
                }
                r.promedioEvaluado?.let { Text("Promedio de lo evaluado: ${fmtPapa(it)}", fontSize = 13.sp) }
                Necesidad("3.0", p.notaRequerida3, r.pesoRestante)
                Necesidad("tu meta de PAPA (${fmtNota(metaPapa)})", p.notaRequeridaMeta, r.pesoRestante)
            }
            BloqueAsistencia(asistencia, guardarAsistencia)
        }
    }

    if (leyendo) DialogoLectorPrograma(alConfirmar = { nuevas -> guardar(evals + nuevas); leyendo = false }, alCancelar = { leyendo = false })

    editando?.let { i ->
        DialogoEvaluacion(
            inicial = evals.getOrNull(i),
            onGuardar = { nueva -> guardar(if (i < evals.size) evals.toMutableList().also { it[i] = nueva } else evals + nueva); editando = null },
            onBorrar = if (i < evals.size) ({ guardar(evals.filterIndexed { j, _ -> j != i }); editando = null }) else null,
            onCancelar = { editando = null },
        )
    }
}

/** Regla 6: la nota necesaria apunta a la definitiva redondeada (art. 30). */
@Composable
private fun Necesidad(objetivo: String, requerida: Double?, pesoRestante: Double) {
    if (requerida == null) return
    val texto = when (claseNecesidad(requerida)) {
        ClaseNecesidad.asegurado -> "Ya tienes asegurado $objetivo."
        ClaseNecesidad.no_alcanza -> "Ya no alcanzas $objetivo (necesitarías ${fmtPapa(requerida)} en el ${pesoRestante.toInt()}% restante)."
        ClaseNecesidad.pendiente -> "Para $objetivo necesitas ${fmtPapa(redondearCentesima(requerida))} en el ${pesoRestante.toInt()}% restante."
    }
    val color = when (claseNecesidad(requerida)) {
        ClaseNecesidad.asegurado -> Paleta.broteTxt
        ClaseNecesidad.no_alcanza -> Paleta.oxido
        ClaseNecesidad.pendiente -> Paleta.tinta
    }
    Text(texto, fontSize = 13.sp, color = color)
}

private fun redondearCentesima(n: Double): Double = Math.ceil(n * 100 - 1e-9) / 100

@Composable
private fun DialogoEvaluacion(inicial: Evaluacion?, onGuardar: (Evaluacion) -> Unit, onBorrar: (() -> Unit)?, onCancelar: () -> Unit) {
    var nombre by remember { mutableStateOf(inicial?.n ?: "") }
    var peso by remember { mutableStateOf(inicial?.w?.let { if (it % 1.0 == 0.0) it.toInt().toString() else it.toString() } ?: "") }
    var nota by remember { mutableStateOf(inicial?.g?.let { fmtNota(it) } ?: "") }
    var fecha by remember { mutableStateOf(inicial?.f ?: "") }
    val pesoValido = peso.isBlank() || peso.replace(',', '.').toDoubleOrNull()?.let { it in 0.0..100.0 } == true
    val notaValida = nota.isBlank() || parseNota(nota) != null
    val fechaValida = fecha.isBlank() || runCatching { LocalDate.parse(fecha) }.isSuccess

    AlertDialog(
        onDismissRequest = onCancelar,
        title = { Text(if (inicial == null) "Nueva evaluación" else "Evaluación") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(nombre, { nombre = it }, label = { Text("Nombre") }, singleLine = true)
                OutlinedTextField(
                    peso, { peso = it }, label = { Text("Peso (%)") }, singleLine = true, isError = !pesoValido,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                )
                OutlinedTextField(
                    nota, { nota = it }, label = { Text("Nota (vacía si aún no se califica)") }, singleLine = true, isError = !notaValida,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                )
                OutlinedTextField(fecha, { fecha = it.trim() }, label = { Text("Fecha (AAAA-MM-DD)") }, singleLine = true, isError = !fechaValida)
            }
        },
        confirmButton = {
            Button(
                enabled = pesoValido && notaValida && fechaValida,
                onClick = {
                    onGuardar(
                        Evaluacion(
                            n = nombre.trim(),
                            w = peso.replace(',', '.').toDoubleOrNull(),
                            g = parseNota(nota),
                            f = fecha,
                            // Una fecha escrita por el usuario es dato suyo; una estimada por semana del calendario es 'inferido'.
                            fuenteF = if (fecha.isNotEmpty() && fecha != inicial?.f) Fuente.confirmado else inicial?.fuenteF ?: Fuente.inferido,
                        ),
                    )
                },
            ) { Text("Guardar") }
        },
        dismissButton = {
            Row {
                if (onBorrar != null) TextButton(onClick = onBorrar) { Text("Borrar", color = Paleta.oxido) }
                TextButton(onClick = onCancelar) { Text("Cancelar") }
            }
        },
    )
}

@Composable
private fun CerrarSemestre(enCurso: List<Asignatura>, estado: EstadoApp, vm: AppViewModel, cerrar: () -> Unit) {
    val periodo = enCurso.firstNotNullOfOrNull { estado.historial[it.c]?.per?.takeIf { p -> p.isNotEmpty() } } ?: ""
    // Se propone la definitiva (0.0 si se pasó de faltas, o lo acumulado si los pesos suman 100); si no, la escribe el usuario.
    val notas = remember {
        mutableStateOf(enCurso.associate { x -> x.c to (notaPropuesta(estado.semestre.evals[x.c] ?: emptyList(), estado.semestre.asist[x.c])?.let { fmtNota(it) } ?: "") })
    }
    val validas = enCurso.all { parseNota(notas.value.getValue(it.c)) != null }

    AlertDialog(
        onDismissRequest = cerrar,
        title = { Text("Cerrar semestre $periodo") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Escribe la definitiva de cada asignatura (se guarda redondeada a una décima, art. 30). Las evaluaciones pasan al archivo del periodo.", fontSize = 12.sp, color = Paleta.tinta2)
                for (x in enCurso) {
                    OutlinedTextField(
                        value = notas.value.getValue(x.c),
                        onValueChange = { notas.value = notas.value + (x.c to it) },
                        label = { Text(x.n) },
                        singleLine = true,
                        isError = parseNota(notas.value.getValue(x.c)) == null,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    )
                }
            }
        },
        confirmButton = {
            Button(
                enabled = validas && periodo.isNotEmpty(),
                onClick = {
                    vm.cerrar(periodo, enCurso.map { CierreAsignatura(it.c, parseNota(notas.value.getValue(it.c))!!) })
                    cerrar()
                },
            ) { Text("Cerrar semestre") }
        },
        dismissButton = { TextButton(onClick = cerrar) { Text("Cancelar") } },
    )
}
