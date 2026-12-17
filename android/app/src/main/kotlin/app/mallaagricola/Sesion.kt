package app.mallaagricola

import android.app.Activity
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import com.google.android.gms.tasks.Task

/** Quién está conectado (los datos del perfil que muestra Ajustes). */
data class Usuario(val uid: String, val nombre: String?, val email: String?)

suspend fun <T> Task<T>.espera(): T = suspendCancellableCoroutine { c ->
    addOnSuccessListener { c.resume(it) }
    addOnFailureListener { c.resumeWithException(it) }
}

/** Inicio de sesión con Google (Credential Manager) sobre Firebase Auth, igual que la web con su popup. */
class Sesion {
    private val auth = FirebaseAuth.getInstance()

    val usuario: Flow<Usuario?> = callbackFlow {
        val oyente = FirebaseAuth.AuthStateListener { a -> trySend(a.currentUser?.let { Usuario(it.uid, it.displayName, it.email) }) }
        auth.addAuthStateListener(oyente)
        awaitClose { auth.removeAuthStateListener(oyente) }
    }

    val actual: Usuario? get() = auth.currentUser?.let { Usuario(it.uid, it.displayName, it.email) }

    /** `serverClientId` es el cliente web del proyecto (lo genera el plugin de google-services en `default_web_client_id`). */
    suspend fun iniciar(actividad: Activity, serverClientId: String) {
        val opcion = GetGoogleIdOption.Builder()
            .setServerClientId(serverClientId)
            .setFilterByAuthorizedAccounts(false)
            .build()
        val respuesta = CredentialManager.create(actividad).getCredential(actividad, GetCredentialRequest(listOf(opcion)))
        val credencial = respuesta.credential
        require(credencial is CustomCredential && credencial.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
            "Google no devolvió una cuenta"
        }
        val token = GoogleIdTokenCredential.createFrom(credencial.data).idToken
        val user = auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).espera().user ?: error("Sin usuario")
        // Perfil por usuario (displayName/email/creadoEn): solo agrega, nunca pisa config ni datos existentes (igual que la web).
        FirebaseFirestore.getInstance().collection("usuarios").document(user.uid)
            .set(mapOf("displayName" to user.displayName, "email" to user.email, "creadoEn" to Timestamp.now()), SetOptions.merge())
    }

    fun cerrar() = auth.signOut()
}
