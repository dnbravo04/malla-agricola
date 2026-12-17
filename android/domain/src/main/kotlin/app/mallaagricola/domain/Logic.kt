package app.mallaagricola.domain

import java.time.LocalDate
import java.time.temporal.ChronoUnit

// Port de src/domain/logic.ts. Mismos nombres y mismas 12 reglas de negocio (ver CLAUDE.md);
// si una regla cambia, se cambia aquí y en logic.ts. Funciones puras, sin Android ni Firebase.

fun porCodigo(catalogo: List<Asignatura>, codigo: String): Asignatura? = catalogo.find { it.c == codigo }

/** El catálogo base más las asignaturas que el usuario agregó en Ajustes. */
fun catalogoCompleto(custom: List<Asignatura>): List<Asignatura> = BASE + custom

/** Prerrequisitos efectivos: el override del usuario si existe, si no el del catálogo. */
fun prerrequisitos(asignatura: Asignatura, overrides: OverridesPrerrequisitos): List<String> =
    overrides[asignatura.c] ?: asignatura.p

/** 'A|B' → ['A', 'B']: basta con cualquiera de las alternativas. */
fun alternativas(requisito: String): List<String> = requisito.split("|")

/**
 * Una asignatura de nivelación no se exige como prerrequisito si no se la asignaron a uno
 * (sin registro) o si es de una sola oportunidad y ya se reprobó.
 */
fun nivelacionNoExigible(codigo: String, catalogo: List<Asignatura>, historial: Historial): Boolean {
    val x = porCodigo(catalogo, codigo)
    if (x?.k != Componente.NIV) return false
    val r = historial[codigo]
    return r == null || (x.unicaVez == true && r.e == EstadoRegistro.reprobada)
}

/** Cada requisito se cumple si al menos una de sus alternativas está aprobada (o asumida aprobada). */
fun cumpleRequisitos(requisitos: List<String>, aprobada: (String) -> Boolean): Boolean =
    requisitos.all { r -> alternativas(r).any(aprobada) }

/** Todos los códigos que aparecen en los requisitos (alternativas incluidas), para el grafo de dependencias. */
fun codigosPrerrequisito(asignatura: Asignatura, overrides: OverridesPrerrequisitos): List<String> =
    prerrequisitos(asignatura, overrides).flatMap(::alternativas)

/** Override del usuario: 'sia'. Catálogo base: 'norma'. Agregada a mano sin override: 'inferido'. */
fun fuentePrerrequisitos(asignatura: Asignatura, overrides: OverridesPrerrequisitos): FuentePrerrequisito {
    if (asignatura.c in overrides) return FuentePrerrequisito.sia
    return if (asignatura.custom == true) FuentePrerrequisito.inferido else FuentePrerrequisito.norma
}

/**
 * Se puede meter al plan: nunca cursada, o con el último intento reprobado o cancelado.
 * Aprobadas y en curso no, ni una de una sola oportunidad que ya se cursó.
 */
fun sePuedePlanear(registro: Registro?, asignatura: Asignatura? = null): Boolean {
    if (registro != null && asignatura?.unicaVez == true) return false
    return registro == null || registro.e == EstadoRegistro.reprobada || registro.e == EstadoRegistro.cancelada
}

// ---------- intentos (art. 41 y 42) ----------

private fun cerrado(i: Intento): Boolean = i.e != EstadoRegistro.curso

private fun sinPrevios(r: Registro): Intento = Intento(
    e = r.e,
    g = r.g,
    per = r.per,
    validacion = if (r.validacion == true) true else null,
    sinDescuento = if (r.sinDescuento == true) true else null,
)

private fun Intento.comoRegistro(previos: List<Intento>?): Registro = Registro(
    e = e,
    g = g,
    per = per,
    validacion = validacion,
    sinDescuento = sinDescuento,
    previos = previos?.takeIf { it.isNotEmpty() },
)

/** Todos los intentos de una asignatura, del más viejo al actual. */
fun intentos(registro: Registro?): List<Intento> =
    if (registro == null) emptyList() else (registro.previos ?: emptyList()) + sinPrevios(registro)

/** Nota definitiva que cuenta para el promedio, o null (en curso, cancelada, validación sin nota). */
fun notaDefinitiva(i: Intento): Double? =
    if ((i.e == EstadoRegistro.aprobada || i.e == EstadoRegistro.reprobada) && i.g != null) i.g else null

/**
 * Registra un intento nuevo encima del registro anterior. Si el anterior era un intento cerrado de
 * otro periodo, pasa a `previos`; si es del mismo periodo (o estaba en curso) se corrige en su lugar.
 * `null` = "sin cursar": borra el intento actual y, si había uno previo, ese vuelve a ser el actual.
 */
fun registrarIntento(anterior: Registro?, nuevo: Intento?): Registro? {
    val previos = (anterior?.previos ?: emptyList()).toMutableList()
    if (nuevo == null) {
        val ultimo = previos.removeLastOrNull() ?: return null
        return ultimo.comoRegistro(previos)
    }
    if (anterior != null && cerrado(sinPrevios(anterior)) && anterior.per.isNotEmpty() && anterior.per != nuevo.per) {
        previos.add(sinPrevios(anterior))
    }
    return nuevo.comoRegistro(previos)
}

// ---------- regla 5: aprobación y redondeo (art. 30) ----------

fun estaAprobada(nota: Double): Boolean = redondearNota(nota) >= 3.0

