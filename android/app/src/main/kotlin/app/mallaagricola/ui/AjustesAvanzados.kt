package app.mallaagricola.ui

import android.Manifest
import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.widget.Toast
import app.mallaagricola.AppViewModel
import app.mallaagricola.domain.Asignatura
import app.mallaagricola.domain.COMP
import app.mallaagricola.domain.Componente
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.Respaldo
import app.mallaagricola.domain.aJson
import app.mallaagricola.domain.catalogoCompleto
import app.mallaagricola.domain.fuentePrerrequisitos
import app.mallaagricola.domain.historialACsv
import app.mallaagricola.domain.historialAMarkdown
import app.mallaagricola.domain.porCodigo
import app.mallaagricola.domain.prerrequisitos
import app.mallaagricola.necesitaPermisoNotificaciones
import app.mallaagricola.notificacionesPermitidas
import app.mallaagricola.registrarTokenNotificaciones
import kotlinx.coroutines.launch

private fun aviso(ctx: android.content.Context, texto: String) = Toast.makeText(ctx, texto, Toast.LENGTH_SHORT).show()

private fun compartir(ctx: android.content.Context, texto: String, tipo: String, titulo: String) {
    val envio = Intent(Intent.ACTION_SEND).setType(tipo).putExtra(Intent.EXTRA_TEXT, texto).putExtra(Intent.EXTRA_SUBJECT, titulo)
    ctx.startActivity(Intent.createChooser(envio, titulo))
}

