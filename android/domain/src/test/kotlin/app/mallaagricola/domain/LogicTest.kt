package app.mallaagricola.domain

import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

// Port de src/domain/logic.test.ts: un bloque por regla, mismos casos y mismos números.

private fun reg(
    e: EstadoRegistro,
    g: Double?,
    per: String = "2026-1S",
    validacion: Boolean? = null,
    sinDescuento: Boolean? = null,
    previos: List<Intento>? = null,
) = Registro(e, g, per, validacion, sinDescuento, previos)

private fun aprobada(g: Double?, per: String = "2026-1S", validacion: Boolean? = null) =
    reg(EstadoRegistro.aprobada, g, per, validacion)

private fun reprobada(g: Double, per: String = "2026-1S") = reg(EstadoRegistro.reprobada, g, per)
private fun curso(per: String = "2026-1S", previos: List<Intento>? = null) = reg(EstadoRegistro.curso, null, per, previos = previos)
private fun cancelada(per: String = "2026-1S", sinDescuento: Boolean? = null) =
    reg(EstadoRegistro.cancelada, null, per, sinDescuento = sinDescuento)

private fun intento(e: EstadoRegistro, g: Double?, per: String) = Intento(e, g, per)

private fun ev(w: Double?, g: Double?) = Evaluacion(n = "", w = w, g = g, f = "", fuenteF = Fuente.inferido)

private fun asig(c: String, cr: Int, k: Componente = Componente.FO, s: Int = 1, p: List<String> = emptyList()) =
    Asignatura(c = c, n = c, cr = cr, k = k, s = s, p = p)

private fun plan(n: String, vararg c: String) = SemestrePlan(n, c.toList())

private const val EPS = 1e-6

class Regla1PapaTest {
    private val catalogo = listOf(asig("A", 4), asig("B", 3))

    @Test fun `pondera por créditos`() {
        val h = mapOf("A" to aprobada(5.0), "B" to aprobada(3.0))
        assertEquals((4 * 5.0 + 3 * 3.0) / 7, papa(catalogo, h).papa!!, EPS)
    }

    @Test fun `una reprobada baja el promedio, no se ignora`() {
        val r = papa(catalogo, mapOf("A" to aprobada(5.0), "B" to reprobada(2.0)))
        assertEquals(7, r.creditos)
        assertEquals((4 * 5.0 + 3 * 2.0) / 7, r.papa!!, EPS)
    }
}

class Regla1IntentosTest {
    private val catalogo = listOf(asig("CAL", 4), asig("BIO", 3))
    private val reprobadaCal = reprobada(2.3, "2026-2S")

    private fun aprobadaDespues() = registrarIntento(reprobadaCal, intento(EstadoRegistro.aprobada, 4.0, "2027-1S"))!!

    @Test fun `registrarIntento pasa el intento cerrado de otro periodo a previos`() {
        assertEquals(
            Registro(EstadoRegistro.aprobada, 4.0, "2027-1S", previos = listOf(intento(EstadoRegistro.reprobada, 2.3, "2026-2S"))),
            aprobadaDespues(),
        )
    }

    @Test fun `en el mismo periodo corrige en su lugar (no duplica)`() {
        val r = registrarIntento(reprobadaCal, intento(EstadoRegistro.reprobada, 2.5, "2026-2S"))
        assertEquals(Registro(EstadoRegistro.reprobada, 2.5, "2026-2S"), r)
    }

    @Test fun `un intento en curso no se archiva, lo reemplaza la definitiva`() {
        val enCurso = registrarIntento(reprobadaCal, intento(EstadoRegistro.curso, null, "2027-1S"))
        assertEquals(1, enCurso?.previos?.size)
        val cerrada = registrarIntento(enCurso, intento(EstadoRegistro.aprobada, 3.5, "2027-1S"))
        assertEquals(1, cerrada?.previos?.size)
        assertEquals(EstadoRegistro.aprobada, cerrada?.e)
    }

    @Test fun `sin cursar borra el intento actual y recupera el anterior`() {
        val enCurso = registrarIntento(reprobadaCal, intento(EstadoRegistro.curso, null, "2027-1S"))
        assertEquals(reprobadaCal, registrarIntento(enCurso, null))
        assertNull(registrarIntento(reprobadaCal, null))
    }

    @Test fun `el PAPA cuenta la reprobada vieja y la aprobada nueva`() {
        val r = papa(catalogo, mapOf("CAL" to aprobadaDespues()))
        assertEquals(8, r.creditos)
        assertEquals((2.3 + 4.0) / 2, r.papa!!, EPS)
    }

    @Test fun `el promedio académico usa solo la última definitiva`() {
        val h = mapOf("CAL" to aprobadaDespues(), "BIO" to aprobada(3.0))
        assertEquals((4 * 4.0 + 3 * 3.0) / 7, promedioAcademico(catalogo, h).papa!!, EPS)
    }

    @Test fun `con la repetición en curso, el promedio académico conserva la última definitiva`() {
        val enCurso = registrarIntento(reprobadaCal, intento(EstadoRegistro.curso, null, "2027-1S"))!!
        assertEquals(2.3, promedioAcademico(catalogo, mapOf("CAL" to enCurso)).papa!!, EPS)
    }