/**
 * Las notas van en unidades y décimas: si la centésima es 5 o más se sube a la décima siguiente
 * (4.25 → 4.3, 2.28 → 2.3, 2.94 → 2.9). El 1e-9 absorbe el error de coma flotante.
 */
fun redondearNota(n: Double): Double = Math.round(n * 10 + 1e-9) / 10.0

/** El menor valor exacto que, redondeado, llega a `objetivo` (3.0 → 2.95; 4.5 → 4.45). */
fun minimoExacto(objetivo: Double): Double = Math.ceil(objetivo * 10 - 1e-9) / 10 - 0.05

// ---------- reglas 1-3: PAPA ----------

data class ResultadoPapa(val papa: Double?, val creditos: Int, val suma: Double)

/**
 * PAPA ponderado por créditos sobre todas las definitivas de todos los intentos, aprobadas y
 * reprobadas (reglas 1 y 5; art. 42). Las validaciones sin nota no entran (regla 2). Con `extra`
 * (nota proyectada por código) se calcula también el PAPA proyectado (regla 3).
 */
fun papa(catalogo: List<Asignatura>, historial: Historial, extra: Map<String, Double>? = null): ResultadoPapa {
    var suma = 0.0
    var creditos = 0
    for (x in catalogo) {
        val d = historial[x.c] ?: continue
        for (i in d.previos ?: emptyList()) {
            val g = notaDefinitiva(i)
            if (g != null) {
                suma += g * x.cr
                creditos += x.cr
            }
        }
        var g = notaDefinitiva(sinPrevios(d))
        if (g == null && d.e == EstadoRegistro.curso && extra?.get(x.c) != null) g = extra[x.c]
        if (g == null) continue
        suma += g * x.cr
        creditos += x.cr
    }
    return ResultadoPapa(if (creditos > 0) suma / creditos else null, creditos, suma)
}

/** Promedio académico (art. 41): solo la última definitiva de cada asignatura. */
fun promedioAcademico(catalogo: List<Asignatura>, historial: Historial): ResultadoPapa {
    var suma = 0.0
    var creditos = 0
    for (x in catalogo) {
        val g = intentos(historial[x.c]).mapNotNull(::notaDefinitiva).lastOrNull() ?: continue
        suma += g * x.cr
        creditos += x.cr
    }
    return ResultadoPapa(if (creditos > 0) suma / creditos else null, creditos, suma)
}

data class FilaHistorial(
    val asignatura: Asignatura,
    val intento: Intento,
    /** Es el intento vigente (el último). */
    val actual: Boolean,
)

/** Una fila por intento, ordenadas por periodo y semestre sugerido. */
fun filasHistorial(catalogo: List<Asignatura>, historial: Historial): List<FilaHistorial> {
    val filas = mutableListOf<FilaHistorial>()
    for (x in catalogo) {
        val todos = intentos(historial[x.c])
        todos.forEachIndexed { i, intento -> filas.add(FilaHistorial(x, intento, i == todos.size - 1)) }
    }
    return filas.sortedWith(compareBy({ it.intento.per }, { it.asignatura.s }))
}

enum class AlertaPapa { grave, advertencia }

/**
 * Art. 44 num. 3: un PAPA menor que 3.0 hace perder la calidad de estudiante. 'grave' solo con el
 * PAPA real bajo 3.0. 'advertencia' (aparte y más suave) si el real está bajo 3.3 (margen de esta
 * app, no de la norma) o si el proyectado, que es solo una estimación, queda bajo 3.0.
 */
fun alertaPapa(real: Double?, proyectado: Double?): AlertaPapa? {
    if (real != null && real < 3.0) return AlertaPapa.grave
    if (real != null && real < 3.3) return AlertaPapa.advertencia
    if (proyectado != null && proyectado < 3.0) return AlertaPapa.advertencia
    return null
}

// ---------- regla 4: dos contadores de créditos ----------

/** Créditos aprobados que cuentan para los 180 del plan (nivelación NO cuenta). */
fun creditosAprobadosDelPlan(catalogo: List<Asignatura>, historial: Historial): Int =
    catalogo.filter { it.k != Componente.NIV && historial[it.c]?.e == EstadoRegistro.aprobada }.sumOf { it.cr }

private fun esDisciplinar(x: Asignatura): Boolean =
    x.k == Componente.DO || x.k == Componente.DOpt || x.k == Componente.TG

/** Créditos disciplinares aprobados (DO + DOpt + TG): el umbral de Electrotecnia, Taller y Trabajo de grado. */
fun creditosDisciplinaresAprobados(catalogo: List<Asignatura>, historial: Historial): Int =
    catalogo.filter { esDisciplinar(it) && historial[it.c]?.e == EstadoRegistro.aprobada }.sumOf { it.cr }

/** Créditos aprobados totales del estudiante, incluida nivelación (para los 196). */
fun creditosTotalesEstudiante(catalogo: List<Asignatura>, historial: Historial): Int =
    catalogo.filter { historial[it.c]?.e == EstadoRegistro.aprobada }.sumOf { it.cr }

// ---------- regla 8: estado de una asignatura ----------

