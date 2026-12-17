package app.mallaagricola

import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.Respaldo
import app.mallaagricola.domain.Seccion
import app.mallaagricola.domain.estadoDesdeRespaldo
import app.mallaagricola.domain.vacio
import app.mallaagricola.domain.aDatos
import app.mallaagricola.domain.aDatosRespaldo
import app.mallaagricola.domain.con
import app.mallaagricola.domain.seccionesCambiadas
import com.google.firebase.firestore.DocumentReference
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.SetOptions

/** Cuántos respaldos se conservan en `usuarios/{uid}/respaldos` (como la web). */
const val MAX_RESPALDOS = 5

/**
 * Firestore como almacenamiento con sesión: los mismos documentos que la web
 * (`usuarios/{uid}` para config, `usuarios/{uid}/datos/{clave}` para el resto).
 * El caché sin conexión de Firestore viene incluido: lo escrito sin red se sube al volver.
 */
class Nube(private val uid: String) {
    private val db = FirebaseFirestore.getInstance()
    private val oyentes = mutableListOf<ListenerRegistration>()

    private fun ref(s: Seccion): DocumentReference =
        if (s == Seccion.config) db.collection("usuarios").document(uid)
        else db.collection("usuarios").document(uid).collection("datos").document(s.clave)

    /**
     * Escucha las 5 secciones. `alRecibir` recibe cada una cuando llega o cambia en el servidor
     * (`datos == null`: el documento todavía no existe). Los snapshots con escrituras locales
     * pendientes se ignoran: ese estado ya está en pantalla.
     */
    fun escuchar(alRecibir: (Seccion, Map<String, Any?>?) -> Unit, alFallar: (Throwable) -> Unit) {
        for (s in Seccion.entries) {
            oyentes += ref(s).addSnapshotListener { snap, error ->
                if (error != null) return@addSnapshotListener alFallar(error)
                if (snap == null || snap.metadata.hasPendingWrites()) return@addSnapshotListener
                alRecibir(s, snap.data)
            }
        }
    }

    fun dejarDeEscuchar() {
        oyentes.forEach { it.remove() }
        oyentes.clear()
    }

    /**
     * Escribe solo las secciones que cambiaron. `config` con merge (comparte documento con el perfil);
     * las otras se reemplazan enteras: con merge, una clave borrada localmente reaparecería sola.
     * No se espera la confirmación del servidor (sin conexión quedaría colgado): Firestore la deja en cola.
     */
    fun guardar(antes: EstadoApp, despues: EstadoApp) {
        for (s in antes.seccionesCambiadas(despues)) escribir(s, despues)
    }

    private fun escribir(s: Seccion, estado: EstadoApp) {
        val cuerpo = estado.aDatos(s) + ("actualizadoEn" to FieldValue.serverTimestamp())
        if (s == Seccion.config) ref(s).set(cuerpo, SetOptions.merge()) else ref(s).set(cuerpo)
    }

    /** Sube todo el estado (migración de invitado a cuenta): reemplaza las 5 secciones. */
    fun reemplazarTodo(estado: EstadoApp) {
        for (s in Seccion.entries) escribir(s, estado)
    }

    /** ¿Ya hay historial en la nube? Subir el de invitado lo sobrescribiría: hay que advertir antes. */
    suspend fun tieneHistorial(): Boolean {
        val est = ref(Seccion.historial).get().espera().data?.get("est") as? Map<*, *>
        return !est.isNullOrEmpty()
    }

    /** Lee las 5 secciones del servidor (para guardarlas como respaldo antes de sobrescribir). */
    suspend fun leerTodo(): EstadoApp {
        var e = EstadoApp()
        for (s in Seccion.entries) e = e.con(s, ref(s).get().espera().data)
        return e
    }

    /**
     * Guarda una copia en `usuarios/{uid}/respaldos/{fecha}` y deja solo las últimas `MAX_RESPALDOS`.
     * No espera la confirmación del servidor (sin conexión quedaría colgado): la escritura queda en cola
     * antes que las que vienen después. Un estado vacío no se respalda.
     */
    fun guardarRespaldo(estado: EstadoApp) {
        if (estado.vacio()) return
        val respaldos = db.collection("usuarios").document(uid).collection("respaldos")
        val fecha = java.time.Instant.now().toString()
        respaldos.document(fecha).set(mapOf("fecha" to fecha, "datos" to estado.aDatosRespaldo()))
            .addOnSuccessListener {
                respaldos.orderBy("fecha", Query.Direction.DESCENDING).limit(MAX_RESPALDOS + 10L).get().addOnSuccessListener { q ->
                    q.documents.drop(MAX_RESPALDOS).forEach { it.reference.delete() }
                }
            }
    }

    /** Los respaldos guardados, del más nuevo al más viejo. */
    suspend fun listarRespaldos(): List<Respaldo> =
        db.collection("usuarios").document(uid).collection("respaldos")
            .orderBy("fecha", Query.Direction.DESCENDING).limit(MAX_RESPALDOS.toLong()).get().espera().documents
            .mapNotNull { d ->
                @Suppress("UNCHECKED_CAST")
                val datos = (d.get("datos") as? Map<String, Any?>)?.let(::estadoDesdeRespaldo) ?: return@mapNotNull null
                Respaldo(d.getString("fecha") ?: d.id, datos)
            }
}
