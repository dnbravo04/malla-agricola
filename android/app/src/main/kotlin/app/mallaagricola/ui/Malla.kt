package app.mallaagricola.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.text.KeyboardOptions
import app.mallaagricola.AppViewModel
import app.mallaagricola.domain.Asignatura
import app.mallaagricola.domain.COMP
import app.mallaagricola.domain.Componente
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.EstadoAsignatura
import app.mallaagricola.domain.EstadoRegistro
import app.mallaagricola.domain.Intento
import app.mallaagricola.domain.Registro
import app.mallaagricola.domain.alternativas
import app.mallaagricola.domain.creditosAprobadosDelPlan
import app.mallaagricola.domain.creditosDisciplinaresAprobados
import app.mallaagricola.domain.estaAprobada
import app.mallaagricola.domain.estadoAsignatura
import app.mallaagricola.domain.fuentePrerrequisitos
import app.mallaagricola.domain.intentos
import app.mallaagricola.domain.nivelacionNoExigible
import app.mallaagricola.domain.periodoMasReciente
import app.mallaagricola.domain.porCodigo
import app.mallaagricola.domain.prerrequisitos
import app.mallaagricola.domain.redondearNota
import app.mallaagricola.domain.siguientePeriodoDesdeHistorial

private enum class Filtro(val texto: String) {
    TODAS("Todas"),
    DISPONIBLES("Puedo inscribir ya"),
    CURSANDO("Cursando / reprobadas"),
    BLOQUEADAS("Bloqueadas"),
}

@Composable
fun MallaScreen(estado: EstadoApp, catalogo: List<Asignatura>, vm: AppViewModel) {
    var filtro by rememberSaveable { mutableStateOf(Filtro.TODAS) }
    var abierta by rememberSaveable { mutableStateOf<String?>(null) }
    val overrides = estado.catalogo.pre

    val estados = catalogo.associate { it.c to estadoAsignatura(it, estado.historial, catalogo, overrides) }
    val visibles = catalogo.filter { x ->
        when (filtro) {
            Filtro.TODAS -> true
            Filtro.DISPONIBLES -> estados[x.c] == EstadoAsignatura.disponible
            Filtro.CURSANDO -> estados[x.c] == EstadoAsignatura.curso || estados[x.c] == EstadoAsignatura.reprobada
            Filtro.BLOQUEADAS -> estados[x.c] == EstadoAsignatura.bloqueada
        }
    }
    val porSemestre = visibles.groupBy { it.s }.toSortedMap()

    Column {
        LazyRow(
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(Filtro.entries) { f ->
                FilterChip(selected = filtro == f, onClick = { filtro = f }, label = { Text(f.texto, fontSize = 12.sp) })
            }
        }
        LazyColumn(
            contentPadding = androidx.compose.foundation.layout.PaddingValues(12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            for ((semestre, lista) in porSemestre) {
                item(key = "s$semestre") {
                    Text(
                        if (semestre == 0) "Nivelación" else "Semestre $semestre",
                        fontWeight = FontWeight.SemiBold,
                        color = Paleta.tinta2,
                        modifier = Modifier.padding(top = 8.dp),
                    )
                }
                items(lista, key = { it.c }) { x -> TarjetaAsignatura(x, estados.getValue(x.c), estado.historial[x.c]) { abierta = x.c } }
            }
        }
    }

    abierta?.let { codigo ->
        porCodigo(catalogo, codigo)?.let { x ->
            DetalleAsignatura(x, estado, catalogo, vm) { abierta = null }
        }
    }
}

@Composable
private fun TarjetaAsignatura(x: Asignatura, e: EstadoAsignatura, registro: Registro?, onClick: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = Paleta.blanco),
        border = BorderStroke(1.dp, Paleta.linea),
    ) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(x.n, fontWeight = FontWeight.Medium, fontSize = 14.sp)
                Text("${x.cr} cr · ${COMP.getValue(x.k)}", color = Paleta.tinta2, fontSize = 12.sp)
            }
            Column(horizontalAlignment = Alignment.End) {
                EtiquetaEstado(e)
                val nota = registro?.takeIf { it.e == EstadoRegistro.aprobada || it.e == EstadoRegistro.reprobada }?.g
                if (nota != null) Text(fmtNota(nota), fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.padding(top = 2.dp))
            }
        }
    }
}

