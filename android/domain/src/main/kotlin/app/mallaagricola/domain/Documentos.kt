package app.mallaagricola.domain

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject

/**
 * Las 5 secciones que se guardan, con la misma forma que los documentos de Firestore de la web
 * (`usuarios/{uid}` para config y `usuarios/{uid}/datos/{historial|semestre|plan|catalogo}`).
 */
@Serializable
data class EstadoApp(
    val config: ConfigDoc = ConfigDoc(),
    val historial: Historial = emptyMap(),
    val semestre: SemestreDoc = SemestreDoc(),
    val plan: PlanDoc = PlanDoc(),
    val catalogo: CatalogoDoc = CatalogoDoc(),
)

/**
 * JSON compatible con el de la web: lo desconocido se ignora (la web puede agregar campos), los
 * null no se escriben (Firestore rechaza `undefined`, y la web los lee igual que un campo ausente) y
 * los valores por defecto sí, para que quien lea el documento vea todos los campos.
 */
val JsonApp: Json = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
    encodeDefaults = true
    coerceInputValues = true
}

fun EstadoApp.vacio(): Boolean = historial.isEmpty() && semestre == SemestreDoc() && plan == PlanDoc() && catalogo == CatalogoDoc()

/** Una copia del estado con la fecha en que se tomó (ISO), como los respaldos de la web. */
@Serializable
data class Respaldo(val fecha: String, val datos: EstadoApp)

private val SECCIONES = setOf("config", "historial", "semestre", "plan", "catalogo")

/** El respaldo en JSON: la misma forma que "Copiar respaldo" de la web (las 5 secciones, el historial sin envolver). */
fun EstadoApp.aJson(): String = JsonApp.encodeToString(EstadoApp.serializer(), this)

/**
 * Lee un respaldo en JSON. Devuelve null si no se parece a uno (hay que traer al menos una de las 5
 * secciones): un JSON cualquiera no debe poder reemplazar los datos por un estado vacío.
 */
fun estadoDesdeJson(texto: String): EstadoApp? = runCatching {
    val raiz = JsonApp.parseToJsonElement(texto) as? JsonObject
    if (raiz == null || raiz.keys.none { it in SECCIONES }) null else JsonApp.decodeFromJsonElement(EstadoApp.serializer(), raiz)
}.getOrNull()
