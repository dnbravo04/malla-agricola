package app.mallaagricola.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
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
import app.mallaagricola.domain.EstadoApp

@Composable
fun AjustesScreen(estado: EstadoApp, vm: AppViewModel) {
    val c = estado.config
    Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Metas", fontWeight = FontWeight.SemiBold)
        CampoNumero("Meta de PAPA", c.metaPapa.toString()) { v -> v.toDoubleOrNull()?.takeIf { it in 0.0..5.0 }?.let { n -> vm.configurar { it.copy(metaPapa = n) } } }
        CampoNumero("Nota supuesta para lo planeado", c.notaSup.toString()) { v -> v.toDoubleOrNull()?.takeIf { it in 0.0..5.0 }?.let { n -> vm.configurar { it.copy(notaSup = n) } } }
        CampoNumero("Tope de créditos por periodo (preferencia tuya)", c.maxCr.toString()) { v -> v.toIntOrNull()?.takeIf { it in 1..40 }?.let { n -> vm.configurar { it.copy(maxCr = n) } } }

        Text("Cupo de créditos", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
        Text(
            "El margen es una estimación hasta que lo compares con el SIA (¿cuenta la nivelación para el adicional? ¿está todo tu historial cargado?). " +
                "Mientras no lo marques como calibrado, el aviso de cupo es ámbar, no rojo. Si difiere, escribe aquí la diferencia para ajustarlo.",
            fontSize = 12.sp,
            color = Paleta.tinta2,
        )
        CampoNumero("Ajuste al margen (créditos, puede ser negativo)", (c.ajusteCupo ?: 0).toString()) { v ->
            v.toIntOrNull()?.let { n -> vm.configurar { it.copy(ajusteCupo = n) } }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = c.cupoCalibrado == true, onCheckedChange = { v -> vm.configurar { it.copy(cupoCalibrado = v) } })
            Text("Ya lo comparé con mi SIA y coincide", fontSize = 14.sp)
        }

        Text("Datos", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
        Text(
            "Modo invitado: todo se guarda solo en este teléfono. La sincronización con tu cuenta (la misma de la web) viene en una próxima versión.",
            fontSize = 12.sp,
            color = Paleta.tinta2,
        )
    }
}

/** Campo que confirma cada cambio válido al escribir; el texto en pantalla es local, así no pierde el foco. */
@Composable
private fun CampoNumero(etiqueta: String, valor: String, alCambiar: (String) -> Unit) {
    var texto by remember(valor) { mutableStateOf(valor) }
    OutlinedTextField(
        value = texto,
        onValueChange = { texto = it.replace(',', '.'); alCambiar(texto) },
        label = { Text(etiqueta) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        modifier = Modifier.fillMaxWidth(),
    )
}
