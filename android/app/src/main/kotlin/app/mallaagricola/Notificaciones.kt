package app.mallaagricola

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import android.app.PendingIntent

const val CANAL_EVALUACIONES = "evaluaciones"

/** Android 13+ pide el permiso en ejecución; antes, las notificaciones están permitidas de entrada. */
fun necesitaPermisoNotificaciones(): Boolean = Build.VERSION.SDK_INT >= 33

fun notificacionesPermitidas(ctx: Context): Boolean =
    NotificationManagerCompat.from(ctx).areNotificationsEnabled() &&
        (!necesitaPermisoNotificaciones() || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)

private fun crearCanal(ctx: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    ctx.getSystemService(NotificationManager::class.java)
        .createNotificationChannel(NotificationChannel(CANAL_EVALUACIONES, "Evaluaciones próximas", NotificationManager.IMPORTANCE_DEFAULT))
}

/**
 * Registra este teléfono para los recordatorios: guarda su token en `usuarios/{uid}/fcmTokens/{token}`, el
 * mismo lugar que usa la web, donde lo lee la Cloud Function de los recordatorios (7 y 1 día antes).
 * No hace nada sin sesión: los avisos se mandan por cuenta.
 */
suspend fun registrarTokenNotificaciones(ctx: Context) {
    crearCanal(ctx)
    val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
    guardarToken(uid, FirebaseMessaging.getInstance().token.espera())
}

private fun guardarToken(uid: String, token: String) {
    FirebaseFirestore.getInstance().collection("usuarios").document(uid).collection("fcmTokens").document(token)
        .set(mapOf("creadoEn" to Timestamp.now(), "plataforma" to "android"))
}

class ServicioMensajes : FirebaseMessagingService() {
    /** Firebase renueva el token de vez en cuando: se guarda el nuevo si hay sesión. */
    override fun onNewToken(token: String) {
        FirebaseAuth.getInstance().currentUser?.uid?.let { guardarToken(it, token) }
    }

    /** Con la app abierta Firebase no muestra nada solo: se muestra aquí. Cerrada, lo muestra el sistema. */
    override fun onMessageReceived(mensaje: RemoteMessage) {
        val n = mensaje.notification ?: return
        if (!notificacionesPermitidas(this)) return
        crearCanal(this)
        val abrir = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val notificacion = NotificationCompat.Builder(this, CANAL_EVALUACIONES)
            .setSmallIcon(R.drawable.ic_notificacion)
            .setContentTitle(n.title)
            .setContentText(n.body)
            .setContentIntent(abrir)
            .setAutoCancel(true)
            .build()
        @Suppress("MissingPermission") // notificacionesPermitidas() ya lo comprobó
        NotificationManagerCompat.from(this).notify(System.currentTimeMillis().toInt(), notificacion)
    }
}