fun estadoAsignatura(
    asignatura: Asignatura,
    historial: Historial,
    catalogo: List<Asignatura>,
    overrides: OverridesPrerrequisitos,
): EstadoAsignatura {
    val registro = historial[asignatura.c]
    if (registro != null) return EstadoAsignatura.valueOf(registro.e.name)
    if (asignatura.minCr != null && creditosAprobadosDelPlan(catalogo, historial) < asignatura.minCr) {
        return EstadoAsignatura.bloqueada
    }
    if (asignatura.minCrDisciplinar != null &&
        creditosDisciplinaresAprobados(catalogo, historial) < asignatura.minCrDisciplinar
    ) {
        return EstadoAsignatura.bloqueada
    }
    val cumpleTodos = cumpleRequisitos(prerrequisitos(asignatura, overrides)) { p ->
        historial[p]?.e == EstadoRegistro.aprobada || nivelacionNoExigible(p, catalogo, historial)
    }
    return if (cumpleTodos) EstadoAsignatura.disponible else EstadoAsignatura.bloqueada
}

// ---------- reglas 6-7: evaluaciones del semestre en curso ----------

data class ResumenEvaluaciones(
    val pesoTotal: Double,
    val pesoCalificado: Double,
    val pesoRestante: Double,
    /** Puntos ya asegurados sobre 5.0 (suma de peso×nota de lo calificado, /100). */
    val puntosAsegurados: Double?,
    /** Promedio de lo ya calificado. */
    val promedioEvaluado: Double?,
    /** Nota final, solo si los pesos suman 100 y todo está calificado. */
    val notaFinal: Double?,
)

data class Proyeccion(
    val resumen: ResumenEvaluaciones,
    val notaRequerida3: Double?,
    val notaRequeridaMeta: Double?,
) {
    val pesoRestante: Double get() = resumen.pesoRestante
    val notaFinal: Double? get() = resumen.notaFinal
}

/** Regla 7: los pesos deberían sumar 100 (no bloquea, solo se advierte). */
fun pesosValidos(evaluaciones: List<Evaluacion>): Boolean = evaluaciones.sumOf { it.w ?: 0.0 } == 100.0

/** Nota que falta en el peso restante para que la definitiva *redondeada* llegue a `objetivo` (art. 30). */
private fun notaNecesaria(objetivo: Double, pesoTotal: Double, puntosAcumulados: Double, pesoRestante: Double): Double? =
    if (pesoRestante > 0) (minimoExacto(objetivo) * pesoTotal - puntosAcumulados) / pesoRestante else null

fun resumenEvaluaciones(evaluaciones: List<Evaluacion>): ResumenEvaluaciones {
    var pesoTotal = 0.0
    var pesoCalificado = 0.0
    var acumulado = 0.0
    for (e in evaluaciones) {
        val w = e.w ?: 0.0
        pesoTotal += w
        if (e.g != null) {
            pesoCalificado += w
            acumulado += w * e.g
        }
    }
    val pesoRestante = pesoTotal - pesoCalificado
    return ResumenEvaluaciones(
        pesoTotal = pesoTotal,
        pesoCalificado = pesoCalificado,
        pesoRestante = pesoRestante,
        puntosAsegurados = if (pesoTotal != 0.0) acumulado / 100 else null,
        promedioEvaluado = if (pesoCalificado != 0.0) acumulado / pesoCalificado else null,
        notaFinal = if (pesoTotal == 100.0 && pesoRestante == 0.0) acumulado / 100 else null,
    )
}

/** Regla 6: proyección de una asignatura en curso, con la nota que le falta para 3.0 y para la meta de PAPA. */
fun proyeccion(evaluaciones: List<Evaluacion>, metaPapa: Double): Proyeccion {
    val resumen = resumenEvaluaciones(evaluaciones)
    val acumuladoPuntos = (resumen.puntosAsegurados ?: 0.0) * 100
    return Proyeccion(
        resumen = resumen,
        notaRequerida3 = notaNecesaria(3.0, resumen.pesoTotal, acumuladoPuntos, resumen.pesoRestante),
        notaRequeridaMeta = notaNecesaria(metaPapa, resumen.pesoTotal, acumuladoPuntos, resumen.pesoRestante),
    )
}

enum class ClaseNecesidad { asegurado, no_alcanza, pendiente }

/** Regla 6: clasifica una nota requerida en asegurado (≤0), no alcanza (>5) o pendiente. */
fun claseNecesidad(notaRequerida: Double?): ClaseNecesidad = when {
    notaRequerida == null -> ClaseNecesidad.pendiente
    notaRequerida > 5 + 1e-9 -> ClaseNecesidad.no_alcanza
    notaRequerida <= 1e-9 -> ClaseNecesidad.asegurado
    else -> ClaseNecesidad.pendiente
}

/** Notas proyectadas (promedio de lo evaluado) de las asignaturas en curso, para el PAPA proyectado (regla 3). */
fun notasProyectadas(
    catalogo: List<Asignatura>,
    historial: Historial,
    evaluacionesPorCodigo: Map<String, List<Evaluacion>>,
): Map<String, Double> {
    val resultado = mutableMapOf<String, Double>()
    for (x in catalogo) {
        if (historial[x.c]?.e != EstadoRegistro.curso) continue
        val resumen = resumenEvaluaciones(evaluacionesPorCodigo[x.c] ?: emptyList())
        resumen.promedioEvaluado?.let { resultado[x.c] = redondearNota(it) }
    }
    return resultado
}

// ---------- regla 9: asistencia ----------

/** Faltas máximas permitidas antes de perder la asignatura. El % lo fija el programa de la asignatura (art. 22). */
fun faltasMaximas(sesionesTotales: Int, topePorcentaje: Int): Int = (sesionesTotales * topePorcentaje) / 100

