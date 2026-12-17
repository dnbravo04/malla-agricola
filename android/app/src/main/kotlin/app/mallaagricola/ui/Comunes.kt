package app.mallaagricola.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.mallaagricola.domain.AlertaPapa
import app.mallaagricola.domain.EstadoAsignatura
import app.mallaagricola.domain.FuentePrerrequisito
import app.mallaagricola.domain.ResumenCupo
import app.mallaagricola.domain.alertaPapa

@Composable
fun Etiqueta(texto: String, fondo: Color, color: Color, modifier: Modifier = Modifier) {
    Text(
        texto,
        modifier = modifier.background(fondo, RoundedCornerShape(4.dp)).padding(horizontal = 6.dp, vertical = 2.dp),
        color = color,
        fontSize = 11.sp,
    )
}

@Composable
fun EtiquetaEstado(e: EstadoAsignatura, modifier: Modifier = Modifier) {
    val (fondo, color) = colorEstado(e)
    Etiqueta(etiquetaEstado(e), fondo, color, modifier)
}

/** De dónde sale un prerrequisito. Nunca se muestra la norma como si fuera el SIA (ver CLAUDE.md). */
@Composable
fun EtiquetaFuente(f: FuentePrerrequisito) {
    when (f) {
        FuentePrerrequisito.norma -> Etiqueta("norma · Acuerdo 030", Paleta.riego2, Paleta.riego)
        FuentePrerrequisito.sia -> Etiqueta("SIA · editado por ti", Paleta.brote2, Paleta.broteTxt)
        FuentePrerrequisito.inferido -> Etiqueta("inferido", Paleta.sol2, Paleta.solTxt)
    }
}

@Composable
fun Aviso(fondo: Color, borde: Color, contenido: @Composable () -> Unit) {
    Column(
        Modifier
            .background(fondo, RoundedCornerShape(8.dp))
            .border(1.dp, borde, RoundedCornerShape(8.dp))
            .padding(PaddingValues(12.dp)),
    ) { contenido() }
}

/** Art. 44 num. 3: el aviso fuerte solo con el PAPA real; el proyectado y el umbral de 3.3 son suaves. */
@Composable
fun AvisoPapa(real: Double?, proyectado: Double?) {
    when (alertaPapa(real, proyectado)) {
        null -> {}
        AlertaPapa.grave -> Aviso(Paleta.oxido2, Paleta.oxido) {
            Text(
                "PAPA por debajo de 3.0. Real ${fmtPapa(real)}" +
                    (if (proyectado != null) ", proyectado ${fmtPapa(proyectado)}" else "") +
                    ". Con un PAPA menor que 3.0 se pierde la calidad de estudiante (Acuerdo 008 de 2008, art. 44). " +
                    "El reingreso se concede una sola vez y exige un PAPA de 2.7 o más (art. 46).",
                color = Paleta.oxido,
                fontSize = 13.sp,
            )
        }
        AlertaPapa.advertencia -> Aviso(Paleta.sol2, Paleta.solTxt) {
            val realBajo = real != null && real < 3.3
            Text(
                if (realBajo) {
                    "PAPA cerca del límite. Real ${fmtPapa(real)}: te quedan pocas décimas sobre 3.0 " +
                        "(el aviso desde 3.3 es un margen de esta app, no de la norma). " +
                        "Bajo 3.0 se pierde la calidad de estudiante (art. 44; reingreso una sola vez con PAPA de 2.7 o más, art. 46)."
                } else {
                    "Proyección por debajo de 3.0. Hoy tu PAPA real es ${fmtPapa(real)}, pero con lo evaluado hasta ahora " +
                        "cerrarías en ${fmtPapa(proyectado)}. Es una estimación: cambia con cada nota nueva."
                },
                color = Paleta.tinta,
                fontSize = 13.sp,
            )
        }
    }
}

/** Art. 44 num. 4: ámbar mientras el margen sea una estimación; rojo cuando el usuario lo calibró con su SIA. */
@Composable
fun AvisoCupo(cupo: ResumenCupo, calibrado: Boolean) {
    if (cupo.margen >= 0) return
    if (!calibrado) {
        Aviso(Paleta.sol2, Paleta.solTxt) {
            Text(
                "Margen de cupo estimado: ${cupo.margen}. Con lo que tienes cargado, el cupo no alcanzaría para inscribir lo " +
                    "que falta (art. 44, num. 4). Es una estimación: compárala con el cupo de tu SIA en Ajustes y, cuando " +
                    "coincida, márcala como calibrada.",
                color = Paleta.tinta,
                fontSize = 13.sp,
            )
        }
    } else {
        Aviso(Paleta.oxido2, Paleta.oxido) {
            Text(
                "El cupo de créditos no alcanza. Te faltan ${cupo.porInscribir} créditos por inscribir y te quedan " +
                    "${cupo.cupo - cupo.consumidos} de cupo (${-cupo.margen} de menos). No tener cupo para inscribir lo pendiente " +
                    "hace perder la calidad de estudiante (Acuerdo 008 de 2008, art. 44, num. 4). Aprobar créditos suma 2 de " +
                    "cupo adicional por cada uno (art. 11). Compara con el SIA en Ajustes.",
                color = Paleta.oxido,
                fontSize = 13.sp,
                fontWeight = FontWeight.Normal,
            )
        }
    }
}