/** Cómo se quiere dejar la asignatura en el historial. */
private enum class Opcion(val texto: String) {
    CON_NOTA("Con nota"),
    VALIDACION("Validación"),
    EN_CURSO("En curso"),
    CANCELADA("Cancelada"),
    SIN_CURSAR("Sin cursar"),
}

private fun opcionActual(r: Registro?): Opcion = when {
    r == null -> Opcion.SIN_CURSAR
    r.e == EstadoRegistro.curso -> Opcion.EN_CURSO
    r.e == EstadoRegistro.cancelada -> Opcion.CANCELADA
    r.validacion == true && r.g == null -> Opcion.VALIDACION
    else -> Opcion.CON_NOTA
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DetalleAsignatura(x: Asignatura, estado: EstadoApp, catalogo: List<Asignatura>, vm: AppViewModel, cerrar: () -> Unit) {
    ModalBottomSheet(onDismissRequest = cerrar, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = Paleta.papel) {
        val overrides = estado.catalogo.pre
        val registro = estado.historial[x.c]
        val e = estadoAsignatura(x, estado.historial, catalogo, overrides)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).navigationBarsPadding(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(x.n, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                EtiquetaEstado(e)
                Text("${x.c} · ${x.cr} cr · ${COMP.getValue(x.k)} · ${if (x.s == 0) "nivelación" else "semestre ${x.s}"}", fontSize = 12.sp, color = Paleta.tinta2)
            }
            x.nota?.let { Text(it, fontSize = 12.sp, color = Paleta.tinta2) }

            Prerrequisitos(x, estado, catalogo)
            Formulario(x, registro, estado, vm, cerrar)

            val todos = intentos(registro)
            if (todos.isNotEmpty()) {
                Text("Intentos", fontWeight = FontWeight.SemiBold)
                for (i in todos.asReversed()) {
                    Text("${i.per.ifEmpty { "sin periodo" }} · ${i.e.name}${i.g?.let { " · ${fmtNota(it)}" } ?: ""}${if (i.validacion == true) " · validación" else ""}", fontSize = 13.sp)
                }
            }
            TextButton(onClick = cerrar, modifier = Modifier.align(Alignment.End)) { Text("Cerrar") }
        }
    }
}

@Composable
private fun Prerrequisitos(x: Asignatura, estado: EstadoApp, catalogo: List<Asignatura>) {
    val overrides = estado.catalogo.pre
    val requisitos = prerrequisitos(x, overrides)
    Text("Prerrequisitos", fontWeight = FontWeight.SemiBold)
    if (requisitos.isEmpty() && x.minCr == null && x.minCrDisciplinar == null) {
        Text("Sin prerrequisitos de asignatura.", fontSize = 12.sp, color = Paleta.tinta2)
        return
    }
    if (requisitos.isNotEmpty()) EtiquetaFuente(fuentePrerrequisitos(x, overrides))
    for (r in requisitos) {
        val opciones = alternativas(r)
        val cumple = opciones.any { c -> estado.historial[c]?.e == EstadoRegistro.aprobada || nivelacionNoExigible(c, catalogo, estado.historial) }
        val nombres = opciones.joinToString(" o ") { c -> porCodigo(catalogo, c)?.n ?: c }
        val noExigible = opciones.any { nivelacionNoExigible(it, catalogo, estado.historial) }
        val nota = when {
            noExigible && opciones.any { estado.historial[it] != null } -> "una sola oportunidad: no se exige"
            noExigible -> "no te la asignaron"
            cumple -> "aprobada"
            else -> "pendiente"
        }
        val (fondo, color) = if (cumple) Paleta.brote2 to Paleta.broteTxt else Paleta.piedra2 to Paleta.tinta2
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(nombres, fontSize = 13.sp, modifier = Modifier.weight(1f))
            Etiqueta(nota, fondo, color)
        }
    }
    x.minCr?.let { Text("Requiere $it créditos aprobados del plan (llevas ${creditosAprobadosDelPlan(catalogo, estado.historial)}).", fontSize = 12.sp, color = Paleta.tinta2) }
    x.minCrDisciplinar?.let {
        Text("Requiere $it créditos disciplinares aprobados (llevas ${creditosDisciplinaresAprobados(catalogo, estado.historial)}) — Acuerdo 030 de 2016.", fontSize = 12.sp, color = Paleta.tinta2)
    }
}