    @Test fun `filasHistorial da una fila por intento, en orden de periodo`() {
        val h = mapOf("CAL" to aprobadaDespues(), "BIO" to aprobada(3.0))
        val filas = filasHistorial(catalogo, h).map { Triple(it.asignatura.c, it.intento.per, it.actual) }
        assertEquals(
            listOf(Triple("BIO", "2026-1S", true), Triple("CAL", "2026-2S", false), Triple("CAL", "2027-1S", true)),
            filas,
        )
    }
}

class AvisoPapaTest {
    @Test fun `alertaPapa`() {
        val casos = listOf(
            Triple(3.5, 3.6, null),
            Triple(3.4, 3.2, null), // el proyectado solo avisa si baja de 3.0
            Triple(3.4, 2.9, AlertaPapa.advertencia),
            Triple(3.1, null, AlertaPapa.advertencia),
            Triple(3.1, 2.9, AlertaPapa.advertencia),
            Triple(2.95, 3.8, AlertaPapa.grave), // el real manda aunque el proyectado sea bueno
            Triple(2.55, null, AlertaPapa.grave),
            Triple(null, 2.5, AlertaPapa.advertencia),
            Triple(null, null, null),
        )
        for ((real, proy, esperado) in casos) assertEquals(esperado, alertaPapa(real, proy), "alertaPapa($real, $proy)")
    }
}

class Regla2ValidacionesTest {
    private val catalogo = listOf(asig("ING", 3, Componente.NIV, 0), asig("B", 4))

    @Test fun `excluye la validada del numerador y del denominador`() {
        val r = papa(catalogo, mapOf("ING" to aprobada(null, validacion = true), "B" to aprobada(4.0)))
        assertEquals(4, r.creditos)
        assertEquals(4.0, r.papa!!, 0.0)
    }

    @Test fun `una validación por examen con nota sí entra al PAPA (art 29)`() {
        val r = papa(catalogo, mapOf("ING" to aprobada(4.5, validacion = true), "B" to aprobada(4.0)))
        assertEquals(7, r.creditos)
    }
}

class Regla3EnCursoTest {
    private val catalogo = listOf(asig("A", 4), asig("B", 3))
    private val historial = mapOf("A" to aprobada(4.0), "B" to curso())

    @Test fun `el PAPA real ignora lo que está en curso`() {
        val r = papa(catalogo, historial)
        assertEquals(4, r.creditos)
        assertEquals(4.0, r.papa!!, 0.0)
    }

    @Test fun `el PAPA proyectado usa el promedio de lo evaluado de lo que está en curso`() {
        val r = papa(catalogo, historial, mapOf("B" to 3.5))
        assertEquals(7, r.creditos)
        assertEquals((4 * 4.0 + 3 * 3.5) / 7, r.papa!!, EPS)
    }
}

class Regla4NivelacionTest {
    private val catalogo = listOf(asig("NIV1", 4, Componente.NIV, 0), asig("B", 4))
    private val historial = mapOf("NIV1" to aprobada(2.8), "B" to aprobada(4.0))

    @Test fun `creditosAprobadosDelPlan (180) excluye nivelación`() =
        assertEquals(4, creditosAprobadosDelPlan(catalogo, historial))

    @Test fun `creditosTotalesEstudiante (196) incluye nivelación`() =
        assertEquals(8, creditosTotalesEstudiante(catalogo, historial))

    @Test fun `el PAPA sí incluye la nota de nivelación`() {
        val r = papa(catalogo, historial)
        assertEquals(8, r.creditos)
        assertEquals((4 * 2.8 + 4 * 4.0) / 8, r.papa!!, EPS)
    }
}

class Regla5AprobacionTest {
    @Test fun `estaAprobada`() {
        for ((nota, esperado) in listOf(3.0 to true, 5.0 to true, 2.9 to false, 0.0 to false)) {
            assertEquals(esperado, estaAprobada(nota), "estaAprobada($nota)")
        }
    }
}

class Regla6ProyeccionTest {
    @Test fun `con todo calificado da la nota final y no pide nada más`() {
        val p = proyeccion(listOf(ev(50.0, 4.0), ev(50.0, 3.0)), 4.3)
        assertEquals(3.5, p.notaFinal!!, EPS)
        assertNull(p.notaRequerida3)
        assertNull(p.notaRequeridaMeta)
    }

    @Test fun `con evaluaciones pendientes calcula la nota que falta para 3_0`() {
        val p = proyeccion(listOf(ev(50.0, 4.0), ev(50.0, null)), 4.3)
        assertEquals(50.0, p.pesoRestante, 0.0)
        // la definitiva redondeada llega a 3.0 desde 2.95 exacto (art. 30)
        assertEquals((2.95 * 100 - 200) / 50, p.notaRequerida3!!, EPS)
        assertEquals(ClaseNecesidad.pendiente, claseNecesidad(p.notaRequerida3))
    }

    @Test fun `si la nota requerida da más de 5, ya no alcanza`() {
        val p = proyeccion(listOf(ev(90.0, 0.5), ev(10.0, null)), 4.3)
        assertTrue(p.notaRequerida3!! > 5)
        assertEquals(ClaseNecesidad.no_alcanza, claseNecesidad(p.notaRequerida3))
    }

    @Test fun `si la nota requerida da 0 o menos, ya está asegurado`() {
        val p = proyeccion(listOf(ev(90.0, 5.0), ev(10.0, null)), 4.3)
        assertTrue(p.notaRequerida3!! <= 0)
        assertEquals(ClaseNecesidad.asegurado, claseNecesidad(p.notaRequerida3))
    }
}

