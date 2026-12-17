import type { Asignatura, Componente, GrupoOptativas } from './types'

/** Nombre legible de cada componente/tipología. */
export const COMP: Record<Componente, string> = {
  FO: 'Fund. obligatoria',
  FOpt: 'Fund. optativa',
  DO: 'Disciplinar obligatoria',
  DOpt: 'Disciplinar optativa',
  LE: 'Libre elección',
  TG: 'Trabajo de grado',
  NIV: 'Nivelación',
}

/**
 * Créditos exigidos por componente (regla 11). Nivelación no forma parte de
 * los 180 del plan. Acuerdo 030 de 2016: fundamentación 59 (49 obligatorios
 * + 10 optativos: Física 4, Herramientas 3, Ciencias económicas 3),
 * disciplinar 85 (76 obligatorios + 3 optativos de Construcciones rurales +
 * 6 de trabajo de grado) y libre elección 36. 49+10+76+3+36+6 = 180, lo
 * mismo que reporta el resumen de créditos del SIA. (La malla en PDF dice
 * "disciplinar optativo 9" porque cuenta ahí el trabajo de grado.)
 */
export const EXIGIDOS: Record<Componente, number> = {
  FO: 49,
  FOpt: 10,
  DO: 76,
  DOpt: 3,
  LE: 36,
  TG: 6,
  NIV: 16,
}

/**
 * Catálogo del plan de estudios (Acuerdo 030 de 2016 del Consejo de
 * Facultad de Ingeniería). Prerrequisitos (`p`, todos de matrícula) y
 * umbrales de créditos verificados contra el acuerdo; el semestre sugerido
 * (`s`) y el orden dentro de cada semestre, contra la malla curricular 2021.
 * En `p`, 'A|B' significa "A o B". Matemáticas básicas y Lecto-escritura
 * (1000002, no incluida: no fue asignada) son la nivelación por examen de
 * admisión; Inglés I–IV, la de idioma.
 */