/** Perder por inasistencia implica nota final 0.0 sin importar las notas (art. 32). */
fun perdidoPorFaltas(faltasUsadas: Int, faltasMax: Int): Boolean = faltasUsadas > faltasMax

// ---------- cerrar semestre ----------

/**
 * Definitiva que se propone al cerrar el semestre: 0.0 si se pasó del tope de faltas (art. 32); si los
 * pesos suman 100, lo acumulado redondeado (lo no calificado cuenta como 0); si no, null.
 */
fun notaPropuesta(evaluaciones: List<Evaluacion>, asistencia: Asistencia? = null): Double? {
    if (asistencia != null && perdidoPorFaltas(asistencia.faltas.size, faltasMaximas(asistencia.tot, asistencia.lim))) return 0.0
    val r = resumenEvaluaciones(evaluaciones)
    if (r.pesoTotal != 100.0) return null
    return redondearNota(r.notaFinal ?: r.puntosAsegurados ?: 0.0)
}

data class CierreAsignatura(val codigo: String, val g: Double)

/**
 * Cierra el periodo: cada asignatura en curso de `cierres` queda aprobada o reprobada con su
 * definitiva redondeada, y sus evaluaciones, asistencia y horario pasan a `semestre.archivo[periodo][codigo]`.
 */
fun cerrarSemestre(
    historial: Historial,
    semestre: SemestreDoc,
    periodo: String,
    cierres: List<CierreAsignatura>,
): Pair<Historial, SemestreDoc> {
    val h = historial.toMutableMap()
    val evals = semestre.evals.toMutableMap()
    val asist = semestre.asist.toMutableMap()
    val codigos = cierres.map { it.codigo }.toSet()
    val archivoPeriodo = (semestre.archivo?.get(periodo) ?: emptyMap()).toMutableMap()
    for ((codigo, g) in cierres) {
        val nota = redondearNota(g.coerceIn(0.0, 5.0))
        val estado = if (estaAprobada(nota)) EstadoRegistro.aprobada else EstadoRegistro.reprobada
        h[codigo] = registrarIntento(h[codigo], Intento(e = estado, g = nota, per = periodo))!!
        archivoPeriodo[codigo] = ArchivoAsignatura(
            evals = evals[codigo] ?: emptyList(),
            asist = asist[codigo],
            horario = semestre.horario.filter { it.c == codigo },
        )
        evals.remove(codigo)
        asist.remove(codigo)
    }
    return h to semestre.copy(
        evals = evals,
        asist = asist,
        horario = semestre.horario.filter { it.c !in codigos },
        archivo = (semestre.archivo ?: emptyMap()) + (periodo to archivoPeriodo),
    )
}

// ---------- regla 11: créditos por tipología ----------

class CreditosComponente {
    var aprobados = 0
    var enCurso = 0
    var reprobados = 0
    var planeados = 0
}

/** Créditos aprobados/en curso/reprobados/planeados por componente (regla 11, usa EXIGIDOS). */
fun creditosPorTipologia(
    catalogo: List<Asignatura>,
    historial: Historial,
    plan: List<SemestrePlan>,
): Map<Componente, CreditosComponente> {
    val resultado = EXIGIDOS.keys.associateWith { CreditosComponente() }
    for (x in catalogo) {
        val r = resultado.getValue(x.k)
        when (historial[x.c]?.e) {
            EstadoRegistro.aprobada -> r.aprobados += x.cr
            EstadoRegistro.curso -> r.enCurso += x.cr
            EstadoRegistro.reprobada -> r.reprobados += x.cr
            else -> {}
        }
    }
    for (sem in plan) {
        for (codigo in sem.c) {
            if (codigo == "LE") {
                resultado.getValue(Componente.LE).planeados += 3
                continue
            }
            val x = porCodigo(catalogo, codigo)
            if (x != null && sePuedePlanear(historial[codigo], x)) resultado.getValue(x.k).planeados += x.cr
        }
    }
    return resultado
}

// ---------- regla 10: cupo de créditos ----------

data class ResumenCupo(
    /** Cupo total (art. 11): 180 del plan + adicional ganado + nivelación. */
    val cupo: Int,
    /** Adicional ganado: 2 por cada crédito aprobado, hasta 80. */
    val adicional: Int,
    /** Créditos inscritos de todos los intentos (art. 12, 16 y 29). */
    val consumidos: Int,
    /** Créditos que aún falta inscribir (por componente, sin contar lo en curso). */
    val porInscribir: Int,
    /** cupo − consumidos − porInscribir + ajuste. Negativo: aviso del art. 44, num. 4. */
    val margen: Int,
    /** Ajuste manual sumado al margen (calibración contra el SIA). */
    val ajuste: Int,
)

/**
 * Cupo de créditos (regla 10, art. 11, 12, 16 y 29). Consumen cupo todos los intentos inscritos,
 * salvo una cancelación marcada `sinDescuento`. El margen es una estimación hasta que se calibra con el SIA.
 */
