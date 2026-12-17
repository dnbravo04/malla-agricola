package app.mallaagricola

import app.mallaagricola.domain.CatalogoDoc
import app.mallaagricola.domain.ConfigDoc
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.Historial
import app.mallaagricola.domain.JsonApp
import app.mallaagricola.domain.PlanDoc
import app.mallaagricola.domain.Registro
import app.mallaagricola.domain.Respaldo
import app.mallaagricola.domain.vacio
import app.mallaagricola.domain.SemestreDoc
import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import java.io.File

/**
 * Invitado local: cada sección es un archivo JSON en el almacenamiento interno de la app
 * (`config.json`, `historial.json`…), la misma forma que los documentos de Firestore de la web.
 * Son documentos completos que se leen y se escriben enteros, por eso no hay Room.
 */
class Almacen(private val dir: File) {
    private val historialSerializer: KSerializer<Historial> = MapSerializer(String.serializer(), Registro.serializer())

    fun leer(): EstadoApp = EstadoApp(
        config = leer("config", ConfigDoc.serializer(), ConfigDoc()),
        historial = leer("historial", historialSerializer, emptyMap()),
        semestre = leer("semestre", SemestreDoc.serializer(), SemestreDoc()),
        plan = leer("plan", PlanDoc.serializer(), PlanDoc()),
        catalogo = leer("catalogo", CatalogoDoc.serializer(), CatalogoDoc()),
    )

    /** Escribe solo las secciones que cambiaron. */
    fun guardar(antes: EstadoApp, despues: EstadoApp) {
        if (antes.config != despues.config) escribir("config", ConfigDoc.serializer(), despues.config)
        if (antes.historial != despues.historial) escribir("historial", historialSerializer, despues.historial)
        if (antes.semestre != despues.semestre) escribir("semestre", SemestreDoc.serializer(), despues.semestre)
        if (antes.plan != despues.plan) escribir("plan", PlanDoc.serializer(), despues.plan)
        if (antes.catalogo != despues.catalogo) escribir("catalogo", CatalogoDoc.serializer(), despues.catalogo)
    }

    private val respaldosSerializer = ListSerializer(Respaldo.serializer())

    /** Respaldos del modo invitado (los últimos `MAX_RESPALDOS`, el más nuevo primero), en `respaldos.json`. */
    fun leerRespaldos(): List<Respaldo> = leer("respaldos", respaldosSerializer, emptyList())

    /** Guarda una copia antes de sobrescribir. Un estado vacío no se respalda: no hay nada que proteger. */
    fun guardarRespaldo(estado: EstadoApp, fecha: String) {
        if (estado.vacio()) return
        escribir("respaldos", respaldosSerializer, (listOf(Respaldo(fecha, estado)) + leerRespaldos()).take(MAX_RESPALDOS))
    }

    private fun <T> leer(clave: String, serializer: KSerializer<T>, vacio: T): T {
        val archivo = File(dir, "$clave.json")
        if (!archivo.exists()) return vacio
        // Un archivo dañado no debe tumbar la app: se parte de cero en esa sección.
        return runCatching { JsonApp.decodeFromString(serializer, archivo.readText()) }.getOrDefault(vacio)
    }

    /** Escritura atómica: se escribe a un temporal y se renombra, para no dejar medio archivo si se corta. */
    private fun <T> escribir(clave: String, serializer: KSerializer<T>, valor: T) {
        dir.mkdirs()
        val tmp = File(dir, "$clave.json.tmp")
        tmp.writeText(JsonApp.encodeToString(serializer, valor))
        tmp.renameTo(File(dir, "$clave.json")).also { ok ->
            if (!ok) {
                File(dir, "$clave.json").delete()
                tmp.renameTo(File(dir, "$clave.json"))
            }
        }
    }
}
