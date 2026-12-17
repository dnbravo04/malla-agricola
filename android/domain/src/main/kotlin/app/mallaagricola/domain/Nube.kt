package app.mallaagricola.domain

import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull

/**
 * Forma de los documentos en Firestore (la misma que escribe la web, ver `useFirestoreState.ts`):
 * `usuarios/{uid}` para config (comparte documento con el perfil) y `usuarios/{uid}/datos/{clave}`
 * para el resto. `historial` va envuelto bajo `est` porque es un mapa dinámico por código.
 * Aquí solo se convierte entre el estado y los mapas que entiende Firestore; hablar con Firestore
 * es cosa de la app, para que esto se pruebe en la JVM.
 */
enum class Seccion(val clave: String) { config("config"), historial("historial"), semestre("semestre"), plan("plan"), catalogo("catalogo") }

private val historialSerializer: KSerializer<Historial> = MapSerializer(String.serializer(), Registro.serializer())

/** Los datos de una sección tal como se escriben en Firestore (sin `actualizadoEn`, que pone la app). */
fun EstadoApp.aDatos(s: Seccion): Map<String, Any?> = when (s) {
    Seccion.config -> mapa(JsonApp.encodeToJsonElement(ConfigDoc.serializer(), config))
    Seccion.historial -> mapOf("est" to mapa(JsonApp.encodeToJsonElement(historialSerializer, historial)))
    Seccion.semestre -> mapa(JsonApp.encodeToJsonElement(SemestreDoc.serializer(), semestre))
    Seccion.plan -> mapa(JsonApp.encodeToJsonElement(PlanDoc.serializer(), plan))
    Seccion.catalogo -> mapa(JsonApp.encodeToJsonElement(CatalogoDoc.serializer(), catalogo))
}

/**
 * Aplica lo que llegó de Firestore a una sección. `null` (el documento no existe todavía) o un documento
 * que no se puede leer dejan esa sección en su valor inicial.
 */
fun EstadoApp.con(s: Seccion, datos: Map<String, Any?>?): EstadoApp {
    if (datos == null) return conInicial(s)
    val json = datos.aJson()
    return runCatching {
        when (s) {
            Seccion.config -> copy(config = JsonApp.decodeFromJsonElement(ConfigDoc.serializer(), json))
            Seccion.historial -> copy(historial = (json as? JsonObject)?.get("est")?.let { JsonApp.decodeFromJsonElement(historialSerializer, it) } ?: emptyMap())
            Seccion.semestre -> copy(semestre = JsonApp.decodeFromJsonElement(SemestreDoc.serializer(), json))
            Seccion.plan -> copy(plan = JsonApp.decodeFromJsonElement(PlanDoc.serializer(), json))
            Seccion.catalogo -> copy(catalogo = JsonApp.decodeFromJsonElement(CatalogoDoc.serializer(), json))
        }
    }.getOrElse { conInicial(s) }
}

private fun EstadoApp.conInicial(s: Seccion): EstadoApp = when (s) {
    Seccion.config -> copy(config = ConfigDoc())
    Seccion.historial -> copy(historial = emptyMap())
    Seccion.semestre -> copy(semestre = SemestreDoc())
    Seccion.plan -> copy(plan = PlanDoc())
    Seccion.catalogo -> copy(catalogo = CatalogoDoc())
}

/** Secciones que difieren entre dos estados: solo esas se escriben. */
fun EstadoApp.seccionesCambiadas(otro: EstadoApp): List<Seccion> = buildList {
    if (config != otro.config) add(Seccion.config)
    if (historial != otro.historial) add(Seccion.historial)
    if (semestre != otro.semestre) add(Seccion.semestre)
    if (plan != otro.plan) add(Seccion.plan)
    if (catalogo != otro.catalogo) add(Seccion.catalogo)
}

/**
 * El respaldo que guarda la web antes de sobrescribir (`usuarios/{uid}/respaldos/{id}`): la copia de
 * las 5 secciones como valores planos (el historial sin envolver en `est`).
 */
fun EstadoApp.aDatosRespaldo(): Map<String, Any?> = mapOf(
    "config" to aDatos(Seccion.config),
    "historial" to mapa(JsonApp.encodeToJsonElement(historialSerializer, historial)),
    "semestre" to aDatos(Seccion.semestre),
    "plan" to aDatos(Seccion.plan),
    "catalogo" to aDatos(Seccion.catalogo),
)

private fun mapa(e: JsonElement): Map<String, Any?> = (e as JsonObject).mapValues { it.value.aAny() }

/** Los mapas de Firestore usan Long para enteros y Double para decimales. */
private fun JsonElement.aAny(): Any? = when (this) {
    is JsonNull -> null
    is JsonObject -> mapValues { it.value.aAny() }
    is JsonArray -> map { it.aAny() }
    is JsonPrimitive -> when {
        isString -> content
        booleanOrNull != null -> booleanOrNull
        else -> content.toLongOrNull() ?: content.toDouble()
    }
}

private fun Any?.aJson(): JsonElement = when (this) {
    null -> JsonNull
    is Map<*, *> -> JsonObject(entries.associate { (k, v) -> k.toString() to v.aJson() })
    is Iterable<*> -> JsonArray(map { it.aJson() })
    is String -> JsonPrimitive(this)
    is Boolean -> JsonPrimitive(this)
    is Number -> JsonPrimitive(this)
    else -> JsonNull // p. ej. el Timestamp de `actualizadoEn`: no es parte del modelo
}

/** Lee el `datos` de un respaldo guardado en Firestore (lo que escribe `aDatosRespaldo`). */
fun estadoDesdeRespaldo(datos: Map<String, Any?>): EstadoApp? =
    runCatching { JsonApp.decodeFromJsonElement(EstadoApp.serializer(), datos.aJson()) }.getOrNull()
