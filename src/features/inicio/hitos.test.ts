import { describe, expect, it } from 'vitest'
import { hitoDeAvance, mensajeDeAvance } from './hitos'

describe('hitos de avance', () => {
  it('sin créditos aprobados, el primer hito es el 10 % (18 créditos)', () => {
    expect(hitoDeAvance(0)).toEqual({ faltan: 18, siguiente: 18, ultimo: 0 })
  })
  it('justo en un hito ya lo cuenta como superado', () => {
    expect(hitoDeAvance(45)).toEqual({ faltan: 45, siguiente: 90, ultimo: 45 })
  })
  it('al terminar el plan no hay siguiente', () => {
    expect(hitoDeAvance(180)).toEqual({ faltan: null, siguiente: null, ultimo: 180 })
  })
  it('el mensaje reconoce el avance y menciona la meta solo si el PAPA la alcanza', () => {
    expect(mensajeDeAvance(16, 3.59, 4)).toBe('Cada crédito aprobado cuenta. Te faltan 2 créditos para el 10 %.')
  })
  it('con el PAPA sobre la meta lo dice', () => {
    expect(mensajeDeAvance(50, 4.2, 4)).toContain('sobre tu meta de 4.0')
  })
})