export const BASE: Asignatura[] = [
  // I
  { c: '2016635', n: 'Introducción a la ingeniería agrícola', cr: 3, k: 'DO', s: 1, p: [] },
  { c: '1000004', n: 'Cálculo diferencial', cr: 4, k: 'FO', s: 1, p: ['1000001'] },
  { c: '1000024', n: 'Principios de química', cr: 3, k: 'FO', s: 1, p: [] },
  { c: '1000009', n: 'Biología general', cr: 3, k: 'FO', s: 1, p: [] },
  { c: '2015711', n: 'Dibujo básico', cr: 3, k: 'FO', s: 1, p: [] },
  // II
  { c: '1000003', n: 'Álgebra lineal', cr: 4, k: 'FO', s: 2, p: ['1000004'] },
  { c: '1000005', n: 'Cálculo integral', cr: 4, k: 'FO', s: 2, p: ['1000004'] },
  { c: '1000019', n: 'Fundamentos de mecánica', cr: 4, k: 'FO', s: 2, p: ['1000004'] },
  { c: '2015734', n: 'Programación de computadores', cr: 3, k: 'FO', s: 2, p: [] },
  // III
  { c: '1000006', n: 'Cálculo en varias variables', cr: 4, k: 'FO', s: 3, p: ['1000005', '1000003'] },
  { c: '1000013', n: 'Probabilidad y estadística fundamental', cr: 3, k: 'FO', s: 3, p: ['1000004'] },
  { c: '2026134', n: 'Estática', cr: 3, k: 'DO', s: 3, p: ['1000003', '1000019'] },
  { c: '2015958', n: 'Geomática básica', cr: 4, k: 'DO', s: 3, p: ['2015711', '2016635'] },
  // IV
  { c: '1000007', n: 'Ecuaciones diferenciales', cr: 4, k: 'FO', s: 4, p: ['1000005', '1000003'] },
  { c: '2017538', n: 'Fisiología vegetal', cr: 4, k: 'FO', s: 4, p: ['1000024'] },
  { c: '2016632', n: 'Suelos agrícolas', cr: 3, k: 'DO', s: 4, p: ['1000024', '1000009'] },
  { c: '2015703', n: 'Ingeniería económica', cr: 3, k: 'FO', s: 4, p: ['1000005'] },
  // V
  { c: '2015966', n: 'Mecánica de fluidos', cr: 4, k: 'DO', s: 5, p: ['1000006', '1000007', '2026134'] },
  // Las dos opciones piden Fundamentos de mecánica más Cálculo integral (Electricidad) o Ecuaciones diferenciales
  // (Oscilaciones); con Cálculo integral basta para la que se recomienda.
  { c: 'OPT-FIS', n: 'Optativa de Física', cr: 4, k: 'FOpt', s: 5, p: ['1000019', '1000005'], opt: true },
  { c: '2015968', n: 'Mecánica de sólidos', cr: 4, k: 'DO', s: 5, p: ['1000006', '2026134'] },
  { c: '2015741', n: 'Termodinámica', cr: 3, k: 'DO', s: 5, p: ['1000004'] },
  // POO pide Programación; las otras cuatro, Ecuaciones diferenciales.
  { c: 'OPT-HER', n: 'Optativa de herramientas informáticas', cr: 3, k: 'FOpt', s: 5, p: ['2015734|1000007'], opt: true },
  // VI
  { c: '2015961', n: 'Hidráulica básica', cr: 4, k: 'DO', s: 6, p: ['2015966'] },
  { c: '2015969', n: 'Mecánica de suelos', cr: 3, k: 'DO', s: 6, p: ['2015968', '2016632'] },
  { c: '2015941', n: 'Análisis estructural básico', cr: 3, k: 'DO', s: 6, p: ['2015968'] },
  { c: '2016631', n: 'Elementos de máquinas agrícolas', cr: 3, k: 'DO', s: 6, p: ['2015968'] },
  { c: '2016643', n: 'Transferencia de calor y masa', cr: 3, k: 'DO', s: 6, p: ['2015741'] },
  // VII
  { c: '2016634', n: 'Ingeniería de riegos', cr: 3, k: 'DO', s: 7, p: ['2015961', '2016632'] },
  { c: '2015978', n: 'Hidrología', cr: 3, k: 'DO', s: 7, p: ['1000013', '2015966'] },
  { c: '2016627', n: 'Diseño de estructuras de concreto', cr: 3, k: 'DO', s: 7, p: ['2015941'] },
  { c: '2016633', n: 'Fuentes de potencia en la agricultura', cr: 3, k: 'DO', s: 7, p: ['2016631'] },
  { c: '2016638', n: 'Poscosecha de frutas y hortalizas', cr: 3, k: 'DO', s: 7, p: ['2016643', '2017538'] },
  // VIII
  { c: '2016628', n: 'Diseño de sistemas de riego', cr: 3, k: 'DO', s: 8, p: ['2016634', '2015958'] },
  { c: '2016629', n: 'Drenaje de tierras agrícolas', cr: 3, k: 'DO', s: 8, p: ['2016634', '2015978'] },
  { c: 'OPT-CR', n: 'Optativa de construcciones rurales', cr: 3, k: 'DOpt', s: 8, p: ['2016627'], opt: true },
  { c: '2016636', n: 'Máquinas agrícolas', cr: 3, k: 'DO', s: 8, p: ['2016633'] },
  { c: '2016639', n: 'Poscosecha de granos y semillas', cr: 3, k: 'DO', s: 8, p: ['2016638'] },
  { c: '2015702', n: 'Gerencia y gestión de proyectos', cr: 3, k: 'FO', s: 8, p: ['2015703'] },
  // IX
  { c: '2016630', n: 'Electrotecnia', cr: 3, k: 'DO', s: 9, p: [], minCrDisciplinar: 40 },
  { c: '2024045', n: 'Taller de proyectos interdisciplinarios', cr: 3, k: 'DO', s: 9, p: [], minCrDisciplinar: 65 },
  // La agrupación Ciencias Económicas y Administrativas es de fundamentación (Acuerdo 030).
  { c: 'OPT-CEA', n: 'Optativa de ciencias económicas', cr: 3, k: 'FOpt', s: 9, p: ['2015702'], opt: true },
  // X
  { c: '2016626', n: 'Control en biosistemas', cr: 3, k: 'DO', s: 10, p: ['2016630'] },
  {
    c: 'TG',
    n: 'Trabajo de grado',
    cr: 6,
    k: 'TG',
    s: 10,
    p: [],
    minCrDisciplinar: 68,
    opt: true,
    nota: 'Se inscribe como 2015372 (trabajo de grado) o 2015373 (asignaturas de posgrado); ver Optativas.',
  },
  // Nivelación
  {
    c: '1000001',
    n: 'Matemáticas básicas',
    cr: 4,
    k: 'NIV',
    s: 0,
    p: [],
    nota:
      'No se puede homologar, convalidar ni dar por equivalente (Circular 04 de 2013 de la Vicerrectoría Académica) y, por ser de nivelación, no se puede cancelar. Ni el Acuerdo 008 de 2008 ni el 030 de 2016 dicen que no se pueda repetir: confírmalo con la coordinación curricular.',
  },
  { c: '1000044', n: 'Inglés I', cr: 3, k: 'NIV', s: 0, p: [] },
  { c: '1000045', n: 'Inglés II', cr: 3, k: 'NIV', s: 0, p: [] },
  { c: '1000046', n: 'Inglés III', cr: 3, k: 'NIV', s: 0, p: [] },
  { c: '1000047', n: 'Inglés IV', cr: 3, k: 'NIV', s: 0, p: [] },
]

