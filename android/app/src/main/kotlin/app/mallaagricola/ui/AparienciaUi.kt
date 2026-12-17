package app.mallaagricola.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.mallaagricola.Apariencia
import app.mallaagricola.ModoTema
import app.mallaagricola.domain.PRESETS
import app.mallaagricola.domain.PresetId
import app.mallaagricola.domain.construirTonos
import app.mallaagricola.domain.esHex
import app.mallaagricola.domain.semillasDeAcento

private fun color(hex: String) = Color(0xFF000000 or hex.substring(1).toLong(16))

/** Cuatro franjas de la paleta (fondo, acento, aprobado, en curso), tal como se verían en claro. */
@Composable
private fun Muestra(preset: PresetId) {
    val s = if (preset == PresetId.propio) semillasDeAcento(Apariencia.acento) else PRESETS.getValue(preset)
    val t = construirTonos(s, false)
    Row(Modifier.fillMaxWidth().height(28.dp).background(color(t.fondo), RoundedCornerShape(8.dp)).border(1.dp, color(t.borde), RoundedCornerShape(8.dp))) {
        for (hex in listOf(t.superficie, t.primario, t.exito, t.aviso)) Box(Modifier.weight(1f).height(28.dp).background(color(hex)))
    }
}

/** Apariencia: modo claro/oscuro/sistema y paleta (4 preestablecidas o un color propio). Es del dispositivo. */
@Composable
fun AparienciaCard() {
    Column(
        Modifier.fillMaxWidth().border(BorderStroke(1.dp, Paleta.linea), RoundedCornerShape(24.dp)).background(Paleta.blanco, RoundedCornerShape(24.dp)).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("Apariencia", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Paleta.tinta)
        Text("Se guarda en este teléfono. Todas las combinaciones mantienen el contraste legible.", fontSize = 12.sp, color = Paleta.tinta2)
        Text("Modo", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = Paleta.tinta)
        Row(Modifier.border(1.dp, Paleta.linea, RoundedCornerShape(14.dp)).padding(4.dp)) {
            ModoTema.entries.forEach { m ->
                val activo = Apariencia.modo == m
                Text(
                    m.etiqueta, fontSize = 13.sp, fontWeight = FontWeight.Medium,
                    color = if (activo) Paleta.sobrePrimario else Paleta.tinta2,
                    modifier = Modifier.background(if (activo) Paleta.primario else Color.Transparent, RoundedCornerShape(10.dp))
                        .clickable { Apariencia.cambiar(modo = m) }.padding(horizontal = 16.dp, vertical = 10.dp),
                )
            }
        }
        Text("Paleta", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = Paleta.tinta)
        val ids = PresetId.entries
        ids.chunked(2).forEach { fila ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                fila.forEach { id ->
                    val activo = Apariencia.preset == id
                    Column(
                        Modifier.weight(1f).border(2.dp, if (activo) Paleta.riego else Paleta.linea, RoundedCornerShape(16.dp))
                            .clickable { Apariencia.cambiar(preset = id) }.padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Muestra(id)
                        Text(id.nombre, fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Paleta.tinta)
                    }
                }
                if (fila.size == 1) Box(Modifier.weight(1f))
            }
        }
        if (Apariencia.preset == PresetId.propio) {
            var texto by remember { mutableStateOf(Apariencia.acento) }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                Box(Modifier.size(40.dp).background(if (esHex(texto)) color(texto) else Paleta.papel2, RoundedCornerShape(10.dp)).border(1.dp, Paleta.linea, RoundedCornerShape(10.dp)))
                OutlinedTextField(
                    value = texto, onValueChange = { texto = it; if (esHex(it)) Apariencia.cambiar(acento = it) },
                    label = { Text("Tu color (#rrggbb)") }, singleLine = true, isError = !esHex(texto), modifier = Modifier.width(210.dp),
                )
            }
            Text("Los colores de estado (aprobada, en curso, error) no cambian.", fontSize = 12.sp, color = Paleta.tinta2)
        }
    }
}