class RedondeoTest {
    @Test fun `redondearNota`() {
        val casos = listOf(4.25 to 4.3, 2.28 to 2.3, 2.94 to 2.9, 2.95 to 3.0, 4.349 to 4.3, 3.0 to 3.0)
        for ((n, esperado) in casos) assertEquals(esperado, redondearNota(n), 0.0, "redondearNota($n)")
    }

    @Test fun `2_95 exacto ya aprueba, 2_94 no`() {
        assertTrue(estaAprobada(2.95))
        assertFalse(estaAprobada(2.94))
    }

    @Test fun `minimoExacto es el exacto más bajo que redondea al objetivo`() {
        assertEquals(2.95, minimoExacto(3.0), 1e-9)
        assertEquals(4.45, minimoExacto(4.5), 1e-9)
    }

    @Test fun `Principios de química, bastaba 4_35 en el 20 por ciento restante`() {
        // 80% calificado con 2.6 de promedio → 2.08 asegurados; 2.95 − 2.08 = 0.87 → 0.87/0.2 = 4.35
        val p = proyeccion(listOf(ev(40.0, 2.6), ev(40.0, 2.6), ev(20.0, null)), 4.0)
        assertEquals(4.35, p.notaRequerida3!!, EPS)
    }

    @Test fun `el PAPA proyectado usa la nota redondeada`() {
        val r = notasProyectadas(listOf(asig("A", 3)), mapOf("A" to curso()), mapOf("A" to listOf(ev(50.0, 4.0), ev(50.0, 4.5))))
        assertEquals(4.3, r.getValue("A"), 0.0)
    }
}

class Regla7PesosTest {
    @Test fun `detecta cuando no suman 100`() = assertFalse(pesosValidos(listOf(ev(50.0, null), ev(30.0, null))))

    @Test fun `reconoce cuando sí suman 100`() = assertTrue(pesosValidos(listOf(ev(60.0, null), ev(40.0, null))))

    @Test fun `trata un peso sin definir como 0, no como error`() =
        assertTrue(pesosValidos(listOf(ev(null, null), ev(100.0, null))))
}

class Regla8EstadoTest {
    private val catalogo = listOf(
        asig("A", 3),
        asig("B", 3, s = 2, p = listOf("A")),
        Asignatura(c = "TALLER", n = "Taller", cr = 3, k = Componente.DO, s = 8, minCr = 100),
    )

    @Test fun `si hay registro, ese es el estado`() =
        assertEquals(EstadoAsignatura.curso, estadoAsignatura(catalogo[0], mapOf("A" to curso()), catalogo, emptyMap()))

    @Test fun `disponible cuando todos los prerrequisitos están aprobados`() =
        assertEquals(EstadoAsignatura.disponible, estadoAsignatura(catalogo[1], mapOf("A" to aprobada(4.0)), catalogo, emptyMap()))

    @Test fun `bloqueada cuando falta un prerrequisito`() =
        assertEquals(EstadoAsignatura.bloqueada, estadoAsignatura(catalogo[1], emptyMap(), catalogo, emptyMap()))

    @Test fun `bloqueada por créditos mínimos aunque no tenga prerrequisitos de asignatura`() =
        assertEquals(EstadoAsignatura.bloqueada, estadoAsignatura(catalogo[2], mapOf("A" to aprobada(4.0)), catalogo, emptyMap()))

    @Test fun `disponible una vez se alcanza el mínimo de créditos`() {
        val grande = listOf(asig("A", 100), catalogo[2])
        assertEquals(EstadoAsignatura.disponible, estadoAsignatura(catalogo[2], mapOf("A" to aprobada(4.0)), grande, emptyMap()))
    }
}

class Regla9AsistenciaTest {
    @Test fun `faltasMaximas = floor(sesiones por tope sobre 100)`() {
        assertEquals(7, faltasMaximas(48, 15))
        assertEquals(6, faltasMaximas(32, 20))
    }

    @Test fun `pasarse del tope pierde la asignatura (nota final 0_0)`() = assertTrue(perdidoPorFaltas(8, 7))

    @Test fun `estar justo en el tope no la pierde`() = assertFalse(perdidoPorFaltas(7, 7))
}

class CerrarSemestreTest {
    @Test fun `propone la definitiva redondeada si los pesos suman 100`() {
        assertEquals(2.3, notaPropuesta(listOf(ev(40.0, 2.0), ev(40.0, 2.5), ev(20.0, 2.5)))!!, 0.0) // 2.3 exacto
        assertEquals(4.3, notaPropuesta(listOf(ev(50.0, 4.0), ev(50.0, 4.5)))!!, 0.0) // 4.25 → 4.3
    }

    @Test fun `propone 0_0 si se pasó del tope de faltas (art 32)`() {
        val faltas = listOf(Falta(""), Falta(""), Falta(""))
        assertEquals(0.0, notaPropuesta(listOf(ev(100.0, 5.0)), Asistencia(tot = 10, lim = 20, faltas = faltas))!!, 0.0)
    }

    @Test fun `sin pesos completos no propone nada`() = assertNull(notaPropuesta(listOf(ev(50.0, 4.0))))

