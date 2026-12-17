package app.mallaagricola.domain

import kotlinx.serialization.json.Json

/**
 * Las 5 secciones que se guardan, con la misma forma que los documentos de Firestore de la web
 * (`usuarios/{uid}` para config y `usuarios/{uid}/datos/{historial|semestre|plan|catalogo}`).
 */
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