fun resumenCupo(catalogo: List<Asignatura>, historial: Historial, ajuste: Int = 0): ResumenCupo {
    val adicional = minOf(80, 2 * creditosTotalesEstudiante(catalogo, historial))
    val cupo = 180 + adicional + EXIGIDOS.getValue(Componente.NIV)
    var consumidos = 0
    for (x in catalogo) {
        for (i in intentos(historial[x.c])) {
            if (!(i.e == EstadoRegistro.cancelada && i.sinDescuento == true)) consumidos += x.cr
        }
    }
    val porTipo = creditosPorTipologia(catalogo, historial, emptyList())
    // Una de una sola oportunidad ya reprobada no se vuelve a inscribir: deja de estar pendiente.
    val cerradasSinRepetir = mutableMapOf<Componente, Int>()
    for (x in catalogo) {
        if (x.unicaVez == true && historial[x.c]?.e == EstadoRegistro.reprobada) {
            cerradasSinRepetir[x.k] = (cerradasSinRepetir[x.k] ?: 0) + x.cr
        }
    }
    var porInscribir = 0
    for ((k, exigidos) in EXIGIDOS) {
        val t = porTipo.getValue(k)
        porInscribir += maxOf(0, exigidos - t.aprobados - t.enCurso - (cerradasSinRepetir[k] ?: 0))
    }
    return ResumenCupo(cupo, adicional, consumidos, porInscribir, cupo - consumidos - porInscribir + ajuste, ajuste)
}

// ---------- regla 12: validación del plan de semestres futuros ----------

/** Códigos que se asumen aprobados al llegar al periodo `indice`: lo aprobado/en curso hoy, más todo lo planeado antes. */
fun aprobadoHastaPeriodo(plan: List<SemestrePlan>, historial: Historial, indice: Int): MutableSet<String> {
    val set = mutableSetOf<String>()
    for ((codigo, r) in historial) {
        if (r.e == EstadoRegistro.aprobada || r.e == EstadoRegistro.curso) set.add(codigo)
    }
    for (j in 0 until indice) set.addAll(plan[j].c)
    return set
}

data class CreditosAsumidos(var plan: Int = 0, var disciplinar: Int = 0)

/** Créditos que se asumen aprobados al llegar al periodo `indice` (aprobados + en curso + planeados antes). */
fun creditosAsumidosHastaPeriodo(
    catalogo: List<Asignatura>,
    historial: Historial,
    plan: List<SemestrePlan>,
    indice: Int,
): CreditosAsumidos {
    val r = CreditosAsumidos()
    fun sumar(x: Asignatura) {
        if (x.k == Componente.NIV) return
        r.plan += x.cr
        if (esDisciplinar(x)) r.disciplinar += x.cr
    }
    for (x in catalogo) {
        val e = historial[x.c]?.e
        if (e == EstadoRegistro.aprobada || e == EstadoRegistro.curso) sumar(x)
    }
    for (j in 0 until indice) {
        for (codigo in plan[j].c) {
            if (codigo == "LE") r.plan += 3 else porCodigo(catalogo, codigo)?.let(::sumar)
        }
    }
    return r
}

/** Créditos del plan acumulados (aprobados + en curso + planeados) hasta antes del periodo `indice`. */
fun creditosAcumuladosHastaPeriodo(catalogo: List<Asignatura>, historial: Historial, plan: List<SemestrePlan>, indice: Int): Int =
    creditosAsumidosHastaPeriodo(catalogo, historial, plan, indice).plan

private class ContextoPeriodo(val aprobado: Set<String>, val creditos: CreditosAsumidos)

/** Lo asumido al llegar al periodo `indice`: se calcula una vez por periodo, no por asignatura. */
private fun contextoPeriodo(catalogo: List<Asignatura>, historial: Historial, plan: List<SemestrePlan>, indice: Int): ContextoPeriodo {
    val aprobado = aprobadoHastaPeriodo(plan, historial, indice)
    for (x in catalogo) if (nivelacionNoExigible(x.c, catalogo, historial)) aprobado.add(x.c)
    return ContextoPeriodo(aprobado, creditosAsumidosHastaPeriodo(catalogo, historial, plan, indice))
}

private fun cumpleEnContexto(x: Asignatura, ctx: ContextoPeriodo, overrides: OverridesPrerrequisitos): Boolean {
    if (x.minCr != null && ctx.creditos.plan < x.minCr) return false
    if (x.minCrDisciplinar != null && ctx.creditos.disciplinar < x.minCrDisciplinar) return false
    return cumpleRequisitos(prerrequisitos(x, overrides)) { it in ctx.aprobado }
}

/** Si `codigo` se puede cursar en el periodo `indice` del plan, dado lo asumido aprobado antes (regla 12). */
fun cumplePrerrequisitosEnPeriodo(
    codigo: String,
    catalogo: List<Asignatura>,
    historial: Historial,
    plan: List<SemestrePlan>,
    indice: Int,
    overrides: OverridesPrerrequisitos,
): Boolean {
    if (codigo == "LE") return true
    val x = porCodigo(catalogo, codigo) ?: return false
    return cumpleEnContexto(x, contextoPeriodo(catalogo, historial, plan, indice), overrides)
}

/** Art. 10 del Acuerdo 008 de 2008: mínimo de créditos por periodo en pregrado. */
const val CREDITOS_MINIMOS_PERIODO = 10

data class ResultadoValidacionPeriodo(
    /** Créditos totales del periodo (incluye 'LE' a 3 créditos c/u). */
    val creditos: Int,
    /** Pasa del tope que fijó el usuario (preferencia propia: el reglamento no fija un máximo). */
    val excedeTope: Boolean,
    /** Tiene algo inscrito pero menos de 10 créditos (art. 10). */
    val bajoMinimo: Boolean,
    /** Códigos del periodo que no cumplen prerrequisitos asumiendo el orden del plan. */
    val invalidos: List<String>,
)

