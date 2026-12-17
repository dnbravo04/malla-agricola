package app.mallaagricola.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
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
import app.mallaagricola.domain.CREDITOS_MINIMOS_PERIODO
import app.mallaagricola.domain.Componente
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.EstadoRegistro
import app.mallaagricola.domain.SemestrePlan
import app.mallaagricola.domain.SimulacionPerdida
import app.mallaagricola.domain.autoPlan
import app.mallaagricola.domain.candidatasParaPeriodo
import app.mallaagricola.domain.creditosPorTipologia
import app.mallaagricola.domain.descendientes
import app.mallaagricola.domain.escenarioReprobarEnCurso
import app.mallaagricola.domain.papaFinal
import app.mallaagricola.domain.porCodigo
import app.mallaagricola.domain.profundidad
import app.mallaagricola.domain.siguienteNombrePeriodo
import app.mallaagricola.domain.validarPlan

private fun creditosDe(codigo: String, catalogo: List<Asignatura>): Int =
    if (codigo == "LE") 3 else (porCodigo(catalogo, codigo)?.cr ?: 0)

@Composable
fun PlaneadorScreen(estado: EstadoApp, catalogo: List<Asignatura>, vm: AppViewModel) {
    val periodos = estado.plan.plan
    val cfg = estado.config
    val overrides = estado.catalogo.pre
    val historial = estado.historial
    val validacion = validarPlan(periodos, catalogo, historial, overrides, cfg.maxCr)
    var vaciando by remember { mutableStateOf(false) }

    val cr = creditosPorTipologia(catalogo, historial, periodos)
    val delPlan = cr.filterKeys { it != Componente.NIV }.values
    val planeados = delPlan.sumOf { it.planeados }
    val restan = 180 - delPlan.sumOf { it.aprobados + it.enCurso } - planeados
    val invalidas = validacion.sumOf { it.invalidos.size }
    val sobreTope = validacion.count { it.excedeTope }
    val bajoMinimo = validacion.count { it.bajoMinimo }
    val papaAlFinal = papaFinal(catalogo, historial, periodos, cfg.notaSup, estado.semestre.evals)

    if (vaciando) {
        AlertDialog(
            onDismissRequest = { vaciando = false },
            title = { Text("Vaciar el plan") },
            text = { Text("Se borran todos los semestres planeados. Lo aprobado y lo que cursas no cambia.") },
            confirmButton = { Button(onClick = { vm.editarPlan { it.copy(plan = emptyList()) }; vaciando = false }) { Text("Vaciar") } },
            dismissButton = { TextButton(onClick = { vaciando = false }) { Text("Cancelar") } },
        )
    }

    LazyColumn(contentPadding = androidx.compose.foundation.layout.PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Tarjeta {
                var tope by remember(cfg.maxCr) { mutableStateOf(cfg.maxCr.toString()) }
                OutlinedTextField(
                    value = tope,
                    onValueChange = { v ->
                        tope = v.filter(Char::isDigit)
                        tope.toIntOrNull()?.takeIf { it in 1..40 }?.let { n -> vm.configurar { it.copy(maxCr = n) } }
                    },
                    label = { Text("Tu tope de créditos por semestre") },
                    supportingText = { Text("El reglamento no fija un máximo; este tope es tuyo.") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.fillMaxWidth(),
                )
                Text("Nota promedio que asumes en lo planeado: ${fmtNota(cfg.notaSup)}", fontSize = 13.sp)
                Slider(
                    value = cfg.notaSup.toFloat(),
                    onValueChange = { v -> vm.configurar { it.copy(notaSup = Math.round(v * 10) / 10.0) } },
                    valueRange = 3f..5f,
                    steps = 19,
                )
                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = {
                        vm.editarPlan { p -> p.copy(plan = p.plan + SemestrePlan(siguienteNombrePeriodo(p.plan, historial))) }
                    }) { Text("+ semestre") }
                    OutlinedButton(onClick = {
                        vm.editarPlan { p -> p.copy(plan = autoPlan(catalogo, historial, overrides, cfg.maxCr)) }
                    }) { Text("Autollenar") }
                    OutlinedButton(onClick = { vaciando = true }, enabled = periodos.isNotEmpty()) { Text("Vaciar plan", color = Paleta.oxido) }
                }
            }
        }
        item {
            Tarjeta {
                Dato("$planeados", "créditos planeados en ${periodos.size} semestres")
                Dato("$restan", "créditos aún sin ubicar" + if (restan > 0) " (≈ ${Math.ceil(restan.toDouble() / cfg.maxCr).toInt()} semestres más al tope)" else "")
                Dato(if (restan <= 0 && periodos.isNotEmpty()) periodos.last().n else "—", "semestre de grado según este plan")
                Dato(fmtPapa(papaAlFinal), "PAPA final si promedias ${fmtNota(cfg.notaSup)} en lo planeado")
                if (invalidas > 0) Dato("$invalidas", "materias con prerrequisito pendiente", rojo = true)
                if (sobreTope > 0) Dato("$sobreTope", "semestres por encima de tu tope", rojo = true)
                if (bajoMinimo > 0) Dato("$bajoMinimo", "semestres con menos de $CREDITOS_MINIMOS_PERIODO créditos (art. 10)", rojo = true)
                Text(
                    "Se asume que apruebas todo lo planeado antes; si algo queda en rojo es porque le falta un prerrequisito en ese orden. " +
                        "«Autollenar» arma un plan tentativo respetando prerrequisitos y tu tope.",
                    fontSize = 12.sp,
                    color = Paleta.tinta2,
                )
            }
        }
        if (periodos.isEmpty()) {
            item { Text("Tu plan está vacío. Agrega un semestre o usa «Autollenar» para armar uno tentativo.", color = Paleta.tinta2, fontSize = 14.sp) }
        }
        itemsIndexed(periodos) { i, periodo ->
            TarjetaPeriodo(i, periodo, periodos, catalogo, estado, validacion[i].let { it.invalidos }, validacion[i].excedeTope, validacion[i].bajoMinimo, vm)
        }
        item { EscenarioPerdida(estado, catalogo, vm) }
        item { EscenarioSemestreCard(estado, catalogo) }
    }
}

