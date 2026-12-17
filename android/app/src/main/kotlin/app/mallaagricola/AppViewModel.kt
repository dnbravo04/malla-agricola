package app.mallaagricola

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.mallaagricola.domain.Asignatura
import app.mallaagricola.domain.Asistencia
import app.mallaagricola.domain.CierreAsignatura
import app.mallaagricola.domain.ConfigDoc
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.Evaluacion
import app.mallaagricola.domain.Intento
import app.mallaagricola.domain.PlanDoc
import app.mallaagricola.domain.Respaldo
import app.mallaagricola.domain.SemestreDoc
import app.mallaagricola.domain.Seccion
import app.mallaagricola.domain.cerrarSemestre
import app.mallaagricola.domain.con
import app.mallaagricola.domain.estadoDesdeJson
import app.mallaagricola.domain.registrarIntento
import app.mallaagricola.domain.vacio
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

/** Dónde están los datos que se ven ahora. */
enum class Origen { INVITADO, CARGANDO_NUBE, NUBE }

/**
 * Estado de toda la app y las acciones que lo cambian. Sin sesión (invitado) todo vive en archivos del
 * teléfono; con sesión, en Firestore (los mismos documentos que la web). Las pantallas no lo saben:
 * solo ven `estado`.
 */
class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val almacen = Almacen(File(app.filesDir, "datos"))
    val sesion = Sesion()

    private val local = MutableStateFlow(almacen.leer())
    private val nubeEstado = MutableStateFlow(EstadoApp())
    private val recibidas = MutableStateFlow(emptySet<Seccion>())
    private var nube: Nube? = null

    val usuario: StateFlow<Usuario?> = MutableStateFlow(sesion.actual).also { flujo ->
        viewModelScope.launch { sesion.usuario.collect { flujo.value = it } }
    }.asStateFlow()

    private val _mensaje = MutableStateFlow<String?>(null)
    /** Un aviso para mostrar una vez (errores de red, de inicio de sesión…). */
    val mensaje: StateFlow<String?> = _mensaje.asStateFlow()
    fun mensajeVisto() { _mensaje.value = null }
    fun avisar(texto: String) { _mensaje.value = texto }

    val origen: StateFlow<Origen> = combine(usuario, recibidas) { u, r ->
        when {
            u == null -> Origen.INVITADO
            r.size < Seccion.entries.size -> Origen.CARGANDO_NUBE
            else -> Origen.NUBE
        }
    }.stateIn(viewModelScope, SharingStarted.Eagerly, if (sesion.actual == null) Origen.INVITADO else Origen.CARGANDO_NUBE)

    val estado: StateFlow<EstadoApp> = combine(usuario, local, nubeEstado) { u, l, n -> if (u == null) l else n }
        .stateIn(viewModelScope, SharingStarted.Eagerly, if (sesion.actual == null) local.value else EstadoApp())

    /** Lo que guardó este teléfono como invitado: sigue ahí aunque se haya iniciado sesión. */
    val datosDeInvitado: StateFlow<EstadoApp> = local.asStateFlow()

    init {
        // Al entrar o salir una cuenta, se cambia de almacenamiento: se escucha su Firestore, o se vuelve a los archivos.
        viewModelScope.launch {
            usuario.map { it?.uid }.distinctUntilChanged().collect { uid ->
                nube?.dejarDeEscuchar()
                nube = null
                nubeEstado.value = EstadoApp()
                recibidas.value = emptySet()
                if (uid != null) {
                    val n = Nube(uid)
                    nube = n
                    n.escuchar(
                        alRecibir = { seccion, datos ->
                            nubeEstado.value = nubeEstado.value.con(seccion, datos)
                            recibidas.value = recibidas.value + seccion
                        },
                        alFallar = { avisar("No se pudo leer tu cuenta: ${it.message ?: "error de red"}") },
                    )
                }
            }
        }
    }

    private fun actualizar(cambio: (EstadoApp) -> EstadoApp) {
        val n = nube
        if (n != null) {
            // Con sesión no se edita hasta que llegó todo de la nube: escribir encima de datos a medio cargar los pisaría.
            if (origen.value != Origen.NUBE) return
            val antes = nubeEstado.value
            val despues = cambio(antes)
            if (despues == antes) return
            nubeEstado.value = despues
            n.guardar(antes, despues)
        } else {
            val antes = local.value
            val despues = cambio(antes)
            if (despues == antes) return
            local.value = despues
            viewModelScope.launch(Dispatchers.IO) { almacen.guardar(antes, despues) }
        }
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

    fun editarPlan(cambio: (PlanDoc) -> PlanDoc) = actualizar { e -> e.copy(plan = cambio(e.plan)) }

    fun editarSemestre(cambio: (SemestreDoc) -> SemestreDoc) = actualizar { e -> e.copy(semestre = cambio(e.semestre)) }

    fun configurar(cambio: (ConfigDoc) -> ConfigDoc) = actualizar { e -> e.copy(config = cambio(e.config)) }

    /**
     * Sube lo del teléfono (invitado) a la cuenta. Antes guarda como respaldo lo que haya en la nube, si
     * había algo (nunca se sobrescribe sin copia, como en la web). `confirmado` lo decide la pantalla.
     */
    fun subirDatosDeInvitado() {
        val n = nube ?: return
        val locales = local.value
        if (locales.vacio()) return
        viewModelScope.launch {
            runCatching {
                val enNube = n.leerTodo()
                n.guardarRespaldo(enNube)
                n.reemplazarTodo(locales)
            }.onSuccess { avisar("Datos del teléfono subidos a tu cuenta") }
                .onFailure { avisar("No se pudieron subir los datos: ${it.message ?: "error de red"}") }
        }
    }

    // ---------- catálogo propio y prerrequisitos ----------

    fun agregarAsignatura(x: Asignatura) = actualizar { e -> e.copy(catalogo = e.catalogo.copy(custom = e.catalogo.custom.filter { it.c != x.c } + x)) }

    fun quitarAsignaturaPropia(codigo: String) = actualizar { e -> e.copy(catalogo = e.catalogo.copy(custom = e.catalogo.custom.filter { it.c != codigo })) }

    fun guardarPrerrequisitos(codigo: String, lista: List<String>) = actualizar { e -> e.copy(catalogo = e.catalogo.copy(pre = e.catalogo.pre + (codigo to lista))) }

    fun guardarAsistencia(codigo: String, asistencia: Asistencia?) = editarSemestre { s ->
        s.copy(asist = if (asistencia == null) s.asist - codigo else s.asist + (codigo to asistencia))
    }

    // ---------- respaldos ----------

    /** Los respaldos de donde estén los datos: la cuenta (Firestore) o este teléfono (invitado). */
    suspend fun listarRespaldos(): List<Respaldo> = withContext(Dispatchers.IO) {
        val n = nube
        if (n != null) n.listarRespaldos() else almacen.leerRespaldos()
    }

    private fun fechaAhora() = java.time.Instant.now().toString()

    /**
     * Reemplaza todo el estado por `nuevo` (restaurar, cargar un JSON, borrar todo). Antes guarda una copia
     * de lo que había, y con sesión no se edita hasta que llegó todo de la nube: nunca se sobrescribe sin copia.
     */
    fun reemplazarTodo(nuevo: EstadoApp) {
        val n = nube
        if (n != null) {
            if (origen.value != Origen.NUBE) return
            n.guardarRespaldo(nubeEstado.value)
            nubeEstado.value = nuevo
            n.reemplazarTodo(nuevo)
        } else {
            val antes = local.value
            local.value = nuevo
            viewModelScope.launch(Dispatchers.IO) {
                almacen.guardarRespaldo(antes, fechaAhora())
                almacen.guardar(antes, nuevo)
            }
        }
    }

    /** `false` si el texto no se parece a un respaldo (no se toca nada). */
    fun cargarJson(texto: String): Boolean {
        val e = estadoDesdeJson(texto) ?: return false
        reemplazarTodo(e)
        return true
    }

    fun borrarTodo() = reemplazarTodo(EstadoApp())

    suspend fun nubeTieneHistorial(): Boolean = runCatching { nube?.tieneHistorial() ?: false }.getOrDefault(false)

    fun cerrarSesion() = sesion.cerrar()
}