    @Test fun `registra la definitiva y archiva lo del semestre por periodo`() {
        val previo = intento(EstadoRegistro.reprobada, 2.3, "2026-2S")
        val historial = mapOf(
            "CAL" to reg(EstadoRegistro.curso, null, "2027-1S", previos = listOf(previo)),
            "QUI" to curso("2027-1S"),
        )
        val semestre = SemestreDoc(
            evals = mapOf("CAL" to listOf(ev(100.0, 3.6)), "QUI" to listOf(ev(100.0, 4.0))),
            asist = mapOf("CAL" to Asistencia(tot = 32, lim = 20)),
            horario = listOf(
                BloqueHorario(c = "CAL", d = "Lunes", i = "07:00", f = "09:00"),
                BloqueHorario(c = "QUI", d = "Martes", i = "07:00", f = "09:00"),
            ),
        )
        val (h, s) = cerrarSemestre(historial, semestre, "2027-1S", listOf(CierreAsignatura("CAL", 3.64)))
        assertEquals(Registro(EstadoRegistro.aprobada, 3.6, "2027-1S", previos = listOf(previo)), h["CAL"])
        assertEquals(EstadoRegistro.curso, h.getValue("QUI").e) // no se cerró
        assertEquals(mapOf("QUI" to listOf(ev(100.0, 4.0))), s.evals)
        assertEquals(emptyMap(), s.asist)
        assertEquals(listOf("QUI"), s.horario.map { it.c })
        assertEquals(listOf(ev(100.0, 3.6)), s.archivo!!.getValue("2027-1S").getValue("CAL").evals)
        assertEquals(1, s.archivo!!.getValue("2027-1S").getValue("CAL").horario.size)
    }

    @Test fun `una definitiva bajo 2_95 queda reprobada`() {
        val (h, _) = cerrarSemestre(mapOf("A" to curso()), SemestreDoc(), "2026-2S", listOf(CierreAsignatura("A", 2.28)))
        assertEquals(Registro(EstadoRegistro.reprobada, 2.3, "2026-2S"), h["A"])
    }
}

class Regla10CupoTest {
    @Test fun `sin nada cursado, cupo 196 y margen 0`() =
        assertEquals(ResumenCupo(cupo = 196, adicional = 0, consumidos = 0, porInscribir = 196, margen = 0, ajuste = 0), resumenCupo(BASE, emptyMap()))

    @Test fun `el adicional se gana a 2 por crédito aprobado, con tope de 80`() {
        val muchos = BASE.filter { it.s in 1..6 }.associate { it.c to aprobada(4.0) }
        assertEquals(80, resumenCupo(BASE, muchos).adicional)
        assertEquals(6, resumenCupo(BASE, mapOf("2016635" to aprobada(4.0))).adicional)
    }

    @Test fun `el margen es adicional ganado menos créditos perdidos`() {
        val h = mapOf(
            "2016635" to aprobada(4.0), // 3 cr → adicional 6
            "1000009" to curso(), // en curso: consume y deja de estar por inscribir
            "1000024" to reprobada(2.0), // 3 cr perdidos
        )
        val r = resumenCupo(BASE, h)
        assertEquals(6, r.adicional)
        assertEquals(6 - 3, r.margen)
    }

    @Test fun `cuenta los intentos fallidos aunque después se aprueben`() {
        val h = mapOf("1000024" to reg(EstadoRegistro.aprobada, 3.5, "2027-1S", previos = listOf(intento(EstadoRegistro.reprobada, 2.3, "2026-2S"))))
        assertEquals(6 - 3, resumenCupo(BASE, h).margen)
    }

    @Test fun `el ajuste manual se suma al margen (calibración con el SIA)`() {
        val h = mapOf("1000024" to reprobada(2.0))
        assertEquals(-3, resumenCupo(BASE, h).margen)
        val r = resumenCupo(BASE, h, 5)
        assertEquals(2, r.margen)
        assertEquals(5, r.ajuste)
    }

    @Test fun `una cancelada sin descuento (art 16) no consume cupo`() {
        val con = resumenCupo(BASE, mapOf("1000024" to cancelada()))
        val sin = resumenCupo(BASE, mapOf("1000024" to cancelada(sinDescuento = true)))
        assertEquals(-3, con.margen)
        assertEquals(0, sin.margen)
    }

    @Test fun `los datos reales, Mat básicas 2_8 (una sola oportunidad) y Cálculo y Química 2_3`() {
        val real = mapOf(
            "1000001" to reprobada(2.8, "2026-1S"),
            "1000004" to reprobada(2.3, "2026-2S"),
            "1000024" to reprobada(2.3, "2026-2S"),
        )
        val r = resumenCupo(BASE, real)
        assertEquals(11, r.consumidos)
        // Matemáticas básicas no se repite: sus 4 créditos dejan de estar por inscribir; se pierden los 7 de Cálculo y Química
        assertEquals(r.adicional - 7, r.margen)
    }
}

class Regla11TipologiaTest {
    private val catalogo = listOf(
        asig("FO1", 4),
        asig("DO1", 3, Componente.DO),
        asig("DO2", 3, Componente.DO, 2),
    )
    private val historial = mapOf("FO1" to aprobada(4.0), "DO1" to curso())
    private val plan = listOf(plan("2027-1S", "DO2", "LE"))

    @Test fun `cuenta aprobados, en curso y planeados por separado`() {
        val r = creditosPorTipologia(catalogo, historial, plan)
        assertEquals(4, r.getValue(Componente.FO).aprobados)
        assertEquals(3, r.getValue(Componente.DO).enCurso)
        assertEquals(3, r.getValue(Componente.DO).planeados)
        assertEquals(3, r.getValue(Componente.LE).planeados) // 'LE' en el plan son 3 créditos de cupo sin asignatura definida
    }
}