/**
 * Créditos sugeridos de libre elección por semestre, según la malla 2021
 * (no son asignaturas reales del catálogo). Suman los 36 exigidos.
 */
export const LE_SLOTS: Record<number, number> = {
  1: 2,
  2: 3,
  3: 4,
  4: 3,
  6: 3,
  7: 3,
  9: 9,
  10: 9,
}

/** Opciones reales detrás de cada plantilla de optativa (`OPT-*`, `TG`). */
export const OPTATIVAS: GrupoOptativas[] = [
  {
    slot: 'OPT-FIS',
    t: 'Física — exigidos 8, obligatorios 4 (Fund. de mecánica), optativos 4',
    l: [
      {
        c: '1000017',
        n: 'Fundamentos de electricidad y magnetismo',
        cr: 4,
        rec: 'Es la base directa de Electrotecnia y de Control en biosistemas. Es la opción lógica para ti.',
      },
      {
        c: '1000020',
        n: 'Fundamentos de oscilaciones, ondas y óptica',
        cr: 4,
        rec: 'Cumple el requisito, pero llegas a Electrotecnia sin la base de circuitos.',
      },
    ],
  },
  {
    slot: 'OPT-HER',
    t: 'Herramientas informáticas — exigidos 6, obligatorios 3 (Programación), optativos 3',
    l: [
      { c: '2015970', n: 'Métodos numéricos', cr: 3, rec: 'La más útil para fluidos, estructuras y riego. Recomendada.' },
      { c: '2017293', n: 'Modelación matemática', cr: 3, rec: 'Buena para PlantyLink y control; exige más matemática.' },
      { c: '2016375', n: 'Programación orientada a objetos', cr: 3, rec: 'Con tu experiencia es nota fácil, pero no aprendes nada nuevo.' },
      { c: '2015942', n: 'Aplicación de elementos finitos', cr: 3, rec: 'Muy específica de estructuras; solo si te vas por construcciones.' },
      { c: '2025970', n: 'Modelos y simulación', cr: 3, rec: 'Alternativa a Modelación, más aplicada.' },
    ],
  },
  {
    slot: 'OPT-CEA',
    t: 'Ciencias económicas y administrativas — exigidos 9, obligatorios 6, optativos 3',
    l: [
      { c: '2015695', n: 'Diseño, gestión y evaluación de proyectos', cr: 3, rec: 'Encaja con Gerencia y con proyectos reales tipo Camerata/PlantyLink.' },
      { c: '2016741', n: 'Finanzas', cr: 3, rec: 'Útil si quieres emprender con PlantyLink.' },
      { c: '2015700', n: 'Fundamentos de contabilidad financiera', cr: 3 },
      { c: '2015698', n: 'Administración de empresas', cr: 3 },
      { c: '2015699', n: 'Administración de mercados', cr: 3 },
      { c: '2015694', n: 'Derecho laboral', cr: 3, rec: 'Práctica dado lo que has vivido con el reglamento de Sydicol.' },
      { c: '2016592', n: 'Economía general', cr: 3 },
      { c: '2016587', n: 'Competitividad, productividad y benchmarking', cr: 3 },
      { c: '2015701', n: 'Gerencia de recursos humanos', cr: 3 },
      { c: '2016597', n: 'Gerencia y planeación estratégica', cr: 3 },
      { c: '2016598', n: 'Gestión ambiental empresarial', cr: 3 },
      { c: '2016602', n: 'Investigación de mercados', cr: 3 },
      { c: '2015704', n: 'Mercadeo internacional', cr: 3 },
      { c: '2016046', n: 'Mercados I', cr: 4 },
      { c: '2016056', n: 'Teoría de la decisión', cr: 4 },
      { c: '2016609', n: 'Seguridad industrial', cr: 3 },
      { c: '2016610', n: 'Sistemas de costos', cr: 4 },
    ],
  },
  {
    slot: 'OPT-CR',
    t: 'Construcciones rurales — exigidos 9, obligatorios 6, optativos 3',
    l: [
      { c: '2016625', n: 'Construcciones rurales: manejo ambiental', cr: 3 },
      { c: '2023219', n: 'Construcciones rurales: materiales y administración de obra', cr: 3, rec: 'Más cerca de tu interés en infraestructura/obra.' },
    ],
  },
  {
    slot: 'TG',
    t: 'Trabajo de grado — exigidos 6',
    l: [
      { c: '2015372', n: 'Trabajo de grado', cr: 6 },
      { c: '2015373', n: 'Trabajo de grado – asignaturas de posgrado', cr: 6, rec: 'Cursar materias de maestría como trabajo de grado; sirve si quieres seguir a posgrado.' },
    ],
  },
]
