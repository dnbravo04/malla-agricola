package app.mallaagricola

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.mallaagricola.domain.PRESETS
import app.mallaagricola.domain.PresetId
import app.mallaagricola.domain.Semillas
import app.mallaagricola.domain.esHex
import app.mallaagricola.domain.semillasDeAcento

enum class ModoTema(val etiqueta: String) { sistema("Sistema"), claro("Claro"), oscuro("Oscuro") }

/** Preferencia de apariencia: es del dispositivo (SharedPreferences), no se sincroniza, igual que en la web (localStorage). */
object Apariencia {
    var preset by mutableStateOf(PresetId.terracota)
        private set
    var acento by mutableStateOf("#c2410c")
        private set
    var modo by mutableStateOf(ModoTema.sistema)
        private set
    private var prefs: SharedPreferences? = null

    fun iniciar(contexto: Context) {
        val p = contexto.getSharedPreferences("apariencia", Context.MODE_PRIVATE)
        prefs = p
        preset = runCatching { PresetId.valueOf(p.getString("preset", null) ?: "") }.getOrDefault(PresetId.terracota)
        modo = runCatching { ModoTema.valueOf(p.getString("modo", null) ?: "") }.getOrDefault(ModoTema.sistema)
        acento = p.getString("acento", null)?.takeIf { esHex(it) } ?: "#c2410c"
    }

    fun cambiar(preset: PresetId? = null, acento: String? = null, modo: ModoTema? = null) {
        preset?.let { this.preset = it }
        acento?.takeIf { esHex(it) }?.let { this.acento = it.lowercase() }
        modo?.let { this.modo = it }
        prefs?.edit()?.putString("preset", this.preset.name)?.putString("acento", this.acento)?.putString("modo", this.modo.name)?.apply()
    }

    fun semillas(): Semillas = if (preset == PresetId.propio) semillasDeAcento(acento) else PRESETS.getValue(preset)
}