class Regla12PlaneacionTest {
    private val catalogo = listOf(asig("A", 4), asig("B", 4, s = 2, p = listOf("A")))

    @Test fun `B es válida en el periodo 1 si A está planeada en el periodo 0`() {
        val p = listOf(plan("P0", "A"), plan("P1", "B"))
        assertTrue(cumplePrerrequisitosEnPeriodo("B", catalogo, emptyMap(), p, 1, emptyMap()))
    }

    @Test fun `B NO es válida si va antes que A en el plan`() {
        val p = listOf(plan("P0", "B"), plan("P1", "A"))
        assertFalse(cumplePrerrequisitosEnPeriodo("B", catalogo, emptyMap(), p, 0, emptyMap()))
    }

    @Test fun `aprobadoHastaPeriodo incluye lo real (aprobado o en curso) más lo planeado antes`() {
        val p = listOf(plan("P0"), plan("P1", "B"))
        assertTrue("A" in aprobadoHastaPeriodo(p, mapOf("A" to curso()), 1))
    }

    @Test fun `validarPlan marca el periodo que se pasa del tope de créditos`() {
        val p = listOf(plan("P0", "A", "B"))
        // B necesita A, que no está aprobada ni antes en el plan: además de excederse, B queda inválida
        val resultado = validarPlan(p, catalogo, emptyMap(), emptyMap(), 6).first()
        assertEquals(8, resultado.creditos)
        assertTrue(resultado.excedeTope)
        assertEquals(listOf("B"), resultado.invalidos)
    }

    @Test fun `avisa si un periodo con algo inscrito queda bajo 10 créditos (art 10)`() {
        val p = listOf(plan("P0", "A"), plan("P1"), plan("P2", "LE", "LE", "LE", "LE"))
        assertEquals(listOf(true, false, false), validarPlan(p, catalogo, emptyMap(), emptyMap(), 18).map { it.bajoMinimo })
    }

    @Test fun `creditosAcumuladosHastaPeriodo suma aprobados + en curso + lo planeado antes`() {
        val p = listOf(plan("P0", "B"), plan("P1"))
        assertEquals(8, creditosAcumuladosHastaPeriodo(catalogo, mapOf("A" to aprobada(4.0)), p, 1))
    }
}

class RutaCriticaTest {
    // A <- B <- C (B necesita A, C necesita B)
    private val catalogo = listOf(asig("A", 3), asig("B", 3, s = 2, p = listOf("A")), asig("C", 3, s = 3, p = listOf("B")))

    @Test fun `ancestros trae los prerrequisitos directos e indirectos`() =
        assertEquals(setOf("B", "A"), ancestros("C", catalogo, emptyMap()))

    @Test fun `descendientes trae todo lo que depende de una asignatura`() =
        assertEquals(setOf("B", "C"), descendientes("A", catalogo, emptyMap()))

    @Test fun `profundidad cuenta los niveles de la cadena más larga detrás`() {
        assertEquals(2, profundidad("A", catalogo, emptyMap()))
        assertEquals(1, profundidad("B", catalogo, emptyMap()))
        assertEquals(0, profundidad("C", catalogo, emptyMap()))
    }
}

class FechasTest {
    private val hoy = LocalDate.of(2026, 9, 12)

    @Test fun `cuenta los días hacia adelante`() = assertEquals(8, diasHasta("2026-09-20", hoy))

    @Test fun `da negativo si ya pasó`() = assertEquals(-2, diasHasta("2026-09-10", hoy))

    @Test fun `sin fecha, no hay dato`() = assertNull(diasHasta("", hoy))

    @Test fun `proximaEvaluacion, la más cercana sin calificar, de hoy en adelante`() {
        val catalogo = listOf(Asignatura(c = "A", n = "Cálculo", cr = 4, k = Componente.FO, s = 1))
        val evals = mapOf(
            "A" to listOf(
                Evaluacion("P1", 30.0, 3.0, "2026-09-13", Fuente.confirmado),
                Evaluacion("P2", 30.0, null, "2026-09-10", Fuente.confirmado),
                Evaluacion("P3", 40.0, null, "2026-09-20", Fuente.confirmado),
            ),
        )
        assertEquals(ProximaEvaluacion(8, "P3 de Cálculo"), proximaEvaluacion(catalogo, mapOf("A" to curso()), evals, hoy))
        assertNull(proximaEvaluacion(catalogo, emptyMap(), evals, hoy))
    }
}

class NombresPeriodoTest {
    @Test fun `avanzarPeriodo pasa de 1S a 2S y de 2S al año siguiente`() {
        assertEquals("2026-2S", avanzarPeriodo("2026-1S"))
        assertEquals("2027-1S", avanzarPeriodo("2026-2S"))
    }

    @Test fun `siguienteNombrePeriodo usa el historial si el plan está vacío`() =
        assertEquals("2027-1S", siguienteNombrePeriodo(emptyList(), mapOf("A" to aprobada(4.0, "2026-2S"))))

    @Test fun `siguienteNombrePeriodo usa el último periodo del plan si ya tiene algo`() =
        assertEquals("2027-2S", siguienteNombrePeriodo(listOf(plan("2027-1S")), emptyMap()))

    @Test fun `periodoMasReciente mira también los intentos previos`() {
        assertEquals("", periodoMasReciente(emptyMap()))
        val h = mapOf(
            "A" to aprobada(4.0, "2026-1S"),
            "B" to curso("", previos = listOf(intento(EstadoRegistro.reprobada, 2.3, "2026-2S"))),
        )
        assertEquals("2026-2S", periodoMasReciente(h))
    }
}