/** Valida cada periodo del plan en orden (regla 12). */
fun validarPlan(
    plan: List<SemestrePlan>,
    catalogo: List<Asignatura>,
    historial: Historial,
    overrides: OverridesPrerrequisitos,
    maxCreditosPorPeriodo: Int,
): List<ResultadoValidacionPeriodo> = plan.mapIndexed { i, sem ->
    val creditos = sem.c.sumOf { c -> if (c == "LE") 3 else (porCodigo(catalogo, c)?.cr ?: 0) }
    val ctx = contextoPeriodo(catalogo, historial, plan, i)
    val invalidos = sem.c.filter { c ->
        if (c == "LE") return@filter false
        val x = porCodigo(catalogo, c)
        x == null || !cumpleEnContexto(x, ctx, overrides)
    }
    ResultadoValidacionPeriodo(
        creditos = creditos,
        excedeTope = creditos > maxCreditosPorPeriodo,
        bajoMinimo = sem.c.isNotEmpty() && creditos < CREDITOS_MINIMOS_PERIODO,
        invalidos = invalidos,
    )
}

// ---------- ruta crítica (Malla, escenario "¿y si pierdo...?") ----------

/** Todos los prerrequisitos de `codigo`, directos e indirectos. */
fun ancestros(
    codigo: String,
    catalogo: List<Asignatura>,
    overrides: OverridesPrerrequisitos,
    visitados: MutableSet<String> = mutableSetOf(),
): Set<String> {
    val x = porCodigo(catalogo, codigo) ?: return visitados
    for (p in codigosPrerrequisito(x, overrides)) {
        if (visitados.add(p)) ancestros(p, catalogo, overrides, visitados)
    }
    return visitados
}

/** Todo lo que depende de `codigo`, directa o indirectamente (perderla las atrasa a todas). */
fun descendientes(
    codigo: String,
    catalogo: List<Asignatura>,
    overrides: OverridesPrerrequisitos,
    visitados: MutableSet<String> = mutableSetOf(),
): Set<String> {
    for (y in catalogo) {
        if (codigo in codigosPrerrequisito(y, overrides) && visitados.add(y.c)) {
            descendientes(y.c, catalogo, overrides, visitados)
        }
    }
    return visitados
}

/** Niveles de la cadena de dependientes más larga detrás de `codigo` (cuántos semestres se corre si se pierde). */
fun profundidad(codigo: String, catalogo: List<Asignatura>, overrides: OverridesPrerrequisitos): Int {
    val memo = mutableMapOf<String, Int>()
    fun f(c: String): Int {
        memo[c]?.let { return it }
        var m = 0
        for (y in catalogo) {
            if (c in codigosPrerrequisito(y, overrides)) m = maxOf(m, 1 + f(y.c))
        }
        memo[c] = m
        return m
    }
    return f(codigo)
}

// ---------- fechas ----------

/** Días de hoy a `fechaISO` ('YYYY-MM-DD'); negativo si ya pasó. `hoy` se recibe como parámetro para que la función sea pura. */
fun diasHasta(fechaISO: String, hoy: LocalDate): Int? {
    if (fechaISO.isEmpty()) return null
    val objetivo = runCatching { LocalDate.parse(fechaISO) }.getOrNull() ?: return null
    return ChronoUnit.DAYS.between(hoy, objetivo).toInt()
}

data class ProximaEvaluacion(val dias: Int, val texto: String)

/** La evaluación con fecha más cercana (hoy o después) de las asignaturas en curso, para el encabezado. */
fun proximaEvaluacion(
    catalogo: List<Asignatura>,
    historial: Historial,
    evaluacionesPorCodigo: Map<String, List<Evaluacion>>,
    hoy: LocalDate,
): ProximaEvaluacion? {
    var mejor: ProximaEvaluacion? = null
    for (x in catalogo) {
        if (historial[x.c]?.e != EstadoRegistro.curso) continue
        for (e in evaluacionesPorCodigo[x.c] ?: emptyList()) {
            if (e.g != null) continue
            val dias = diasHasta(e.f, hoy) ?: continue
            if (dias < 0) continue
            if (mejor == null || dias < mejor.dias) {
                val estimada = if (e.fuenteF == Fuente.inferido) " (fecha estimada)" else ""
                mejor = ProximaEvaluacion(dias, "${e.n.ifEmpty { "evaluación" }} de ${x.n}$estimada")
            }
        }
    }
    return mejor
}

// ---------- planeador: autollenar y nombres de periodo ----------

private val REGEX_PERIODO = Regex("""(\d{4})-(\d)""")

/** '2026-1S' -> '2026-2S', '2026-2S' -> '2027-1S'. */
fun avanzarPeriodo(periodo: String): String {
    val m = REGEX_PERIODO.find(periodo) ?: return "$periodo+"
    val (anio, semestre) = m.destructured
    return if (semestre == "1") "$anio-2S" else "${anio.toInt() + 1}-1S"
}

/** Último periodo que aparece en el historial (cualquier intento), o '' si no hay. */
fun periodoMasReciente(historial: Historial): String =
    historial.values.flatMap { r -> intentos(r).map { it.per } }.filter { it.isNotEmpty() }.maxOrNull() ?: ""

/** Próximo periodo según el último periodo registrado en el historial. */
fun siguientePeriodoDesdeHistorial(historial: Historial): String =
    avanzarPeriodo(periodoMasReciente(historial).ifEmpty { "2026-2S" })

