/** Hitos de avance sobre los 180 créditos del plan: 10 %, 25 %, 50 %, 75 %, 90 % y el grado. */
const HITOS = [18, 45, 90, 135, 162, 180]

export interface Hito {
  /** Créditos que faltan para el siguiente hito (null si ya se llegó al final). */
  faltan: number | null
  /** Siguiente hito, en créditos. */
  siguiente: number | null
  /** Último hito ya superado, en créditos (0 si ninguno). */
  ultimo: number
}

export function hitoDeAvance(aprobados: number): Hito {
  const siguiente = HITOS.find((h) => h > aprobados) ?? null
  const ultimo = [...HITOS].reverse().find((h) => h <= aprobados) ?? 0
  return { faltan: siguiente == null ? null : siguiente - aprobados, siguiente, ultimo }
}

/** Frase para la pantalla de Inicio: reconoce lo hecho y dice lo siguiente, sin dramatismo cuando el PAPA va bajo. */
export function mensajeDeAvance(aprobados: number, papa: number | null, meta: number): string {
  const h = hitoDeAvance(aprobados)
  if (h.siguiente == null) return '¡Completaste los 180 créditos del plan!'
  const pct = (n: number) => `${Math.round((n / 180) * 100)} %`
  const base = h.ultimo > 0 ? `Ya pasaste el ${pct(h.ultimo)} del plan. ` : 'Cada crédito aprobado cuenta. '
  const falta = `Te faltan ${h.faltan} créditos para el ${pct(h.siguiente)}.`
  if (papa != null && papa >= meta) return `${base}${falta} Tu PAPA está sobre tu meta de ${meta.toFixed(1)}: sigue así.`
  return base + falta
}
