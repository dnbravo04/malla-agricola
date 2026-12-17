package app.mallaagricola.domain

import java.util.Locale

/** Port de `exportadores.ts`: el historial como CSV o como tabla Markdown (pegable en Notion). */
private val ENCABEZADO = listOf("Asignatura", "Código", "Créditos", "Componente", "Periodo", "Estado", "Nota")

/** Una fila por intento (una reprobada que luego se aprobó sale dos veces), ordenadas por periodo. */
private fun filas(catalogo: List<Asignatura>, historial: Historial): List<List<String>> =
    filasHistorial(catalogo, historial).map { (x, d) ->
        listOf(
            x.n, x.c, x.cr.toString(), COMP.getValue(x.k), d.per, d.e.name.replaceFirstChar { it.uppercase() },
            if (d.g != null) String.format(Locale.US, "%.1f", d.g) else if (d.validacion == true) "suf." else "",
        )
    }

private fun escaparCsv(valor: String) =
    if (valor.any { it == '"' || it == ',' || it == '\n' }) "\"${valor.replace("\"", "\"\"")}\"" else valor

fun historialACsv(catalogo: List<Asignatura>, historial: Historial): String =
    (listOf(ENCABEZADO) + filas(catalogo, historial)).joinToString("\n") { l -> l.joinToString(",") { escaparCsv(it) } }

fun historialAMarkdown(catalogo: List<Asignatura>, historial: Historial): String =
    (listOf(ENCABEZADO, ENCABEZADO.map { "---" }) + filas(catalogo, historial)).joinToString("\n") { "| ${it.joinToString(" | ")} |" }