@Composable
private fun Tarjeta(contenido: @Composable () -> Unit) {
    Card(
        colors = CardDefaults.cardColors(containerColor = Paleta.blanco),
        border = BorderStroke(1.dp, Paleta.linea),
    ) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) { contenido() }
    }
}

@Composable
private fun Dato(valor: String, texto: String, rojo: Boolean = false) {
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(valor, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = if (rojo) Paleta.oxido else Paleta.tinta)
        Text(texto, fontSize = 14.sp, modifier = Modifier.weight(1f, fill = false))
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TarjetaPeriodo(
    indice: Int,
    periodo: SemestrePlan,
    periodos: List<SemestrePlan>,
    catalogo: List<Asignatura>,
    estado: EstadoApp,
    invalidos: List<String>,
    excedeTope: Boolean,
    bajoMinimo: Boolean,
    vm: AppViewModel,
) {
    val maxCr = estado.config.maxCr
    val creditos = periodo.c.sumOf { creditosDe(it, catalogo) }
    val candidatas = candidatasParaPeriodo(catalogo, estado.historial, periodos, indice, estado.catalogo.pre)
    var abierta by remember { mutableStateOf(candidatas.isNotEmpty() && creditos < maxCr) }
    var eliminando by remember { mutableStateOf(false) }

    fun cambiar(nuevo: SemestrePlan) = vm.editarPlan { p -> p.copy(plan = p.plan.mapIndexed { j, s -> if (j == indice) nuevo else s }) }

    if (eliminando) {
        AlertDialog(
            onDismissRequest = { eliminando = false },
            title = { Text("Quitar ${periodo.n}") },
            text = { Text("Se quita este semestre del plan, con sus ${periodo.c.size} asignaturas.") },
            confirmButton = {
                Button(onClick = { vm.editarPlan { p -> p.copy(plan = p.plan.filterIndexed { j, _ -> j != indice }) }; eliminando = false }) { Text("Quitar") }
            },
            dismissButton = { TextButton(onClick = { eliminando = false }) { Text("Cancelar") } },
        )
    }

    Tarjeta {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            var nombre by remember(periodo.n) { mutableStateOf(periodo.n) }
            OutlinedTextField(
                value = nombre,
                onValueChange = { nombre = it; if (it.isNotBlank()) cambiar(periodo.copy(n = it.trim())) },
                singleLine = true,
                label = { Text("Periodo") },
                modifier = Modifier.weight(1f),
            )
            Text(
                "$creditos/$maxCr cr" + if (bajoMinimo) " · < $CREDITOS_MINIMOS_PERIODO" else "",
                fontSize = 13.sp,
                fontWeight = if (excedeTope || bajoMinimo) FontWeight.SemiBold else FontWeight.Normal,
                color = if (excedeTope || bajoMinimo) Paleta.oxido else Paleta.tinta2,
            )
            TextButton(onClick = { eliminando = true }) { Text("Quitar", color = Paleta.tinta2) }
        }

        periodo.c.forEachIndexed { pos, codigo ->
            val x = if (codigo == "LE") null else porCodigo(catalogo, codigo)
            val invalido = codigo in invalidos
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text(if (codigo == "LE") "Libre elección" else (x?.n ?: codigo), fontSize = 14.sp, color = if (invalido) Paleta.oxido else Paleta.tinta)
                    Text(
                        "${creditosDe(codigo, catalogo)} cr" + if (invalido) " · falta prerrequisito" else "",
                        fontSize = 12.sp,
                        color = if (invalido) Paleta.oxido else Paleta.tinta2,
                    )
                }
                if (periodos.size > 1) {
                    var menu by remember { mutableStateOf(false) }
                    TextButton(onClick = { menu = true }) { Text("Mover") }
                    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                        periodos.forEachIndexed { j, otro ->
                            if (j != indice) {
                                DropdownMenuItem(text = { Text("a ${otro.n}") }, onClick = {
                                    menu = false
                                    vm.editarPlan { p ->
                                        p.copy(plan = p.plan.mapIndexed { k, s ->
                                            when (k) {
                                                indice -> s.copy(c = s.c.filterIndexed { q, _ -> q != pos })
                                                j -> s.copy(c = s.c + codigo)
                                                else -> s
                                            }
                                        })
                                    }
                                })
                            }
                        }
                    }
                }
                TextButton(onClick = { cambiar(periodo.copy(c = periodo.c.filterIndexed { q, _ -> q != pos })) }) { Text("Quitar", color = Paleta.tinta2) }
            }
        }

        TextButton(onClick = { abierta = !abierta }) { Text("${if (abierta) "▾" else "▸"} Candidatas (${candidatas.size})") }
        if (abierta) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                candidatas.forEach { x ->
                    OutlinedButton(onClick = { cambiar(periodo.copy(c = periodo.c + x.c)) }) { Text("${x.n} (${x.cr})", fontSize = 12.sp) }
                }
                OutlinedButton(onClick = { cambiar(periodo.copy(c = periodo.c + "LE")) }) { Text("+ Libre elección (3)", fontSize = 12.sp) }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun EscenarioPerdida(estado: EstadoApp, catalogo: List<Asignatura>, vm: AppViewModel) {
    val periodos = estado.plan.plan
    val candidatos = catalogo.filter { x -> estado.historial[x.c]?.e == EstadoRegistro.curso || periodos.any { x.c in it.c } }
    val sim = estado.plan.sim
    val x = candidatos.find { it.c == sim.c } ?: candidatos.firstOrNull()

    Tarjeta {
        Text("¿Y si pierdo…?", fontWeight = FontWeight.SemiBold)
        if (x == null) {
            Text("No hay materias en curso ni planeadas.", fontSize = 14.sp, color = Paleta.tinta2)
            return@Tarjeta
        }
        val overrides = estado.catalogo.pre
        val desc = descendientes(x.c, catalogo, overrides)
        val prof = profundidad(x.c, catalogo, overrides)
        val afectados = desc.count { c -> periodos.any { c in it.c } }
        val notaSup = estado.config.notaSup
        val base = papaFinal(catalogo, estado.historial, periodos, notaSup, estado.semestre.evals)
        val simulado = papaFinal(catalogo, estado.historial, periodos, notaSup, estado.semestre.evals, mapOf(x.c to sim.g), listOf(x.c))
        var menu by remember { mutableStateOf(false) }

        OutlinedButton(onClick = { menu = true }, modifier = Modifier.fillMaxWidth()) { Text(x.n) }
        DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
            candidatos.forEach { y ->
                DropdownMenuItem(text = { Text(y.n) }, onClick = { menu = false; vm.editarPlan { it.copy(sim = SimulacionPerdida(y.c, sim.g)) } })
            }
        }
        Text("Nota con la que la pierdes: ${fmtNota(sim.g)}", fontSize = 13.sp)
        Slider(
            value = sim.g.toFloat(),
            onValueChange = { v -> vm.editarPlan { it.copy(sim = SimulacionPerdida(x.c, Math.round(v * 10) / 10.0)) } },
            valueRange = 0f..2.9f,
            steps = 28,
        )
        Dato("${desc.size}", "materias dependen de ella ($afectados ya en tu plan)")
        Dato("$prof", "niveles de cadena que se corren un semestre")
        Dato(fmtPapa(simulado), "PAPA al graduarte si la repites (vs. ${fmtPapa(base)} sin perderla)")
        Dato("${x.cr}", "créditos de cupo que se te queman")
        if (desc.isEmpty()) {
            Text("No frena nada más: el costo es solo PAPA y cupo.", fontSize = 13.sp, color = Paleta.tinta2)
        } else {
            val nombres = desc.take(8).joinToString(", ") { porCodigo(catalogo, it)?.n ?: it } + if (desc.size > 8) "…" else ""
            Text("Perderla te corre un semestre: $nombres.", fontSize = 13.sp, color = Paleta.tinta2)
        }
    }
}

