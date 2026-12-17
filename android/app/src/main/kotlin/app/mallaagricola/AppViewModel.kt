package app.mallaagricola

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.mallaagricola.domain.CierreAsignatura
import app.mallaagricola.domain.ConfigDoc
import app.mallaagricola.domain.Evaluacion
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.Intento
import app.mallaagricola.domain.cerrarSemestre
import app.mallaagricola.domain.registrarIntento
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.io.File

/** Estado de toda la app y las acciones que lo cambian. Cada cambio se guarda en disco. */
class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val almacen = Almacen(File(app.filesDir, "datos"))
    private val _estado = MutableStateFlow(almacen.leer())
    val estado: StateFlow<EstadoApp> = _estado.asStateFlow()

    private fun actualizar(cambio: (EstadoApp) -> EstadoApp) {
        val antes = _estado.value
        val despues = cambio(antes)
        if (despues == antes) return
        _estado.value = despues
        viewModelScope.launch(Dispatchers.IO) { almacen.guardar(antes, despues) }
    }

    /** `intento == null` = "sin cursar" (ver `registrarIntento`). */
    fun registrar(codigo: String, intento: Intento?) = actualizar { e ->
        val nuevo = registrarIntento(e.historial[codigo], intento)
        e.copy(historial = if (nuevo == null) e.historial - codigo else e.historial + (codigo to nuevo))
    }

    fun guardarEvaluaciones(codigo: String, evaluaciones: List<Evaluacion>) = actualizar { e ->
        e.copy(semestre = e.semestre.copy(evals = e.semestre.evals + (codigo to evaluaciones)))
    }

    fun cerrar(periodo: String, cierres: List<CierreAsignatura>) = actualizar { e ->
        val (historial, semestre) = cerrarSemestre(e.historial, e.semestre, periodo, cierres)
        e.copy(historial = historial, semestre = semestre)
    }

    fun configurar(cambio: (ConfigDoc) -> ConfigDoc) = actualizar { e -> e.copy(config = cambio(e.config)) }
}