class AutoPlanTest {
    @Test fun `cada periodo generado cumple prerrequisitos y no se pasa del tope`() {
        val plan = autoPlan(BASE, emptyMap(), emptyMap(), 18)
        assertTrue(plan.isNotEmpty())
        for (periodo in validarPlan(plan, BASE, emptyMap(), emptyMap(), 18)) {
            assertEquals(emptyList(), periodo.invalidos)
            assertFalse(periodo.excedeTope)
        }
    }

    @Test fun `alcanza los 180 créditos del plan (sin contar nivelación)`() {
        val plan = autoPlan(BASE, emptyMap(), emptyMap(), 18)
        val total = plan.sumOf { sem -> sem.c.sumOf { c -> if (c == "LE") 3 else (BASE.find { it.c == c }?.cr ?: 0) } }
        assertTrue(total >= 180)
    }

    @Test fun `respeta lo ya aprobado, no vuelve a poner una asignatura aprobada`() {
        val plan = autoPlan(BASE, mapOf("2016635" to aprobada(4.0)), emptyMap(), 18)
        assertFalse(plan.any { "2016635" in it.c })
    }

    @Test fun `EXIGIDOS LE sigue siendo 36 (el autollenar asume ese número)`() =
        assertEquals(36, EXIGIDOS.getValue(Componente.LE))
}

class ReprobadasSeRepitenTest {
    private val catalogo = listOf(
        asig("NIV1", 4, Componente.NIV, 0),
        asig("A", 4),
        asig("B", 3),
        asig("C", 3),
        asig("D", 3),
    )
    private val historial = mapOf(
        "NIV1" to reprobada(2.8),
        "A" to reprobada(2.3),
        "B" to cancelada(),
        "C" to aprobada(4.0),
        "D" to curso(),
    )

    @Test fun `sePuedePlanear, sin registro, reprobada o cancelada sí, aprobada o en curso no`() {
        assertTrue(sePuedePlanear(null))
        assertTrue(sePuedePlanear(historial["A"]))
        assertTrue(sePuedePlanear(historial["B"]))
        assertFalse(sePuedePlanear(historial["C"]))
        assertFalse(sePuedePlanear(historial["D"]))
    }

    @Test fun `candidatas incluye las reprobadas y canceladas, nivelación reprobada incluida`() {
        val codigos = candidatasParaPeriodo(catalogo, historial, listOf(plan("P0")), 0, emptyMap()).map { it.c }.sorted()
        assertEquals(listOf("A", "B", "NIV1"), codigos)
    }

    @Test fun `una nivelación nunca cursada no se propone (no es del plan de 180)`() {
        val codigos = candidatasParaPeriodo(catalogo, emptyMap(), listOf(plan("P0")), 0, emptyMap()).map { it.c }
        assertFalse("NIV1" in codigos)
    }

    @Test fun `creditosPorTipologia cuenta la reprobada planeada`() {
        val r = creditosPorTipologia(catalogo, historial, listOf(plan("P0", "A", "C")))
        assertEquals(4, r.getValue(Componente.FO).planeados) // A sí (se repite), C no (ya aprobada)
    }

    @Test fun `autoPlan vuelve a meter las reprobadas del usuario`() {
        val real = mapOf(
            "1000001" to reprobada(2.8, "2026-1S"),
            "1000004" to reprobada(2.3, "2026-2S"),
            "1000024" to reprobada(2.3, "2026-2S"),
        )
        val plan = autoPlan(BASE, real, emptyMap(), 18)
        val codigos = plan.flatMap { it.c }
        assertFalse("1000001" in codigos) // una sola oportunidad
        assertTrue("1000004" in plan[0].c) // y no bloquea Cálculo: va en el primer periodo
        assertTrue("1000024" in codigos)
    }

    @Test fun `una de una sola oportunidad ya reprobada no se vuelve a planear ni bloquea lo que la pide`() {
        val mb = BASE.first { it.c == "1000001" }
        val calculo = BASE.first { it.c == "1000004" }
        val h = mapOf("1000001" to reprobada(2.8))
        assertFalse(sePuedePlanear(h["1000001"], mb))
        assertEquals(EstadoAsignatura.disponible, estadoAsignatura(calculo, h, BASE, emptyMap()))
        assertEquals(0, creditosPorTipologia(BASE, h, listOf(plan("P", "1000001"))).getValue(Componente.NIV).planeados)
    }

    @Test fun `la nivelación planeada no cuenta para los créditos acumulados del plan`() =
        assertEquals(4, creditosAcumuladosHastaPeriodo(catalogo, emptyMap(), listOf(plan("P0", "NIV1", "A")), 1))
}

class PapaFinalTest {
    private val catalogo = listOf(asig("A", 4), asig("B", 4, s = 2), asig("C", 3, s = 3))
    private val historial = mapOf("A" to aprobada(5.0), "B" to curso())
    private val plan = listOf(plan("P", "C"))
    private val evaluaciones = mapOf("B" to listOf(ev(100.0, 3.0)))

    @Test fun `combina lo real, lo en curso (promedio evaluado) y lo planeado (a notaSup)`() {
        val r = papaFinal(catalogo, historial, plan, 4.5, evaluaciones)
        assertEquals((4 * 5.0 + 4 * 3.0 + 3 * 4.5) / 11, r!!, EPS)
    }

