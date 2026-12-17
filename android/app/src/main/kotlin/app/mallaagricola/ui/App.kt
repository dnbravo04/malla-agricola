package app.mallaagricola.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.mallaagricola.AppViewModel
import app.mallaagricola.Origen
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.catalogoCompleto
import app.mallaagricola.domain.papa
import app.mallaagricola.domain.notasProyectadas
import app.mallaagricola.domain.resumenCupo
import java.time.LocalDate

private class Seccion(val id: String, val titulo: String, val corto: String, val icono: String)

private val SECCIONES = listOf(
    Seccion("inicio", "Inicio", "Inicio", "inicio"),
    Seccion("malla", "Malla", "Malla", "malla"),
    Seccion("semestre", "Semestre en curso", "Semestre", "semestre"),
    Seccion("notas", "Notas y PAPA", "Notas", "notas"),
    Seccion("plan", "Planeador", "Planeador", "plan"),
    Seccion("horario", "Horario y fechas", "Horario", "horario"),
    Seccion("opt", "Optativas", "Optativas", "opt"),
    Seccion("ajustes", "Ajustes", "Ajustes", "ajustes"),
)

/** Las cuatro de la barra inferior; el resto cuelga de «Más» (5 destinos como máximo). */
private val PRINCIPALES = listOf("inicio", "malla", "semestre", "notas")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun App(estado: EstadoApp, vm: AppViewModel, onIniciarSesion: () -> Unit) {
    val origen by vm.origen.collectAsStateWithLifecycle()
    var actual by rememberSaveable { mutableStateOf("inicio") }
    var verMas by remember { mutableStateOf(false) }
    val catalogo = remember(estado.catalogo.custom) { catalogoCompleto(estado.catalogo.custom) }
    val hoy = remember { LocalDate.now() }
    val seccion = SECCIONES.first { it.id == actual }
    val enMas = actual !in PRINCIPALES

    Scaffold(
        topBar = {
            Column(Modifier.fillMaxWidth().background(Paleta.papel).windowInsetsPadding(WindowInsets.statusBars).padding(horizontal = 18.dp, vertical = 14.dp)) {
                Text(seccion.titulo, fontSize = 24.sp, fontWeight = FontWeight.Bold, color = Paleta.tinta)
                if (origen == Origen.CARGANDO_NUBE) Text("Sincronizando con tu cuenta…", color = Paleta.riego, fontSize = 12.sp)
            }
        },
        bottomBar = {
            NavigationBar(containerColor = Paleta.blanco, contentColor = Paleta.tinta) {
                val colores = NavigationBarItemDefaults.colors(
                    selectedIconColor = Paleta.riego, selectedTextColor = Paleta.riego, indicatorColor = Paleta.riego2,
                    unselectedIconColor = Paleta.tinta2, unselectedTextColor = Paleta.tinta2,
                )
                PRINCIPALES.forEach { id ->
                    val s = SECCIONES.first { it.id == id }
                    NavigationBarItem(
                        selected = actual == id && !verMas, onClick = { verMas = false; actual = id }, colors = colores,
                        icon = { Icono(s.icono, if (actual == id && !verMas) Paleta.riego else Paleta.tinta2) },
                        label = { Text(s.corto, fontSize = 11.sp) },
                    )
                }
                NavigationBarItem(
                    selected = enMas || verMas, onClick = { verMas = true }, colors = colores,
                    icon = { Icono("mas", if (enMas || verMas) Paleta.riego else Paleta.tinta2) },
                    label = { Text("Más", fontSize = 11.sp) },
                )
            }
        },
        containerColor = Paleta.papel,
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            when (actual) {
                "inicio" -> InicioScreen(estado, catalogo, hoy, onIr = { actual = it })
                "malla" -> MallaScreen(estado, catalogo, vm)
                "semestre" -> SemestreScreen(estado, catalogo, vm, hoy)
                "notas" -> {
                    val cupo = resumenCupo(catalogo, estado.historial, estado.config.ajusteCupo ?: 0)
                    NotasScreen(estado, catalogo, cupo, estado.config.cupoCalibrado == true)
                }
                "plan" -> PlaneadorScreen(estado, catalogo, vm)
                "horario" -> HorarioScreen(estado, catalogo, vm, hoy)
                "opt" -> OptativasScreen(estado, catalogo)
                else -> AjustesScreen(estado, vm, onIniciarSesion)
            }
        }
    }

    if (verMas) {
        ModalBottomSheet(onDismissRequest = { verMas = false }, containerColor = Paleta.blanco) {
            Column(Modifier.padding(horizontal = 16.dp).padding(bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SECCIONES.filter { it.id !in PRINCIPALES }.forEach { s ->
                    val activa = actual == s.id
                    Row(
                        Modifier.fillMaxWidth()
                            .background(if (activa) Paleta.riego2 else Paleta.papel2, RoundedCornerShape(16.dp))
                            .clickable { actual = s.id; verMas = false }
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        Icono(s.icono, if (activa) Paleta.riego else Paleta.tinta)
                        Text(s.titulo, fontSize = 15.sp, fontWeight = FontWeight.Medium, color = if (activa) Paleta.riego else Paleta.tinta)
                    }
                }
                androidx.compose.foundation.layout.Spacer(Modifier.windowInsetsPadding(WindowInsets.navigationBars))
            }
        }
    }
}