/** Nombre para el siguiente semestre que se agregue al plan (botón "+ semestre"). */
fun siguienteNombrePeriodo(plan: List<SemestrePlan>, historial: Historial): String =
    if (plan.isEmpty()) siguientePeriodoDesdeHistorial(historial) else avanzarPeriodo(plan.last().n)

/**
 * Asignaturas que se podrían cursar en el periodo `indice` de `plan`: cumplen prerrequisitos ahí
 * (regla 12), no están planeadas en otro periodo y o nunca se han cursado (sin contar nivelación)
 * o hay que repetirlas (reprobadas/canceladas, nivelación incluida).
 */
fun candidatasParaPeriodo(
    catalogo: List<Asignatura>,
    historial: Historial,
    plan: List<SemestrePlan>,
    indice: Int,
    overrides: OverridesPrerrequisitos,
): List<Asignatura> {
    val yaPlaneado = plan.flatMap { it.c }.toSet()
    val ctx = contextoPeriodo(catalogo, historial, plan, indice)
    return catalogo.filter { x ->
        val registro = historial[x.c]
        (if (registro != null) sePuedePlanear(registro, x) else x.s > 0) &&
            x.c !in yaPlaneado &&
            cumpleEnContexto(x, ctx, overrides)
    }
}

/**
 * Arma un plan tentativo respetando prerrequisitos y el tope de créditos por periodo: en cada periodo
 * mete las candidatas disponibles (las que menos atrasan primero) y completa con libre elección hasta
 * cubrir los 36 créditos exigidos.
 */
fun autoPlan(
    catalogo: List<Asignatura>,
    historial: Historial,
    overrides: OverridesPrerrequisitos,
    maxCreditosPorPeriodo: Int,
): List<SemestrePlan> {
    val plan = mutableListOf<SemestrePlan>()
    // Las que más atrasan primero: se calcula una vez, no en cada comparación del sort.
    val atrasa = catalogo.associate { it.c to descendientes(it.c, catalogo, overrides).size }
    var guardia = 0
    while (guardia++ < 14) {
        val i = plan.size
        val nombre = siguienteNombrePeriodo(plan, historial)
        val candidatasPeriodo = candidatasParaPeriodo(catalogo, historial, plan, i, overrides)
            .sortedWith(compareBy<Asignatura> { it.s }.thenByDescending { atrasa.getValue(it.c) })

        val creditosLE = creditosPorTipologia(catalogo, historial, plan).getValue(Componente.LE)
        var leFaltan = EXIGIDOS.getValue(Componente.LE) - (creditosLE.aprobados + creditosLE.enCurso + creditosLE.planeados)

        if (candidatasPeriodo.isEmpty()) {
            if (leFaltan <= 0) break
            val c = mutableListOf<String>()
            var usados = 0
            while (usados + 3 <= maxCreditosPorPeriodo && leFaltan > 0) {
                c.add("LE")
                usados += 3
                leFaltan -= 3
            }
            plan.add(SemestrePlan(nombre, c))
            continue
        }

        val c = mutableListOf<String>()
        var usados = 0
        for (x in candidatasPeriodo) {
            if (usados + x.cr <= maxCreditosPorPeriodo) {
                c.add(x.c)
                usados += x.cr
            }
        }
        while (usados + 3 <= maxCreditosPorPeriodo && leFaltan > 0) {
            c.add("LE")
            usados += 3
            leFaltan -= 3
        }
        plan.add(SemestrePlan(nombre, c))
        if (180 - creditosAcumuladosHastaPeriodo(catalogo, historial, plan, i + 1) <= 0) break
    }
    return plan
}

// ---------- PAPA final y gráfica ----------

/**
 * PAPA proyectado al final de un plan: lo real (aprobadas/reprobadas), lo en curso (promedio de lo
 * evaluado, o `notaSup` si no hay nada evaluado), y lo planeado a `notaSup`. `overrideNotas` + `repetir`
 * sirven para el escenario "¿y si pierdo...?" sin mutar nada.
 */
fun papaFinal(
    catalogo: List<Asignatura>,
    historial: Historial,
    plan: List<SemestrePlan>,
    notaSup: Double,
    evaluacionesPorCodigo: Map<String, List<Evaluacion>> = emptyMap(),
    overrideNotas: Map<String, Double>? = null,
    repetir: List<String> = emptyList(),
): Double? {
    var suma = 0.0
    var creditos = 0
    for (x in catalogo) {
        val d = historial[x.c] ?: continue
        for (i in d.previos ?: emptyList()) {
            val g = notaDefinitiva(i)
            if (g != null) {
                suma += g * x.cr
                creditos += x.cr
            }
        }
        var g = notaDefinitiva(sinPrevios(d))
        // El escenario solo cambia lo que aún no tiene nota: una definitiva cerrada no se simula.
        if (d.e == EstadoRegistro.curso) {
            val resumen = resumenEvaluaciones(evaluacionesPorCodigo[x.c] ?: emptyList())
            g = overrideNotas?.get(x.c) ?: resumen.promedioEvaluado ?: notaSup
        }
        if (g == null) continue
        suma += g * x.cr
        creditos += x.cr
    }
    for (sem in plan) {
        for (codigo in sem.c) {
            val cr = if (codigo == "LE") 3 else (porCodigo(catalogo, codigo)?.cr ?: 0)
            val g = overrideNotas?.get(codigo) ?: notaSup
            suma += g * cr
            creditos += cr
        }
    }
    for (codigo in repetir) {
        val cr = if (codigo == "LE") 3 else (porCodigo(catalogo, codigo)?.cr ?: 0)
        suma += notaSup * cr
        creditos += cr
    }
    return if (creditos > 0) suma / creditos else null
}