    @Test fun `el escenario perder B (en curso) la repite sin mutar el historial`() {
        val r = papaFinal(catalogo, historial, plan, 4.5, evaluaciones, mapOf("B" to 2.0), listOf("B"))
        // B cuenta con la nota simulada (2.0) Y se repite a notaSup (4.5), más A y C igual que arriba
        assertEquals((4 * 5.0 + 4 * 2.0 + 3 * 4.5 + 4 * 4.5) / (4 + 4 + 3 + 4), r!!, EPS)
        assertEquals(curso(), historial["B"])
    }

    @Test fun `simular una reprobada que se repite en el plan no cambia su definitiva vieja`() {
        val h = mapOf("A" to reprobada(2.3))
        val p = listOf(plan("P", "A"))
        // la vieja (2.3) se queda; el intento planeado toma la nota simulada (2.0)
        assertEquals((2.3 + 2.0) / 2, papaFinal(catalogo, h, p, 4.5, emptyMap(), mapOf("A" to 2.0))!!, EPS)
    }
}

class EscenarioReprobarTest {
    private val catalogo = listOf(asig("A", 4), asig("B", 3))

    @Test fun `compara PAPA y margen de cupo y no muta el historial`() {
        val h = mapOf("A" to aprobada(4.0, "2026-1S"), "B" to curso("2026-2S"))
        val r = escenarioReprobarEnCurso(catalogo, h, emptyList(), 4.0, mapOf("B" to listOf(ev(100.0, 4.0))), 2.0)
        assertEquals(listOf("B"), r.codigos)
        assertEquals(3, r.creditos)
        assertEquals(4.0, r.papaReal!!, 0.0)
        assertEquals((4 * 4.0 + 3 * 2.0) / 7, r.papaRealSiReprueba!!, EPS)
        // base: B con lo evaluado (4.0); si reprueba: B(2.0) + su repetición a notaSup (4.0)
        assertEquals(4.0, r.papaFinal!!, EPS)
        assertEquals((4 * 4.0 + 3 * 2.0 + 3 * 4.0) / 10, r.papaFinalSiReprueba!!, EPS)
        assertEquals(EstadoRegistro.curso, h.getValue("B").e)
    }

    @Test fun `reprobar lo que cursas te quita margen de cupo, hay que volver a inscribirlo`() {
        val r = escenarioReprobarEnCurso(BASE, mapOf("1000004" to curso()), emptyList(), 4.0, emptyMap(), 2.0)
        assertEquals(r.margen - 4, r.margenSiReprueba)
    }

    @Test fun `una de una sola oportunidad no se vuelve a inscribir (no quita margen)`() {
        val r = escenarioReprobarEnCurso(BASE, mapOf("1000001" to curso()), emptyList(), 4.0, emptyMap(), 2.0)
        assertEquals(r.margen, r.margenSiReprueba)
    }

    @Test fun `sin nada en curso no cambia nada`() {
        val r = escenarioReprobarEnCurso(catalogo, mapOf("A" to aprobada(4.0)), emptyList(), 4.0, emptyMap(), 2.0)
        assertEquals(emptyList(), r.codigos)
        assertEquals(r.papaReal, r.papaRealSiReprueba)
        assertEquals(r.margen, r.margenSiReprueba)
    }
}

class PuntosGraficaPapaTest {
    @Test fun `un punto real por periodo cerrado, uno proyectado por lo en curso, uno por cada periodo del plan`() {
        val catalogo = listOf(asig("A", 4), asig("B", 4, s = 2), asig("C", 3, s = 3), asig("D", 3, s = 4))
        val h = mapOf("A" to aprobada(4.0, "2026-1S"), "B" to aprobada(3.0, "2026-1S"), "C" to curso("2026-2S"))
        val puntos = puntosGraficaPapa(catalogo, h, listOf(plan("2027-1S", "D")), 4.0, mapOf("C" to listOf(ev(100.0, 2.0))))
        assertEquals(3, puntos.size)
        assertEquals(PuntoPapa("2026-1S", (4 * 4.0 + 4 * 3.0) / 8, true), puntos[0])
        assertFalse(puntos[1].real)
        assertEquals("2026-2S", puntos[1].n)
        assertEquals((28 + 3 * 2.0) / 11, puntos[1].v, EPS)
        assertEquals("2027-1S", puntos[2].n)
        assertEquals((34 + 3 * 4.0) / 14, puntos[2].v, EPS)
        assertFalse(puntos[2].real)
    }

    @Test fun `un periodo con materias cerradas y en curso da un solo punto (proyectado)`() {
        val catalogo = listOf(asig("A", 3), asig("B", 3), asig("C", 3))
        val h = mapOf("A" to aprobada(4.0, "2026-1S"), "B" to reprobada(2.0, "2026-2S"), "C" to curso("2026-2S"))
        val puntos = puntosGraficaPapa(catalogo, h, emptyList(), 4.0)
        assertEquals(listOf("2026-1S" to true, "2026-2S" to false), puntos.map { it.n to it.real })
        assertEquals((4 + 2 + 4) / 3.0, puntos[1].v, EPS)
    }
}

class PrerrequisitosFuenteTest {
    private val asignatura = asig("X", 3, p = listOf("A"))
    private val custom = asignatura.copy(c = "Y", custom = true)