@Composable
private fun Formulario(x: Asignatura, registro: Registro?, estado: EstadoApp, vm: AppViewModel, cerrar: () -> Unit) {
    // La clave del registro reinicia el formulario si el historial cambia por fuera (p. ej. al restaurar un respaldo).
    var opcion by remember(registro) { mutableStateOf(opcionActual(registro)) }
    var nota by remember(registro) { mutableStateOf(registro?.g?.let { fmtNota(it) } ?: "") }
    var periodo by remember(registro) {
        mutableStateOf(registro?.per?.takeIf { it.isNotEmpty() } ?: periodoMasReciente(estado.historial).ifEmpty { siguientePeriodoDesdeHistorial(estado.historial) })
    }
    var sinDescuento by remember(registro) { mutableStateOf(registro?.sinDescuento == true) }
    val notaValida = parseNota(nota)

    Text("Registrar", fontWeight = FontWeight.SemiBold)
    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items(Opcion.entries) { o ->
            FilterChip(selected = opcion == o, onClick = { opcion = o }, label = { Text(o.texto, fontSize = 12.sp) })
        }
    }
    if (opcion != Opcion.SIN_CURSAR) {
        OutlinedTextField(
            value = periodo,
            onValueChange = { periodo = it.trim() },
            label = { Text("Periodo (p. ej. 2026-2S)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
    }
    if (opcion == Opcion.CON_NOTA || opcion == Opcion.VALIDACION) {
        OutlinedTextField(
            value = nota,
            onValueChange = { nota = it },
            label = { Text(if (opcion == Opcion.VALIDACION) "Nota de la validación (vacía si fue por suficiencia)" else "Definitiva (0.0 – 5.0)") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            isError = nota.isNotBlank() && notaValida == null,
            supportingText = {
                if (opcion == Opcion.CON_NOTA && notaValida != null) {
                    Text(if (estaAprobada(notaValida)) "Se registra como aprobada (${fmtNota(redondearNota(notaValida))})" else "Se registra como reprobada (${fmtNota(redondearNota(notaValida))})")
                }
            },
            modifier = Modifier.fillMaxWidth(),
        )
    }
    if (opcion == Opcion.CANCELADA) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = sinDescuento, onCheckedChange = { sinDescuento = it })
            Text("Sin descuento de cupo (antes de terminar la 2.ª semana o autorizada, art. 16)", fontSize = 12.sp)
        }
    }

    val puedeGuardar = when (opcion) {
        Opcion.CON_NOTA -> notaValida != null && periodo.isNotEmpty()
        Opcion.VALIDACION -> (nota.isBlank() || notaValida != null) && periodo.isNotEmpty()
        Opcion.EN_CURSO, Opcion.CANCELADA -> periodo.isNotEmpty()
        Opcion.SIN_CURSAR -> true
    }
    Button(
        enabled = puedeGuardar,
        onClick = {
            val intento: Intento? = when (opcion) {
                Opcion.CON_NOTA -> {
                    val n = redondearNota(notaValida!!)
                    Intento(if (estaAprobada(n)) EstadoRegistro.aprobada else EstadoRegistro.reprobada, n, periodo)
                }
                Opcion.VALIDACION -> Intento(EstadoRegistro.aprobada, notaValida?.let { redondearNota(it) }, periodo, validacion = true)
                Opcion.EN_CURSO -> Intento(EstadoRegistro.curso, null, periodo)
                Opcion.CANCELADA -> Intento(EstadoRegistro.cancelada, null, periodo, sinDescuento = if (sinDescuento) true else null)
                Opcion.SIN_CURSAR -> null
            }
            vm.registrar(x.c, intento)
            cerrar()
        },
    ) { Text("Guardar") }
}
