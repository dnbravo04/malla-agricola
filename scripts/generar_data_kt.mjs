import { pathToFileURL } from 'node:url'
import { writeFileSync } from 'node:fs'
const [, , datos, salida] = process.argv
const { COMP, EXIGIDOS, BASE, LE_SLOTS, OPTATIVAS } = await import(pathToFileURL(datos).href)
const q = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$') + '"'
const lista = (a) => `listOf(${a.map(q).join(', ')})`
const asig = (x) => {
  const campos = [`c = ${q(x.c)}`, `n = ${q(x.n)}`, `cr = ${x.cr}`, `k = Componente.${x.k}`, `s = ${x.s}`, `p = ${lista(x.p)}`]
  if (x.minCr != null) campos.push(`minCr = ${x.minCr}`)
  if (x.minCrDisciplinar != null) campos.push(`minCrDisciplinar = ${x.minCrDisciplinar}`)
  if (x.unicaVez) campos.push('unicaVez = true')
  if (x.nota) campos.push(`nota = ${q(x.nota)}`)
  if (x.opt) campos.push('opt = true')
  return `        Asignatura(${campos.join(', ')}),`
}
const grupo = (g) => `        GrupoOptativas(
            slot = ${q(g.slot)},
            t = ${q(g.t)},
            l = listOf(
${g.l.map((o) => `                OpcionOptativa(c = ${q(o.c)}, n = ${q(o.n)}, cr = ${o.cr}${o.rec ? `, rec = ${q(o.rec)}` : ''}),`).join('\n')}
            ),
        ),`
const out = `package app.mallaagricola.domain

// GENERADO desde src/domain/data.ts (catálogo de la malla 2016, Acuerdo 030). No editar a mano:
// si cambia data.ts, se regenera con scripts/generar_data_kt.mjs.

/** Nombre legible de cada componente/tipología. */
val COMP: Map<Componente, String> = mapOf(
${Object.entries(COMP).map(([k, v]) => `    Componente.${k} to ${q(v)},`).join('\n')}
)

/** Créditos exigidos por tipología (regla 11); NIV va aparte de los 180. */
val EXIGIDOS: Map<Componente, Int> = mapOf(
${Object.entries(EXIGIDOS).map(([k, v]) => `    Componente.${k} to ${v},`).join('\n')}
)

/** Catálogo base de la malla. */
val BASE: List<Asignatura> = listOf(
${BASE.map(asig).join('\n')}
)

/** Créditos de libre elección sugeridos por semestre. */
val LE_SLOTS: Map<Int, Int> = mapOf(
${Object.entries(LE_SLOTS).map(([k, v]) => `    ${k} to ${v},`).join('\n')}
)

/** Opciones de cada plantilla de optativa. */
val OPTATIVAS: List<GrupoOptativas> = listOf(
${OPTATIVAS.map(grupo).join('\n')}
)
`
writeFileSync(salida, out)
console.log('asignaturas:', BASE.length, 'grupos:', OPTATIVAS.length)