data class EscenarioSemestre(
    /** Asignaturas en curso que el escenario reprueba. */
    val codigos: List<String>,
    val creditos: Int,
    /** PAPA real hoy, y PAPA real si todo lo en curso se cierra con la nota del escenario. */
    val papaReal: Double?,
    val papaRealSiReprueba: Double?,
    /** PAPA al final del plan: con lo evaluado hasta ahora vs. repitiendo todo lo reprobado a `notaSup`. */
    val papaFinal: Double?,
    val papaFinalSiReprueba: Double?,
    /** Margen de cupo hoy y si todo se reprueba. */
    val margen: Int,
    val margenSiReprueba: Int,
)

/**
 * "¿Y si repruebo todo lo que estoy cursando?": cierra cada asignatura en curso como reprobada con
 * `notaReprobada` y compara PAPA y cupo contra el escenario base. No muta nada. Una de una sola
 * oportunidad no se repite.
 */
fun escenarioReprobarEnCurso(
    catalogo: List<Asignatura>,
    historial: Historial,
    plan: List<SemestrePlan>,
    notaSup: Double,
    evaluacionesPorCodigo: Map<String, List<Evaluacion>>,
    notaReprobada: Double,
    ajusteCupo: Int = 0,
): EscenarioSemestre {
    val enCurso = catalogo.filter { historial[it.c]?.e == EstadoRegistro.curso }
    val simulado = historial.toMutableMap()
    for (x in enCurso) {
        val actual = historial.getValue(x.c)
        simulado[x.c] = registrarIntento(actual, Intento(e = EstadoRegistro.reprobada, g = notaReprobada, per = actual.per))!!
    }
    val repetibles = enCurso.filter { it.unicaVez != true }.map { it.c }
    return EscenarioSemestre(
        codigos = enCurso.map { it.c },
        creditos = enCurso.sumOf { it.cr },
        papaReal = papa(catalogo, historial).papa,
        papaRealSiReprueba = papa(catalogo, simulado).papa,
        papaFinal = papaFinal(catalogo, historial, plan, notaSup, evaluacionesPorCodigo),
        papaFinalSiReprueba = papaFinal(catalogo, simulado, plan, notaSup, emptyMap(), null, repetibles),
        margen = resumenCupo(catalogo, historial, ajusteCupo).margen,
        margenSiReprueba = resumenCupo(catalogo, simulado, ajusteCupo).margen,
    )
}

data class PuntoPapa(
    /** Nombre del periodo. */
    val n: String,
    val v: Double,
    /** true = PAPA real de un periodo ya cerrado; false = proyección (en curso o plan). */
    val real: Boolean,
)

/** Serie de puntos (PAPA acumulado por periodo, reales y proyectados) para la gráfica de Notas y PAPA. */
fun puntosGraficaPapa(
    catalogo: List<Asignatura>,
    historial: Historial,
    plan: List<SemestrePlan>,
    notaSup: Double,
    evaluacionesPorCodigo: Map<String, List<Evaluacion>> = emptyMap(),
): List<PuntoPapa> {
    class ConNota(val per: String, val g: Double, val cr: Int)

    val conNota = mutableListOf<ConNota>()
    for (x in catalogo) {
        for (i in intentos(historial[x.c])) {
            val g = notaDefinitiva(i)
            if (g != null && i.per.isNotEmpty()) conNota.add(ConNota(i.per, g, x.cr))
        }
    }
    val periodos = conNota.map { it.per }.distinct().sorted()

    val puntos = mutableListOf<PuntoPapa>()
    var suma = 0.0
    var creditos = 0
    for (periodo in periodos) {
        for (d in conNota) {
            if (d.per == periodo) {
                suma += d.g * d.cr
                creditos += d.cr
            }
        }
        puntos.add(PuntoPapa(periodo, if (creditos > 0) suma / creditos else 0.0, true))
    }

    val enCurso = catalogo.filter { historial[it.c]?.e == EstadoRegistro.curso }
    if (enCurso.isNotEmpty()) {
        val proyectadas = notasProyectadas(catalogo, historial, evaluacionesPorCodigo)
        var s2 = suma
        var w2 = creditos
        for (x in enCurso) {
            s2 += (proyectadas[x.c] ?: notaSup) * x.cr
            w2 += x.cr
        }
        val periodo = enCurso.map { historial[it.c]?.per }.firstOrNull { !it.isNullOrEmpty() } ?: "en curso"
        // Si el periodo abierto ya tiene asignaturas cerradas, se reemplaza ese punto por uno solo proyectado.
        if (puntos.lastOrNull()?.n == periodo) puntos.removeLast()
        puntos.add(PuntoPapa(periodo, if (w2 > 0) s2 / w2 else 0.0, false))
        suma = s2
        creditos = w2
    }

    for (sem in plan) {
        if (sem.c.isEmpty()) continue
        for (codigo in sem.c) {
            val cr = if (codigo == "LE") 3 else (porCodigo(catalogo, codigo)?.cr ?: 0)
            suma += notaSup * cr
            creditos += cr
        }
        puntos.add(PuntoPapa(sem.n, if (creditos > 0) suma / creditos else 0.0, false))
    }
    return puntos
}