@Composable
private fun EscenarioSemestreCard(estado: EstadoApp, catalogo: List<Asignatura>) {
    var nota by remember { mutableStateOf(2.5f) }
    val enCurso = catalogo.filter { estado.historial[it.c]?.e == EstadoRegistro.curso }
    Tarjeta {
        Text("¿Y si repruebo lo de ahora?", fontWeight = FontWeight.SemiBold)
        if (enCurso.isEmpty()) {
            Text("No tienes asignaturas en curso.", fontSize = 14.sp, color = Paleta.tinta2)
            return@Tarjeta
        }
        val e = escenarioReprobarEnCurso(
            catalogo, estado.historial, estado.plan.plan, estado.config.notaSup, estado.semestre.evals,
            Math.round(nota * 10) / 10.0, estado.config.ajusteCupo ?: 0,
        )
        Text("Todo lo que cursas (${e.creditos} créditos) cerrado con ${fmtNota(Math.round(nota * 10) / 10.0)}:", fontSize = 13.sp)
        Slider(value = nota, onValueChange = { nota = it }, valueRange = 0f..2.9f, steps = 28)
        Dato("${fmtPapa(e.papaReal)} → ${fmtPapa(e.papaRealSiReprueba)}", "PAPA real")
        Dato("${fmtPapa(e.papaFinal)} → ${fmtPapa(e.papaFinalSiReprueba)}", "PAPA al final del plan (repitiendo lo perdido)")
        Dato("${e.margen} → ${e.margenSiReprueba}", "margen de cupo", rojo = e.margenSiReprueba < 0)
    }
}
