package app.mallaagricola.domain

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class TemaTest {
    @Test fun `esHex acepta solo rrggbb`() {
        assertTrue(esHex("#0d9488"))
        assertTrue(!esHex("0d9488"))
        assertTrue(!esHex("#fff"))
    }

    @Test fun `hex a OKLCH y de vuelta es casi idéntico`() {
        for (hex in listOf("#0d9488", "#c2410c", "#4f46e5", "#84cc16")) {
            val o = oklchDeHex(hex)
            val c = contraste(hex, hexDeOklch(o.l, o.c, o.h))
            assertTrue(c in 1.0..1.03, "$hex: $c")
        }
    }

    @Test fun `el mismo color da el mismo resultado que la web`() {
        // Verificado contra src/lib/tema.ts: el fondo claro de Terracota.
        assertEquals(hexDeOklch(0.972, 0.012, 85.0), construirTonos(PRESETS.getValue(PresetId.terracota), false).fondo)
    }

    private val semillas = PRESETS.map { (id, s) -> id.name to s } + listOf(
        "propio-rojo" to semillasDeAcento("#dc2626"),
        "propio-amarillo" to semillasDeAcento("#eab308"),
        "propio-gris" to semillasDeAcento("#808080"),
    )

    @Test fun `todo texto cumple AA y lo gráfico 3 a 1, en todas las paletas, claro y oscuro`() {
        for ((id, s) in semillas) for (oscuro in listOf(false, true)) {
            val t = construirTonos(s, oscuro)
            val ctx = "$id oscuro=$oscuro"
            for (f in listOf(t.fondo, t.fondo2, t.superficie)) {
                assertTrue(contraste(t.texto, f) >= 7, "$ctx texto")
                assertTrue(contraste(t.texto2, f) >= 4.5, "$ctx texto2")
            }
            assertTrue(contraste(t.sobrePrimario, t.primario) >= 4.5, "$ctx primario")
            for (x in listOf(t.exito, t.aviso, t.peligro, t.info, t.plan, t.neutro)) {
                assertTrue(contraste(x, t.fondo) >= 3 && contraste(x, t.superficie) >= 3, "$ctx sólido")
            }
            val pares = listOf(
                t.primarioTxt to t.primarioSuave, t.exitoTxt to t.exitoSuave, t.avisoTxt to t.avisoSuave, t.peligroTxt to t.peligroSuave,
                t.infoTxt to t.infoSuave, t.planTxt to t.planSuave, t.neutroTxt to t.neutroSuave,
            )
            for ((txt, bg) in pares) {
                assertTrue(contraste(txt, bg) >= 4.5, "$ctx texto/suave")
                assertTrue(contraste(txt, t.superficie) >= 4.5, "$ctx texto/superficie")
            }
        }
    }
}
