package app.mallaagricola

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.mallaagricola.ui.App
import app.mallaagricola.ui.MallaTheme

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MallaTheme {
                val estado by vm.estado.collectAsStateWithLifecycle()
                App(estado, vm)
            }
        }
    }
}
