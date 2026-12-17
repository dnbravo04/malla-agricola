package app.mallaagricola.domain

import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class LectorProgramaTest {
    private val hoy = LocalDate.of(2026, 9, 14)

    @Test fun `extrae nombre, peso y fecha en formato dd de mes`() =
        assertEquals(listOf(EvaluacionSugerida("Primer parcial", 25, "2026-10-08")), extraerEvaluaciones("Primer parcial 25% 08 de octubre", hoy))

    @Test fun `extrae fecha con año explícito`() =
        assertEquals("2026-11-05", extraerEvaluaciones("Segundo parcial: 25% - 5 de noviembre de 2026", hoy)[0].fecha)

    @Test fun `extrae fecha en formato dd-mm-yyyy`() =
        assertEquals(EvaluacionSugerida("Trabajo final", 30, "2026-12-15"), extraerEvaluaciones("Trabajo final - 30% - Fecha: 15/12/2026", hoy)[0])

    @Test fun `sin año explícito asume el año de hoy`() =
        assertEquals("2026-03-03", extraerEvaluaciones("Quiz 1: 10% - 3 de marzo", hoy)[0].fecha)

    @Test fun `sin fecha en el segmento no se inventa`() =
        assertEquals(EvaluacionSugerida("Quiz 1", 10, null), extraerEvaluaciones("Quiz 1: 10%", hoy)[0])

    @Test fun `sin nombre reconocible usa una palabra clave, y si no Evaluación`() {
        assertEquals("Examen", extraerEvaluaciones("20% para el examen sorpresa", hoy)[0].nombre)
        assertEquals("Evaluación", extraerEvaluaciones("20%", hoy)[0].nombre)
    }

    @Test fun `ignora líneas sin porcentaje y porcentajes fuera de rango`() {
        assertEquals(emptyList(), extraerEvaluaciones("La nota se compone de varias partes.\nSe evalúa la asistencia.", hoy))
        assertEquals(emptyList(), extraerEvaluaciones("0% de nada", hoy))
        assertEquals(emptyList(), extraerEvaluaciones("150% imposible", hoy))
    }

    @Test fun `procesa varias líneas de un programa real`() {
        val texto = "Parcial 1: 25% - 8 de octubre\nParcial 2: 25% - 5 de noviembre\nQuices: 20%\nExamen final: 30% - 11/12/2026"
        val r = extraerEvaluaciones(texto, hoy)
        assertEquals(4, r.size)
        assertEquals(100, r.sumOf { it.peso ?: 0 })
    }
}

class ExportadoresTest {
    private val catalogo = listOf(
        Asignatura(c = "A", n = "Biología general", cr = 3, k = Componente.FO, s = 1),
        Asignatura(c = "B", n = "Cálculo, integral y otras cosas", cr = 4, k = Componente.FO, s = 2),
        Asignatura(c = "C", n = "Inglés I", cr = 3, k = Componente.NIV, s = 0),
    )
    private val historial = mapOf(
        "A" to Registro(EstadoRegistro.aprobada, 4.3, "2026-1S"),
        "B" to Registro(EstadoRegistro.reprobada, 2.8, "2026-2S"),
        "C" to Registro(EstadoRegistro.aprobada, null, "2026-1S", validacion = true),
    )

    @Test fun `csv con encabezado y una fila por asignatura`() {
        val lineas = historialACsv(catalogo, historial).split("\n")
        assertEquals("Asignatura,Código,Créditos,Componente,Periodo,Estado,Nota", lineas[0])
        assertEquals(4, lineas.size)
    }

    @Test fun `csv escapa comas y muestra suf para una validación`() {
        val csv = historialACsv(catalogo, historial)
        assertTrue("\"Cálculo, integral y otras cosas\"" in csv)
        assertTrue("Inglés I,C,3,Nivelación,2026-1S,Aprobada,suf." in csv)
    }

    @Test fun `una reprobada que luego se aprobó sale en dos filas`() {
        val h = mapOf("B" to Registro(EstadoRegistro.aprobada, 3.6, "2027-1S", previos = listOf(Intento(EstadoRegistro.reprobada, 2.3, "2026-2S"))))
        val lineas = historialACsv(catalogo, h).split("\n")
        assertEquals(3, lineas.size)
        assertTrue("2026-2S,Reprobada,2.3" in lineas[1])
        assertTrue("2027-1S,Aprobada,3.6" in lineas[2])
    }

    @Test fun `markdown con encabezado, separador y filas`() {
        val lineas = historialAMarkdown(catalogo, historial).split("\n")
        assertEquals("| Asignatura | Código | Créditos | Componente | Periodo | Estado | Nota |", lineas[0])
        assertEquals("| --- | --- | --- | --- | --- | --- | --- |", lineas[1])
        assertEquals(5, lineas.size)
    }
}

class RespaldoJsonTest {
    private val estado = EstadoApp(
        config = ConfigDoc(metaPapa = 3.8, maxCr = 15),
        historial = mapOf("1000004" to Registro(EstadoRegistro.aprobada, 4.0, "2027-1S", previos = listOf(Intento(EstadoRegistro.reprobada, 2.3, "2026-2S")))),
        plan = PlanDoc(plan = listOf(SemestrePlan("2027-2S", listOf("1000005", "LE")))),
    )

    @Test fun `el JSON de respaldo ida y vuelta queda igual`() = assertEquals(estado, estadoDesdeJson(estado.aJson()))

    @Test fun `el JSON de respaldo trae las 5 secciones, con el historial sin envolver`() {
        val j = estado.aJson()
        for (s in listOf("config", "historial", "semestre", "plan", "catalogo")) assertTrue("\"$s\"" in j, s)
        assertTrue("\"1000004\"" in j && "\"est\"" !in j)
    }

    @Test fun `un JSON que no es un respaldo no se acepta (no debe vaciar los datos)`() {
        assertEquals(null, estadoDesdeJson("{\"hola\": 1}"))
        assertEquals(null, estadoDesdeJson("[1, 2]"))
        assertEquals(null, estadoDesdeJson("esto no es json"))
    }

    @Test fun `un respaldo de Firestore ida y vuelta queda igual`() = assertEquals(estado, estadoDesdeRespaldo(estado.aDatosRespaldo()))
}
