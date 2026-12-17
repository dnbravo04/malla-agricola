package app.mallaagricola.domain

import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/** El JSON que escribe la web (IndexedDB/Firestore) tiene que leerse aquí, y viceversa. */
class DocumentosTest {
    private val historialSerializer = MapSerializer(String.serializer(), Registro.serializer())

    @Test fun `lee un historial con la forma de la web`() {
        val json = """
            {
              "1000004": {"e":"aprobada","g":4,"per":"2027-1S","previos":[{"e":"reprobada","g":2.3,"per":"2026-2S"}]},
              "1000001": {"e":"aprobada","g":null,"per":"2026-1S","val":true},
              "1000024": {"e":"cancelada","g":null,"per":"2026-2S","sinDescuento":true},
              "1000009": {"e":"curso","g":null,"per":"2027-1S","campoNuevoDeLaWeb":1}
            }
        """
        val h = JsonApp.decodeFromString(historialSerializer, json)
        assertEquals(4.0, h.getValue("1000004").g)
        assertEquals(2.3, h.getValue("1000004").previos!!.single().g)
        assertEquals(true, h.getValue("1000001").validacion)
        assertEquals(true, h.getValue("1000024").sinDescuento)
        assertEquals(EstadoRegistro.curso, h.getValue("1000009").e)
    }

    @Test fun `ida y vuelta no cambia el historial, y la validación se escribe como val`() {
        val h = mapOf(
            "A" to Registro(EstadoRegistro.aprobada, null, "2026-1S", validacion = true),
            "B" to Registro(EstadoRegistro.aprobada, 3.5, "2027-1S", previos = listOf(Intento(EstadoRegistro.reprobada, 2.3, "2026-2S"))),
        )
        val texto = JsonApp.encodeToString(historialSerializer, h)
        assertTrue("\"val\":true" in texto)
        assertFalse("null" in texto, "los null no se escriben")
        assertEquals(h, JsonApp.decodeFromString(historialSerializer, texto))
    }

    @Test fun `lee los documentos semestre, plan, catalogo y config de la web`() {
        val semestre = JsonApp.decodeFromString(
            SemestreDoc.serializer(),
            """{"evals":{"A":[{"n":"P1","w":30,"g":null,"f":"2026-09-20","fuenteF":"inferido"}]},
               "asist":{"A":{"tot":32,"lim":20,"faltas":[{"fecha":"2026-09-01"}]}},
               "horario":[{"c":"A","d":"","fuenteD":"inferido","i":"07:00","f":"09:00","a":"101"}]}""",
        )
        assertEquals(30.0, semestre.evals.getValue("A").single().w)
        assertEquals(1, semestre.asist.getValue("A").faltas.size)
        assertEquals(null, semestre.archivo)

        val plan = JsonApp.decodeFromString(
            PlanDoc.serializer(),
            """{"plan":[{"n":"2027-1S","c":["1000004","LE"]}],"sim":{"c":"","g":2.5},"snapshotsPapa":[]}""",
        )
        assertEquals(listOf("1000004", "LE"), plan.plan.single().c)

        val catalogo = JsonApp.decodeFromString(CatalogoDoc.serializer(), """{"custom":[],"pre":{"1000004":["1000001"]}}""")
        assertEquals(listOf("1000001"), catalogo.pre["1000004"])

        val config = JsonApp.decodeFromString(ConfigDoc.serializer(), """{"metaPapa":4.3,"maxCr":18,"notaSup":4,"cupo":205,"adic":0,"disp":0,"displayName":"x"}""")
        assertEquals(4.0, config.notaSup)
        assertEquals(null, config.ajusteCupo)
    }

    @Test fun `un documento vacío o incompleto toma los valores por defecto`() {
        assertEquals(SemestreDoc(), JsonApp.decodeFromString(SemestreDoc.serializer(), "{}"))
        assertEquals(PlanDoc(), JsonApp.decodeFromString(PlanDoc.serializer(), "{}"))
        assertEquals(ConfigDoc(), JsonApp.decodeFromString(ConfigDoc.serializer(), "{}"))
        assertTrue(EstadoApp().vacio())
    }
}