/** Lo de Ajustes que no es de uso diario: catálogo propio, prerrequisitos, exportar, respaldos y avisos. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AjustesAvanzados(estado: EstadoApp, vm: AppViewModel, haySesion: Boolean) {
    val ctx = LocalContext.current
    val catalogo = catalogoCompleto(estado.catalogo.custom)
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (haySesion) Notificaciones()
        AsignaturasPropias(estado, catalogo, vm)
        EditarPrerrequisitos(estado, catalogo, vm)

        Text("Exportar historial", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = { compartir(ctx, historialACsv(catalogo, estado.historial), "text/csv", "Historial (CSV)") }) { Text("Compartir CSV") }
            OutlinedButton(onClick = { compartir(ctx, historialAMarkdown(catalogo, estado.historial), "text/plain", "Historial (Markdown)") }) { Text("Compartir Markdown (Notion)") }
        }

        Respaldo(estado, vm)
    }
}

@Composable
private fun Notificaciones() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var activas by remember { mutableStateOf(notificacionesPermitidas(ctx)) }

    fun registrar() = scope.launch {
        runCatching { registrarTokenNotificaciones(ctx) }
            .onSuccess { activas = notificacionesPermitidas(ctx); aviso(ctx, "Notificaciones activadas") }
            .onFailure { aviso(ctx, "No se pudo activar: ${it.message ?: "error de red"}") }
    }

    val pedirPermiso = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { concedido ->
        if (concedido) registrar() else { activas = false; aviso(ctx, "Sin el permiso no llegan los avisos") }
    }

    Text("Notificaciones", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
    Text("Avisa 7 y 1 día antes de una evaluación con fecha. Llegan por tu cuenta, igual que en la web.", fontSize = 12.sp, color = Paleta.tinta2)
    if (activas) {
        Text("Notificaciones activadas en este teléfono.", fontSize = 13.sp)
    } else {
        Button(onClick = { if (necesitaPermisoNotificaciones()) pedirPermiso.launch(Manifest.permission.POST_NOTIFICATIONS) else registrar() }) { Text("Activar notificaciones") }
    }
}

@Composable
private fun AsignaturasPropias(estado: EstadoApp, catalogo: List<Asignatura>, vm: AppViewModel) {
    val ctx = LocalContext.current
    var nombre by remember { mutableStateOf("") }
    var codigo by remember { mutableStateOf("") }
    var creditos by remember { mutableStateOf("3") }
    var semestre by remember { mutableStateOf("3") }
    var componente by remember { mutableStateOf(Componente.LE) }
    var menu by remember { mutableStateOf(false) }

    Text("Agregar asignatura (libre elección, optativa, profundización)", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
    OutlinedTextField(nombre, { nombre = it }, label = { Text("Nombre") }, singleLine = true, modifier = Modifier.fillMaxWidth())
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedTextField(codigo, { codigo = it.trim() }, label = { Text("Código") }, placeholder = { Text("2015970") }, singleLine = true, modifier = Modifier.weight(1.3f))
        OutlinedTextField(creditos, { creditos = it.filter(Char::isDigit) }, label = { Text("Créditos") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
        OutlinedTextField(semestre, { semestre = it.filter(Char::isDigit) }, label = { Text("Semestre") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
    }
    OutlinedButton(onClick = { menu = true }, modifier = Modifier.fillMaxWidth()) { Text("Componente: ${COMP.getValue(componente)}") }
    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
        listOf(Componente.LE, Componente.FOpt, Componente.DOpt, Componente.NIV).forEach { k ->
            DropdownMenuItem(text = { Text(COMP.getValue(k)) }, onClick = { componente = k; menu = false })
        }
    }
    Button(onClick = {
        val c = codigo.ifEmpty { "X${System.currentTimeMillis()}" }
        when {
            nombre.isBlank() -> aviso(ctx, "Ponle nombre")
            porCodigo(catalogo, c) != null -> aviso(ctx, "Ese código ya existe")
            else -> {
                vm.agregarAsignatura(Asignatura(c = c, n = nombre.trim(), cr = creditos.toIntOrNull() ?: 3, k = componente, s = semestre.toIntOrNull() ?: 3, custom = true))
                nombre = ""; codigo = ""
                aviso(ctx, "Agregada a la malla")
            }
        }
    }) { Text("Agregar") }
    estado.catalogo.custom.forEach { x ->
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("${x.n} · ${x.c} · ${COMP.getValue(x.k)} · ${x.cr} cr", fontSize = 13.sp, modifier = Modifier.weight(1f))
            TextButton(onClick = { vm.quitarAsignaturaPropia(x.c) }) { Text("Eliminar", color = Paleta.oxido) }
        }
    }
}

@Composable
private fun EditarPrerrequisitos(estado: EstadoApp, catalogo: List<Asignatura>, vm: AppViewModel) {
    val ctx = LocalContext.current
    val opciones = catalogo.filter { it.s > 0 }
    var codigo by remember { mutableStateOf(opciones.firstOrNull()?.c ?: "") }
    val x = porCodigo(catalogo, codigo)
    var texto by remember(codigo, estado.catalogo.pre) { mutableStateOf(x?.let { prerrequisitos(it, estado.catalogo.pre).joinToString(", ") } ?: "") }
    var menu by remember { mutableStateOf(false) }

    Text("Editar prerrequisitos", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
    OutlinedButton(onClick = { menu = true }, modifier = Modifier.fillMaxWidth()) { Text(x?.let { "${it.n} (${it.c})" } ?: "Asignatura") }
    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
        opciones.forEach { o -> DropdownMenuItem(text = { Text("${o.n} (${o.c})") }, onClick = { codigo = o.c; menu = false }) }
    }
    if (x != null) EtiquetaFuente(fuentePrerrequisitos(x, estado.catalogo.pre))
    OutlinedTextField(
        texto, { texto = it }, singleLine = true, modifier = Modifier.fillMaxWidth(),
        label = { Text("Códigos separados por coma; A|B = A o B; vacío = ninguno", fontSize = 11.sp) },
    )
    Button(onClick = {
        vm.guardarPrerrequisitos(codigo, texto.split(",").map { it.trim() }.filter { it.isNotEmpty() })
        aviso(ctx, "Prerrequisitos guardados")
    }, enabled = x != null) { Text("Guardar") }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Respaldo(estado: EstadoApp, vm: AppViewModel) {
    val ctx = LocalContext.current
    val portapapeles = LocalClipboardManager.current
    val scope = rememberCoroutineScope()
    var respaldos by remember { mutableStateOf<List<Respaldo>?>(null) }
    var pegado by remember { mutableStateOf("") }
    var confirmar by remember { mutableStateOf<(() -> Unit)?>(null) }
    var textoConfirmar by remember { mutableStateOf("") }

    confirmar?.let { accion ->
        AlertDialog(
            onDismissRequest = { confirmar = null },
            title = { Text("¿Continuar?") },
            text = { Text(textoConfirmar) },
            confirmButton = { Button(onClick = { accion(); confirmar = null }) { Text("Continuar") } },
            dismissButton = { TextButton(onClick = { confirmar = null }) { Text("Cancelar") } },
        )
    }

    Text("Respaldo", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
    Text(
        "El respaldo en JSON tiene la misma forma que el de la web: sirve para pasar datos de un lado a otro. Antes de cargar uno, de restaurar o de borrar todo se guarda " +
            "automáticamente una copia de lo que había (los últimos 5, en tu cuenta o en este teléfono).",
        fontSize = 12.sp,
        color = Paleta.tinta2,
    )
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedButton(onClick = { portapapeles.setText(AnnotatedString(estado.aJson())); aviso(ctx, "Respaldo copiado") }) { Text("Copiar respaldo (JSON)") }
        OutlinedButton(onClick = { compartir(ctx, estado.aJson(), "application/json", "Respaldo Malla agrícola") }) { Text("Compartir") }
        OutlinedButton(onClick = {
            scope.launch { respaldos = runCatching { vm.listarRespaldos() }.getOrElse { aviso(ctx, "No se pudieron leer los respaldos"); null } }
        }) { Text("Ver respaldos automáticos") }
        OutlinedButton(onClick = {
            textoConfirmar = "Se borra todo y se vuelve a empezar. Antes se guarda un respaldo que puedes restaurar."
            confirmar = { vm.borrarTodo(); aviso(ctx, "Borrado. Hay un respaldo de lo anterior.") }
        }) { Text("Borrar todo", color = Paleta.oxido) }
    }
    respaldos?.let { lista ->
        if (lista.isEmpty()) {
            Text("Todavía no hay respaldos: se crean solos antes de Borrar todo, Cargar o restaurar.", fontSize = 13.sp, color = Paleta.tinta2)
        }
        lista.forEach { r ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(runCatching { java.time.ZonedDateTime.parse(r.fecha).withZoneSameInstant(java.time.ZoneId.systemDefault()).toLocalDateTime().toString().replace('T', ' ').take(16) }.getOrDefault(r.fecha), fontSize = 14.sp)
                    Text("${r.datos.historial.size} asignaturas en el historial", fontSize = 12.sp, color = Paleta.tinta2)
                }
                OutlinedButton(onClick = {
                    textoConfirmar = "Se restaura este respaldo. Lo que tienes ahora se guarda como un respaldo nuevo."
                    confirmar = { vm.reemplazarTodo(r.datos); respaldos = null; aviso(ctx, "Respaldo restaurado") }
                }) { Text("Restaurar") }
            }
        }
    }
    OutlinedTextField(pegado, { pegado = it }, placeholder = { Text("Pega aquí un respaldo JSON para cargarlo") }, minLines = 3, modifier = Modifier.fillMaxWidth())
    Button(enabled = pegado.isNotBlank(), onClick = {
        textoConfirmar = "Se reemplazan tus datos por los del respaldo pegado. Antes se guarda una copia de lo que tienes."
        confirmar = { if (vm.cargarJson(pegado)) { pegado = ""; aviso(ctx, "Respaldo cargado") } else aviso(ctx, "Eso no parece un respaldo de esta app") }
    }) { Text("Cargar el JSON pegado") }
}
