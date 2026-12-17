package app.mallaagricola.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.FilterChip
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.mallaagricola.Origen
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.mallaagricola.AppViewModel
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.catalogoCompleto
import app.mallaagricola.domain.creditosAprobadosDelPlan
import app.mallaagricola.domain.notasProyectadas
import app.mallaagricola.domain.papa
import app.mallaagricola.domain.resumenCupo
import java.time.LocalDate

private val PESTANAS = listOf("Malla" to "▦", "Semestre" to "✎", "Plan" to "➜", "Notas" to "★", "Ajustes" to "⚙")

@Composable
fun App(estado: EstadoApp, vm: AppViewModel, onIniciarSesion: () -> Unit) {
    val origen by vm.origen.collectAsStateWithLifecycle()
    var pestana by rememberSaveable { mutableIntStateOf(0) }
    val catalogo = remember(estado.catalogo.custom) { catalogoCompleto(estado.catalogo.custom) }
    val hoy = remember { LocalDate.now() }

    val papaReal = papa(catalogo, estado.historial).papa
    val papaProyectado = papa(catalogo, estado.historial, notasProyectadas(catalogo, estado.historial, estado.semestre.evals)).papa
    val cupo = resumenCupo(catalogo, estado.historial, estado.config.ajusteCupo ?: 0)
    val calibrado = estado.config.cupoCalibrado == true

    Scaffold(
        topBar = { Encabezado(papaReal, creditosAprobadosDelPlan(catalogo, estado.historial), cupo.margen, !calibrado) },
        bottomBar = {
            NavigationBar(containerColor = Paleta.blanco) {
                PESTANAS.forEachIndexed { i, (nombre, icono) ->
                    NavigationBarItem(
                        selected = pestana == i,
                        onClick = { pestana = i },
                        icon = { Text(icono, fontSize = 18.sp) },
                        label = { Text(nombre, fontSize = 11.sp) },
                    )
                }
            }
        },
        containerColor = Paleta.papel,
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            if (origen == Origen.CARGANDO_NUBE) {
                Text("Sincronizando con tu cuenta…", color = Paleta.riego, fontSize = 12.sp, modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp))
            }
            Column(Modifier.padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                AvisoPapa(papaReal, papaProyectado)
                AvisoCupo(cupo, calibrado)
            }
            when (pestana) {
                0 -> MallaScreen(estado, catalogo, vm)
                1 -> {
                    var vistaHorario by rememberSaveable { mutableStateOf(false) }
                    Row(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = !vistaHorario, onClick = { vistaHorario = false }, label = { Text("Evaluaciones") })
                        FilterChip(selected = vistaHorario, onClick = { vistaHorario = true }, label = { Text("Horario y fechas") })
                    }
                    if (vistaHorario) HorarioScreen(estado, catalogo, vm, hoy) else SemestreScreen(estado, catalogo, vm, hoy)
                }
                2 -> {
                    var vistaOptativas by rememberSaveable { mutableStateOf(false) }
                    Row(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = !vistaOptativas, onClick = { vistaOptativas = false }, label = { Text("Planeador") })
                        FilterChip(selected = vistaOptativas, onClick = { vistaOptativas = true }, label = { Text("Optativas") })
                    }
                    if (vistaOptativas) OptativasScreen(estado, catalogo) else PlaneadorScreen(estado, catalogo, vm)
                }
                3 -> NotasScreen(estado, catalogo, cupo, calibrado)
                else -> AjustesScreen(estado, vm, onIniciarSesion)
            }
        }
    }
}

@Composable
private fun Encabezado(papa: Double?, aprobados: Int, margen: Int, cupoEstimado: Boolean) {
    Column(
        Modifier
            .fillMaxWidth()
            .background(Paleta.encabezado)
            .windowInsetsPadding(WindowInsets.statusBars)
            .padding(horizontal = 16.dp, vertical = 10.dp),
    ) {
        Text("Ingeniería Agrícola — UNAL", color = Paleta.sobreEncabezado, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
        Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(20.dp), verticalAlignment = Alignment.Bottom) {
            Kpi(fmtPapa(papa), "PAPA")
            Kpi("$aprobados/180", "créditos")
            Kpi(margen.toString(), if (cupoEstimado) "margen de cupo (est.)" else "margen de cupo")
        }
    }
}

@Composable
private fun Kpi(valor: String, etiqueta: String) {
    Column {
        Text(valor, color = Paleta.sobreEncabezado, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        Text(etiqueta, color = Paleta.sobreEncabezado2, fontSize = 11.sp)
    }
}
