package app.mallaagricola

import app.mallaagricola.domain.ConfigDoc
import app.mallaagricola.domain.EstadoApp
import app.mallaagricola.domain.EstadoRegistro
import app.mallaagricola.domain.Evaluacion
import app.mallaagricola.domain.Intento
import app.mallaagricola.domain.Registro
import app.mallaagricola.domain.SemestreDoc
import app.mallaagricola.domain.registrarIntento
import java.io.File
import java.nio.file.Files
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class AlmacenTest {
    private fun carpeta(): File = Files.createTempDirectory("almacen").toFile()

    @Test fun `sin archivos arranca vacío`() {
        assertEquals(EstadoApp(), Almacen(carpeta()).leer())
    }

    @Test fun `lo guardado se lee igual, con intentos previos`() {
        val dir = carpeta()
        val reprobada = Registro(EstadoRegistro.reprobada, 2.3, "2026-2S")
        val repetida = registrarIntento(reprobada, Intento(EstadoRegistro.aprobada, 4.0, "2027-1S"))!!
        val despues = EstadoApp(
            config = ConfigDoc(metaPapa = 3.5, ajusteCupo = -2, cupoCalibrado = true),
            historial = mapOf("1000004" to repetida, "1000001" to Registro(EstadoRegistro.aprobada, null, "2026-1S", validacion = true)),
            semestre = SemestreDoc(evals = mapOf("1000009" to listOf(Evaluacion("P1", 30.0, null, "2027-03-01")))),
        )
        Almacen(dir).guardar(EstadoApp(), despues)
        assertEquals(despues, Almacen(dir).leer())
    }

    @Test fun `solo escribe las secciones que cambiaron`() {
        val dir = carpeta()
        val a = Almacen(dir)
        val base = EstadoApp()
        a.guardar(base, base.copy(config = ConfigDoc(maxCr = 16)))
        assertEquals(listOf("config.json"), dir.list()!!.sorted())
    }

    @Test fun `un archivo dañado no tumba la app, esa sección parte de cero`() {
        val dir = carpeta()
        File(dir, "historial.json").writeText("{ esto no es json")
        File(dir, "config.json").writeText("""{"metaPapa":3.8}""")
        val e = Almacen(dir).leer()
        assertTrue(e.historial.isEmpty())
        assertEquals(3.8, e.config.metaPapa)
    }

    private val conDatos = EstadoApp(historial = mapOf("1000001" to Registro(EstadoRegistro.aprobada, 4.0, "2026-1S")))

    @Test fun `los respaldos se guardan del más nuevo al más viejo y solo los últimos 5`() {
        val a = Almacen(carpeta())
        for (i in 1..7) a.guardarRespaldo(conDatos.copy(config = ConfigDoc(maxCr = 10 + i)), "2026-01-0${i}T10:00:00Z")
        val r = a.leerRespaldos()
        assertEquals(MAX_RESPALDOS, r.size)
        assertEquals("2026-01-07T10:00:00Z", r.first().fecha)
        assertEquals(17, r.first().datos.config.maxCr)
        assertEquals("2026-01-03T10:00:00Z", r.last().fecha)
    }

    @Test fun `un estado vacío no se respalda`() {
        val a = Almacen(carpeta())
        a.guardarRespaldo(EstadoApp(), "2026-01-01T10:00:00Z")
        assertEquals(emptyList(), a.leerRespaldos())
    }

    @Test fun `un archivo de respaldos dañado no tumba la lectura`() {
        val dir = carpeta()
        File(dir, "respaldos.json").writeText("{no es json")
        assertEquals(emptyList(), Almacen(dir).leerRespaldos())
    }
}
