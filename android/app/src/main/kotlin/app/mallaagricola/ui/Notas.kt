package app.mallaagricola.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.mallaagricola.domain.Asignatura
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.EstadoRegistro
import app.mallaagricola.domain.ResumenCupo
import app.mallaagricola.domain.creditosAprobadosDelPlan
import app.mallaagricola.domain.creditosTotalesEstudiante
import app.mallaagricola.domain.filasHistorial
import app.mallaagricola.domain.notasProyectadas
import app.mallaagricola.domain.papa
import app.mallaagricola.domain.promedioAcademico

@Composable
fun NotasScreen(estado: EstadoApp, catalogo: List<Asignatura>, cupo: ResumenCupo, calibrado: Boolean) {
    val real = papa(catalogo, estado.historial)
    val proyectado = papa(catalogo, estado.historial, notasProyectadas(catalogo, estado.historial, estado.semestre.evals))
    val academico = promedioAcademico(catalogo, estado.historial)
    val filas = filasHistorial(catalogo, estado.historial).asReversed()

    LazyColumn(contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Tarjeta("PAPA y promedios") {
                Fila("PAPA real (art. 42, todos los intentos)", fmtPapa(real.papa), "${real.creditos} cr")
                if (proyectado.creditos != real.creditos) Fila("PAPA proyectado (con lo evaluado en curso)", fmtPapa(proyectado.papa), "${proyectado.creditos} cr")
                Fila("Promedio académico (art. 41, última definitiva)", fmtPapa(academico.papa), "${academico.creditos} cr")
                Fila("Créditos aprobados del plan", "${creditosAprobadosDelPlan(catalogo, estado.historial)} / 180")
                Fila("Con nivelación", "${creditosTotalesEstudiante(catalogo, estado.historial)} / 196")
            }
        }
        item {
            Tarjeta("Cupo de créditos${if (calibrado) "" else " (estimado)"}") {
                Fila("Cupo total (180 + adicional + 16 de nivelación)", cupo.cupo.toString())
                Fila("Adicional ganado (2 por crédito, máx. 80)", cupo.adicional.toString())
                Fila("Consumidos (todos los intentos)", "− ${cupo.consumidos}")
                Fila("Falta por inscribir", "− ${cupo.porInscribir}")
                if (cupo.ajuste != 0) Fila("Ajuste manual", cupo.ajuste.toString())
                Fila("Margen", cupo.margen.toString(), destacado = true, rojo = cupo.margen < 0 && calibrado)
            }
        }
        item { Text("Historial", fontWeight = FontWeight.SemiBold, color = Paleta.tinta2) }
        if (filas.isEmpty()) item { Text("Todavía no hay nada registrado. Abre una asignatura en Malla para registrar su resultado.", fontSize = 13.sp, color = Paleta.tinta2) }
        items(filas) { f ->
            val i = f.intento
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(f.asignatura.n, fontSize = 14.sp)
                    Text("${i.per.ifEmpty { "sin periodo" }} · ${f.asignatura.cr} cr${if (!f.actual) " · intento anterior" else ""}", fontSize = 12.sp, color = Paleta.tinta2)
                }
                val (fondo, color) = when (i.e) {
                    EstadoRegistro.aprobada -> Paleta.brote2 to Paleta.broteTxt
                    EstadoRegistro.reprobada -> Paleta.oxido2 to Paleta.oxido
                    EstadoRegistro.curso -> Paleta.riego2 to Paleta.riego
                    EstadoRegistro.cancelada -> Paleta.piedra2 to Paleta.tinta2
                }
                Etiqueta(if (i.g != null) fmtNota(i.g) else if (i.validacion == true) "validada" else i.e.name, fondo, color)
            }
        }
    }
}

@Composable
private fun Tarjeta(titulo: String, contenido: @Composable () -> Unit) {
    Card(
        Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = Paleta.blanco),
        border = BorderStroke(1.dp, Paleta.linea),
    ) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(titulo, fontWeight = FontWeight.SemiBold)
            contenido()
        }
    }
}

@Composable
private fun Fila(etiqueta: String, valor: String, extra: String? = null, destacado: Boolean = false, rojo: Boolean = false) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(etiqueta, fontSize = 13.sp, color = Paleta.tinta2, modifier = Modifier.weight(1f))
        Text(
            valor,
            fontSize = if (destacado) 16.sp else 14.sp,
            fontWeight = if (destacado) FontWeight.Bold else FontWeight.Medium,
            color = if (rojo) Paleta.oxido else Paleta.tinta,
        )
        if (extra != null) Text(extra, fontSize = 12.sp, color = Paleta.tinta2)
    }
}
