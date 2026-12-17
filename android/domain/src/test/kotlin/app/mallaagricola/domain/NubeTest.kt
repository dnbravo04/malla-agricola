package app.mallaagricola.domain

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class NubeTest {
    private val estado = EstadoApp(
        config = ConfigDoc(metaPapa = 3.5, maxCr = 16, ajusteCupo = -2, cupoCalibrado = true),
        historial = mapOf(
            "1000004" to Registro(EstadoRegistro.aprobada, 4.0, "2027-1S", previos = listOf(Intento(EstadoRegistro.reprobada, 2.3, "2026-2S"))),
            "1000001" to Registro(EstadoRegistro.aprobada, null, "2026-1S", validacion = true),
        ),
        semestre = SemestreDoc(
            evals = mapOf("1000009" to listOf(Evaluacion("P1", 30.0, null, "2027-03-01", Fuente.confirmado))),
            asist = mapOf("1000009" to Asistencia(tot = 32, lim = 20, faltas = listOf(Falta("2027-03-02")))),
        ),
        plan = PlanDoc(plan = listOf(SemestrePlan("2027-2S", listOf("1000005", "LE"))), sim = SimulacionPerdida("1000005", 2.0)),
        catalogo = CatalogoDoc(pre = mapOf("1000004" to listOf("1000001"))),
    )

    @Test fun `cada sección ida y vuelta por los mapas de Firestore queda igual`() {
        var recibido = EstadoApp()
        for (s in Seccion.entries) recibido = recibido.con(s, estado.aDatos(s))
        assertEquals(estado, recibido)
    }

    @Test fun `el historial va envuelto bajo est, como en la web`() {
        val datos = estado.aDatos(Seccion.historial)
        assertEquals(setOf("est"), datos.keys)
        assertEquals(setOf("1000004", "1000001"), (datos["est"] as Map<*, *>).keys)
    }

    @Test fun `los enteros salen como Long y los decimales como Double`() {
        val config = estado.aDatos(Seccion.config)
        assertEquals(16L, config["maxCr"])
        assertEquals(3.5, config["metaPapa"])
        assertEquals(true, config["cupoCalibrado"])
    }

    @Test fun `no se escriben null (Firestore los admite pero la web espera campos ausentes)`() {
        val reg = (estado.aDatos(Seccion.historial)["est"] as Map<*, *>)["1000001"] as Map<*, *>
        assertFalse("g" in reg)
        assertEquals(true, reg["val"])
    }

    @Test fun `lee lo que escribe la web, con enteros como Long y el perfil en config`() {
        val deLaWeb = mapOf(
            "metaPapa" to 4L, "maxCr" to 18L, "notaSup" to 4L, "cupo" to 205L, "adic" to 0L, "disp" to 0L,
            "displayName" to "Alguien", "email" to "a@b.c", "creadoEn" to Any(), "actualizadoEn" to Any(),
        )
        val e = EstadoApp().con(Seccion.config, deLaWeb)
        assertEquals(4.0, e.config.metaPapa)
        assertEquals(18, e.config.maxCr)
    }

    @Test fun `un documento que no existe o está dañado deja la sección en su valor inicial`() {
        assertEquals(EstadoApp(), estado.con(Seccion.historial, null).con(Seccion.semestre, null).con(Seccion.plan, null).con(Seccion.catalogo, null).con(Seccion.config, null))
        assertEquals(emptyMap(), estado.con(Seccion.historial, mapOf("est" to "no es un mapa")).historial)
    }

    @Test fun `seccionesCambiadas solo lista lo que cambió`() {
        assertEquals(emptyList(), estado.seccionesCambiadas(estado))
        assertEquals(listOf(Seccion.config, Seccion.plan), estado.seccionesCambiadas(estado.copy(config = ConfigDoc(), plan = PlanDoc())))
    }

    @Test fun `el respaldo lleva las 5 secciones, con el historial sin envolver`() {
        val r = estado.aDatosRespaldo()
        assertEquals(setOf("config", "historial", "semestre", "plan", "catalogo"), r.keys)
        assertTrue((r["historial"] as Map<*, *>).containsKey("1000004"))
    }
}