    @Test fun `sin override, usa el prerrequisito del catálogo`() {
        assertEquals(listOf("A"), prerrequisitos(asignatura, emptyMap()))
        assertEquals(FuentePrerrequisito.norma, fuentePrerrequisitos(asignatura, emptyMap()))
        assertEquals(FuentePrerrequisito.inferido, fuentePrerrequisitos(custom, emptyMap()))
    }

    @Test fun `con override del usuario, lo reemplaza y queda como SIA`() {
        val overrides = mapOf("X" to listOf("Z"), "Y" to emptyList())
        assertEquals(listOf("Z"), prerrequisitos(asignatura, overrides))
        assertEquals(FuentePrerrequisito.sia, fuentePrerrequisitos(asignatura, overrides))
        assertEquals(FuentePrerrequisito.sia, fuentePrerrequisitos(custom, overrides))
    }

    @Test fun `A o B se cumple con cualquiera de las dos`() {
        assertTrue(cumpleRequisitos(listOf("A|B")) { it == "B" })
        assertFalse(cumpleRequisitos(listOf("A|B", "C")) { it == "B" })
    }

    @Test fun `el grafo de dependencias ve las dos alternativas`() {
        val cat = listOf(asig("A", 3), asig("B", 3), asig("O", 3, Componente.FOpt, 2, listOf("A|B")))
        assertEquals(setOf("O"), descendientes("B", cat, emptyMap()))
        assertEquals(EstadoAsignatura.disponible, estadoAsignatura(cat[2], mapOf("A" to aprobada(4.0)), cat, emptyMap()))
    }
}

class UmbralDisciplinarYNivelacionTest {
    private val cat = listOf(
        asig("NIV", 4, Componente.NIV, 0),
        asig("CAL", 4, p = listOf("NIV")),
        asig("D1", 30, Componente.DO),
        asig("F1", 30),
        Asignatura(c = "ELE", n = "Electrotecnia", cr = 3, k = Componente.DO, s = 9, minCrDisciplinar = 40),
    )

    @Test fun `Electrotecnia pide 40 créditos disciplinares, los de fundamentación no cuentan`() {
        assertEquals(EstadoAsignatura.bloqueada, estadoAsignatura(cat[4], mapOf("D1" to aprobada(4.0), "F1" to aprobada(4.0)), cat, emptyMap()))
        assertEquals(30, creditosDisciplinaresAprobados(cat, mapOf("D1" to aprobada(4.0))))
    }

    @Test fun `en el plan, lo disciplinar planeado antes cuenta para el umbral`() {
        val conD2 = cat + asig("D2", 10, Componente.DO, 2)
        val p = listOf(plan("P0", "D2"), plan("P1", "ELE"))
        val h = mapOf("D1" to aprobada(4.0))
        val r = creditosAsumidosHastaPeriodo(conD2, h, p, 1)
        assertEquals(40, r.plan)
        assertEquals(40, r.disciplinar)
        assertTrue(cumplePrerrequisitosEnPeriodo("ELE", conD2, h, p, 1, emptyMap()))
    }

    @Test fun `la nivelación no asignada (sin registro) no se exige, la reprobada sí`() {
        assertEquals(EstadoAsignatura.disponible, estadoAsignatura(cat[1], emptyMap(), cat, emptyMap()))
        val h = mapOf("NIV" to reprobada(2.8))
        assertFalse(cumplePrerrequisitosEnPeriodo("CAL", cat, h, listOf(plan("P0", "CAL")), 0, emptyMap()))
        assertTrue(cumplePrerrequisitosEnPeriodo("CAL", cat, h, listOf(plan("P0", "NIV"), plan("P1", "CAL")), 1, emptyMap()))
    }
}

class CatalogoTest {
    @Test fun `el catálogo generado tiene las 48 asignaturas y los créditos exigidos suman 196`() {
        assertEquals(48, BASE.size)
        assertEquals(196, EXIGIDOS.values.sum())
        assertNotNull(porCodigo(BASE, "1000001"))
        assertTrue(porCodigo(BASE, "1000001")!!.unicaVez == true)
    }
}

/** Lo que mostraba el SIA el 17-dic-2026: 12 aprobados del plan + 12 de nivelación, 11 inscritos, cupo 205, adicionales 48, disponibles 37. */
class Regla10ContrasteSiaTest {
    private val sia = mapOf(
        "2016635" to aprobada(4.8), "2015711" to aprobada(3.6), "1000009" to aprobada(4.3), "2015734" to aprobada(4.8),
        "1000044" to aprobada(null, validacion = true), "1000045" to aprobada(null, validacion = true),
        "1000046" to aprobada(null, validacion = true), "1000047" to aprobada(null, validacion = true),
        "1000001" to reprobada(2.8),
        "2015958" to curso(), "1000004" to curso(), "1000024" to curso(),
    )

    @Test fun `el adicional cuenta la nivelación, 2 por 24 son 48, igual que el SIA`() {
        assertEquals(12, creditosAprobadosDelPlan(BASE, sia))
        assertEquals(24, creditosTotalesEstudiante(BASE, sia))
        assertEquals(48, resumenCupo(BASE, sia).adicional)
    }

    @Test fun `el cupo de créditos del SIA, 205, es el cupo menos lo consumido`() {
        val r = resumenCupo(BASE, sia)
        assertEquals(205, r.cupo - r.consumidos)
    }

    @Test fun `el margen de la app es 11 más que los créditos disponibles del SIA, que cuenta dos veces lo inscrito`() {
        val r = resumenCupo(BASE, sia)
        assertEquals(48, r.margen)
        assertEquals(37, r.margen - 11)
    }
}
