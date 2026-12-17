package app.mallaagricola.domain

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class HitosTest {
    @Test fun `sin créditos, el primer hito es el 10 por ciento`() = assertEquals(Hito(18, 18, 0), hitoDeAvance(0))
    @Test fun `justo en un hito ya lo cuenta como superado`() = assertEquals(Hito(45, 90, 45), hitoDeAvance(45))
    @Test fun `al terminar el plan no hay siguiente`() = assertEquals(Hito(null, null, 180), hitoDeAvance(180))
    @Test fun `el mensaje reconoce el avance`() = assertEquals("Cada crédito aprobado cuenta. Te faltan 2 créditos para el 10 %.", mensajeDeAvance(16, 3.59, 4.0))
    @Test fun `con el PAPA sobre la meta lo dice`() = assertTrue("sobre tu meta de 4.0" in mensajeDeAvance(50, 4.2, 4.0))
}
