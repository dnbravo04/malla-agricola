package app.mallaagricola.domain

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// Port de src/domain/types.ts. Los nombres de campo son los mismos que en TypeScript (c, n, cr…)
// a propósito: así el JSON es idéntico al de Firestore/IndexedDB y el código se compara línea a línea.

/** Componente/tipología del plan de estudios (Acuerdo 30 de 2016). */
@Serializable
enum class Componente { FO, FOpt, DO, DOpt, LE, TG, NIV }

/**
 * Un dato es 'confirmado' cuando sale del SIA o de un programa de asignatura verificado;
 * 'inferido' cuando se reconstruyó de la estructura estándar del plan. Nunca se muestra un
 * dato inferido como si fuera confirmado — ver CLAUDE.md.
 */
@Serializable
enum class Fuente { confirmado, inferido }

/** De dónde sale un prerrequisito: norma (Acuerdo 030), sia (editado por el usuario) o inferido. */
@Serializable
enum class FuentePrerrequisito { norma, sia, inferido }

@Serializable
data class Asignatura(
    /** Código SIA, o un slug tipo 'OPT-FIS' para las plantillas de optativa. */
    val c: String,
    val n: String,
    val cr: Int,
    val k: Componente,
    /** Semestre sugerido (1-10; 0 = nivelación). */
    val s: Int,
    /** Prerrequisitos. 'A|B' = basta con A o con B. */
    val p: List<String> = emptyList(),
    val minCr: Int? = null,
    val minCrDisciplinar: Int? = null,
    /** Se cursa una sola vez: reprobada, no se repite ni bloquea lo que la pide. */
    val unicaVez: Boolean? = null,
    val nota: String? = null,
    val opt: Boolean? = null,
    val custom: Boolean? = null,
)

@Serializable
enum class EstadoRegistro { aprobada, reprobada, curso, cancelada }

@Serializable
enum class EstadoAsignatura { aprobada, reprobada, curso, cancelada, disponible, bloqueada }

/** Un intento cursado (o en curso) de una asignatura. */
@Serializable
data class Intento(
    val e: EstadoRegistro,
    /** Nota 0.0–5.0; null si fue aprobada por validación/suficiencia. */
    val g: Double? = null,
    /** Periodo, formato '2026-1S'. */
    val per: String = "",
    /** Aprobada por validación por suficiencia (sin nota, no entra al PAPA). */
    @SerialName("val") val validacion: Boolean? = null,
    /** Cancelada sin descontar cupo (art. 16). */
    val sinDescuento: Boolean? = null,
)

/** El intento más reciente más los cerrados anteriores en `previos` (del más viejo al más nuevo). */
@Serializable
data class Registro(
    val e: EstadoRegistro,
    val g: Double? = null,
    val per: String = "",
    @SerialName("val") val validacion: Boolean? = null,
    val sinDescuento: Boolean? = null,
    val previos: List<Intento>? = null,
)

typealias Historial = Map<String, Registro>

@Serializable
data class Evaluacion(
    val n: String = "",
    /** Peso porcentual (0-100). */
    val w: Double? = null,
    /** Nota 0.0-5.0, o null si aún no se califica. */
    val g: Double? = null,
    /** Fecha ISO 'YYYY-MM-DD', o '' si no se conoce. */
    val f: String = "",
    val fuenteF: Fuente = Fuente.inferido,
)

@Serializable
data class Falta(val fecha: String, val nota: String? = null)

@Serializable
data class Asistencia(
    /** Sesiones totales del semestre. */
    val tot: Int,
    /** Tope de faltas como porcentaje de `tot` (lo fija el programa; 20 es el valor por defecto). */
    val lim: Int = 20,
    val faltas: List<Falta> = emptyList(),
    val nota: String? = null,
)

@Serializable
data class BloqueHorario(
    val c: String,
    val d: String = "",
    val fuenteD: Fuente = Fuente.inferido,
    val i: String = "",
    val f: String = "",
    val a: String? = null,
)

@Serializable
data class SemestrePlan(val n: String, val c: List<String> = emptyList())

@Serializable
data class OpcionOptativa(val c: String, val n: String, val cr: Int, val rec: String? = null)

@Serializable
data class GrupoOptativas(val slot: String, val t: String, val l: List<OpcionOptativa>)

// ---------- documentos (port de documentos.ts) ----------

@Serializable
data class ConfigDoc(
    val metaPapa: Double = 4.3,
    val maxCr: Int = 18,
    val notaSup: Double = 4.0,
    val cupo: Int = 205,
    val adic: Int = 0,
    val disp: Int = 0,
    val ajusteCupo: Int? = null,
    val cupoCalibrado: Boolean? = null,
)

/** Lo que tenía una asignatura en Semestre en curso cuando se cerró el periodo. */
@Serializable
data class ArchivoAsignatura(
    val evals: List<Evaluacion> = emptyList(),
    val asist: Asistencia? = null,
    val horario: List<BloqueHorario> = emptyList(),
)

@Serializable
data class SemestreDoc(
    val evals: Map<String, List<Evaluacion>> = emptyMap(),
    val asist: Map<String, Asistencia> = emptyMap(),
    val horario: List<BloqueHorario> = emptyList(),
    /** Semestres cerrados: periodo -> código -> lo que había. */
    val archivo: Map<String, Map<String, ArchivoAsignatura>>? = null,
)

/** Foto fija del PAPA real al cerrar un periodo. */
@Serializable
data class SnapshotPapa(val periodo: String, val papa: Double, val creditos: Int, val fecha: String)

@Serializable
data class SimulacionPerdida(val c: String = "", val g: Double = 2.5)

@Serializable
data class PlanDoc(
    val plan: List<SemestrePlan> = emptyList(),
    val sim: SimulacionPerdida = SimulacionPerdida(),
    val snapshotsPapa: List<SnapshotPapa> = emptyList(),
)

@Serializable
data class CatalogoDoc(
    val custom: List<Asignatura> = emptyList(),
    val pre: Map<String, List<String>> = emptyMap(),
)

/** Overrides de prerrequisitos hechos por el usuario en Ajustes: código -> lista de prerrequisitos. */
typealias OverridesPrerrequisitos = Map<String, List<String>>
