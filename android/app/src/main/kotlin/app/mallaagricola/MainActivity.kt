package app.mallaagricola

import android.os.Bundle
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.mallaagricola.ui.App
import app.mallaagricola.ui.MallaTheme

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Apariencia.iniciar(this)
        setContent {
            MallaTheme {
                val estado by vm.estado.collectAsStateWithLifecycle()
                val mensaje by vm.mensaje.collectAsStateWithLifecycle()
                LaunchedEffect(mensaje) {
                    mensaje?.let {
                        Toast.makeText(this@MainActivity, it, Toast.LENGTH_LONG).show()
                        vm.mensajeVisto()
                    }
                }
                App(estado, vm, onIniciarSesion = ::iniciarSesion)
            }
        }
    }

    private fun iniciarSesion() {
        lifecycleScope.launch {
            runCatching { vm.sesion.iniciar(this@MainActivity, getString(R.string.default_web_client_id)) }
                .onFailure { vm.avisar("No se pudo iniciar sesión: ${it.message ?: it.javaClass.simpleName}") }
        }
    }
}
