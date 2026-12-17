package app.mallaagricola.domain

// GENERADO desde src/domain/data.ts (catálogo de la malla 2016, Acuerdo 030). No editar a mano:
// si cambia data.ts, se regenera con scripts/generar_data_kt.mjs.

/** Nombre legible de cada componente/tipología. */
val COMP: Map<Componente, String> = mapOf(
    Componente.FO to "Fund. obligatoria",
    Componente.FOpt to "Fund. optativa",
    Componente.DO to "Disciplinar obligatoria",
    Componente.DOpt to "Disciplinar optativa",
    Componente.LE to "Libre elección",
    Componente.TG to "Trabajo de grado",
    Componente.NIV to "Nivelación",
)

/** Créditos exigidos por tipología (regla 11); NIV va aparte de los 180. */
val EXIGIDOS: Map<Componente, Int> = mapOf(
    Componente.FO to 49,
    Componente.FOpt to 10,
    Componente.DO to 76,
    Componente.DOpt to 3,
    Componente.LE to 36,
    Componente.TG to 6,
    Componente.NIV to 16,
)

/** Catálogo base de la malla. */
val BASE: List<Asignatura> = listOf(
        Asignatura(c = "2016635", n = "Introducción a la ingeniería agrícola", cr = 3, k = Componente.DO, s = 1, p = listOf()),
        Asignatura(c = "1000004", n = "Cálculo diferencial", cr = 4, k = Componente.FO, s = 1, p = listOf("1000001")),
        Asignatura(c = "1000024", n = "Principios de química", cr = 3, k = Componente.FO, s = 1, p = listOf()),
        Asignatura(c = "1000009", n = "Biología general", cr = 3, k = Componente.FO, s = 1, p = listOf()),
        Asignatura(c = "2015711", n = "Dibujo básico", cr = 3, k = Componente.FO, s = 1, p = listOf()),
        Asignatura(c = "1000003", n = "Álgebra lineal", cr = 4, k = Componente.FO, s = 2, p = listOf("1000004")),
        Asignatura(c = "1000005", n = "Cálculo integral", cr = 4, k = Componente.FO, s = 2, p = listOf("1000004")),
        Asignatura(c = "1000019", n = "Fundamentos de mecánica", cr = 4, k = Componente.FO, s = 2, p = listOf("1000004")),
        Asignatura(c = "2015734", n = "Programación de computadores", cr = 3, k = Componente.FO, s = 2, p = listOf()),
        Asignatura(c = "1000006", n = "Cálculo en varias variables", cr = 4, k = Componente.FO, s = 3, p = listOf("1000005", "1000003")),
        Asignatura(c = "1000013", n = "Probabilidad y estadística fundamental", cr = 3, k = Componente.FO, s = 3, p = listOf("1000004")),
        Asignatura(c = "2026134", n = "Estática", cr = 3, k = Componente.DO, s = 3, p = listOf("1000003", "1000019")),
        Asignatura(c = "2015958", n = "Geomática básica", cr = 4, k = Componente.DO, s = 3, p = listOf("2015711", "2016635")),
        Asignatura(c = "1000007", n = "Ecuaciones diferenciales", cr = 4, k = Componente.FO, s = 4, p = listOf("1000005", "1000003")),
        Asignatura(c = "2017538", n = "Fisiología vegetal", cr = 4, k = Componente.FO, s = 4, p = listOf("1000024")),
        Asignatura(c = "2016632", n = "Suelos agrícolas", cr = 3, k = Componente.DO, s = 4, p = listOf("1000024", "1000009")),
        Asignatura(c = "2015703", n = "Ingeniería económica", cr = 3, k = Componente.FO, s = 4, p = listOf("1000005")),
        Asignatura(c = "2015966", n = "Mecánica de fluidos", cr = 4, k = Componente.DO, s = 5, p = listOf("1000006", "1000007", "2026134")),
        Asignatura(c = "OPT-FIS", n = "Optativa de Física", cr = 4, k = Componente.FOpt, s = 5, p = listOf("1000019", "1000005"), opt = true),
        Asignatura(c = "2015968", n = "Mecánica de sólidos", cr = 4, k = Componente.DO, s = 5, p = listOf("1000006", "2026134")),
        Asignatura(c = "2015741", n = "Termodinámica", cr = 3, k = Componente.DO, s = 5, p = listOf("1000004")),
        Asignatura(c = "OPT-HER", n = "Optativa de herramientas informáticas", cr = 3, k = Componente.FOpt, s = 5, p = listOf("2015734|1000007"), opt = true),
        Asignatura(c = "2015961", n = "Hidráulica básica", cr = 4, k = Componente.DO, s = 6, p = listOf("2015966")),
        Asignatura(c = "2015969", n = "Mecánica de suelos", cr = 3, k = Componente.DO, s = 6, p = listOf("2015968", "2016632")),
        Asignatura(c = "2015941", n = "Análisis estructural básico", cr = 3, k = Componente.DO, s = 6, p = listOf("2015968")),
        Asignatura(c = "2016631", n = "Elementos de máquinas agrícolas", cr = 3, k = Componente.DO, s = 6, p = listOf("2015968")),
        Asignatura(c = "2016643", n = "Transferencia de calor y masa", cr = 3, k = Componente.DO, s = 6, p = listOf("2015741")),
        Asignatura(c = "2016634", n = "Ingeniería de riegos", cr = 3, k = Componente.DO, s = 7, p = listOf("2015961", "2016632")),
        Asignatura(c = "2015978", n = "Hidrología", cr = 3, k = Componente.DO, s = 7, p = listOf("1000013", "2015966")),
        Asignatura(c = "2016627", n = "Diseño de estructuras de concreto", cr = 3, k = Componente.DO, s = 7, p = listOf("2015941")),
        Asignatura(c = "2016633", n = "Fuentes de potencia en la agricultura", cr = 3, k = Componente.DO, s = 7, p = listOf("2016631")),
        Asignatura(c = "2016638", n = "Poscosecha de frutas y hortalizas", cr = 3, k = Componente.DO, s = 7, p = listOf("2016643", "2017538")),
        Asignatura(c = "2016628", n = "Diseño de sistemas de riego", cr = 3, k = Componente.DO, s = 8, p = listOf("2016634", "2015958")),
        Asignatura(c = "2016629", n = "Drenaje de tierras agrícolas", cr = 3, k = Componente.DO, s = 8, p = listOf("2016634", "2015978")),
        Asignatura(c = "OPT-CR", n = "Optativa de construcciones rurales", cr = 3, k = Componente.DOpt, s = 8, p = listOf("2016627"), opt = true),
        Asignatura(c = "2016636", n = "Máquinas agrícolas", cr = 3, k = Componente.DO, s = 8, p = listOf("2016633")),
        Asignatura(c = "2016639", n = "Poscosecha de granos y semillas", cr = 3, k = Componente.DO, s = 8, p = listOf("2016638")),
        Asignatura(c = "2015702", n = "Gerencia y gestión de proyectos", cr = 3, k = Componente.FO, s = 8, p = listOf("2015703")),
        Asignatura(c = "2016630", n = "Electrotecnia", cr = 3, k = Componente.DO, s = 9, p = listOf(), minCrDisciplinar = 40),
        Asignatura(c = "2024045", n = "Taller de proyectos interdisciplinarios", cr = 3, k = Componente.DO, s = 9, p = listOf(), minCrDisciplinar = 65),
        Asignatura(c = "OPT-CEA", n = "Optativa de ciencias económicas", cr = 3, k = Componente.FOpt, s = 9, p = listOf("2015702"), opt = true),
        Asignatura(c = "2016626", n = "Control en biosistemas", cr = 3, k = Componente.DO, s = 10, p = listOf("2016630")),
        Asignatura(c = "TG", n = "Trabajo de grado", cr = 6, k = Componente.TG, s = 10, p = listOf(), minCrDisciplinar = 68, nota = "Se inscribe como 2015372 (trabajo de grado) o 2015373 (asignaturas de posgrado); ver Optativas.", opt = true),
        Asignatura(c = "1000001", n = "Matemáticas básicas", cr = 4, k = Componente.NIV, s = 0, p = listOf(), unicaVez = true, nota = "Una sola oportunidad: si se reprueba, la nota queda y no se vuelve a cursar (confirmado por el estudiante; el Acuerdo 008 y el 030 no lo dicen). Tampoco se homologa, convalida ni da por equivalente (Circular 04 de 2013) ni se cancela."),
        Asignatura(c = "1000044", n = "Inglés I", cr = 3, k = Componente.NIV, s = 0, p = listOf()),
        Asignatura(c = "1000045", n = "Inglés II", cr = 3, k = Componente.NIV, s = 0, p = listOf()),
        Asignatura(c = "1000046", n = "Inglés III", cr = 3, k = Componente.NIV, s = 0, p = listOf()),
        Asignatura(c = "1000047", n = "Inglés IV", cr = 3, k = Componente.NIV, s = 0, p = listOf()),
)

/** Créditos de libre elección sugeridos por semestre. */
val LE_SLOTS: Map<Int, Int> = mapOf(
    1 to 2,
    2 to 3,
    3 to 4,
    4 to 3,
    6 to 3,
    7 to 3,
    9 to 9,
    10 to 9,
)

/** Opciones de cada plantilla de optativa. */
val OPTATIVAS: List<GrupoOptativas> = listOf(
        GrupoOptativas(
            slot = "OPT-FIS",
            t = "Física — exigidos 8, obligatorios 4 (Fund. de mecánica), optativos 4",
            l = listOf(
                OpcionOptativa(c = "1000017", n = "Fundamentos de electricidad y magnetismo", cr = 4, rec = "Es la base directa de Electrotecnia y de Control en biosistemas. Es la opción lógica para ti."),
                OpcionOptativa(c = "1000020", n = "Fundamentos de oscilaciones, ondas y óptica", cr = 4, rec = "Cumple el requisito, pero llegas a Electrotecnia sin la base de circuitos."),
            ),
        ),
        GrupoOptativas(
            slot = "OPT-HER",
            t = "Herramientas informáticas — exigidos 6, obligatorios 3 (Programación), optativos 3",
            l = listOf(
                OpcionOptativa(c = "2015970", n = "Métodos numéricos", cr = 3, rec = "La más útil para fluidos, estructuras y riego. Recomendada."),
                OpcionOptativa(c = "2017293", n = "Modelación matemática", cr = 3, rec = "Buena para PlantyLink y control; exige más matemática."),
                OpcionOptativa(c = "2016375", n = "Programación orientada a objetos", cr = 3, rec = "Con tu experiencia es nota fácil, pero no aprendes nada nuevo."),
                OpcionOptativa(c = "2015942", n = "Aplicación de elementos finitos", cr = 3, rec = "Muy específica de estructuras; solo si te vas por construcciones."),
                OpcionOptativa(c = "2025970", n = "Modelos y simulación", cr = 3, rec = "Alternativa a Modelación, más aplicada."),
            ),
        ),
        GrupoOptativas(
            slot = "OPT-CEA",
            t = "Ciencias económicas y administrativas — exigidos 9, obligatorios 6, optativos 3",
            l = listOf(
                OpcionOptativa(c = "2015695", n = "Diseño, gestión y evaluación de proyectos", cr = 3, rec = "Encaja con Gerencia y con proyectos reales tipo Camerata/PlantyLink."),
                OpcionOptativa(c = "2016741", n = "Finanzas", cr = 3, rec = "Útil si quieres emprender con PlantyLink."),
                OpcionOptativa(c = "2015700", n = "Fundamentos de contabilidad financiera", cr = 3),
                OpcionOptativa(c = "2015698", n = "Administración de empresas", cr = 3),
                OpcionOptativa(c = "2015699", n = "Administración de mercados", cr = 3),
                OpcionOptativa(c = "2015694", n = "Derecho laboral", cr = 3, rec = "Práctica dado lo que has vivido con el reglamento de Sydicol."),
                OpcionOptativa(c = "2016592", n = "Economía general", cr = 3),
                OpcionOptativa(c = "2016587", n = "Competitividad, productividad y benchmarking", cr = 3),
                OpcionOptativa(c = "2015701", n = "Gerencia de recursos humanos", cr = 3),
                OpcionOptativa(c = "2016597", n = "Gerencia y planeación estratégica", cr = 3),
                OpcionOptativa(c = "2016598", n = "Gestión ambiental empresarial", cr = 3),
                OpcionOptativa(c = "2016602", n = "Investigación de mercados", cr = 3),
                OpcionOptativa(c = "2015704", n = "Mercadeo internacional", cr = 3),
                OpcionOptativa(c = "2016046", n = "Mercados I", cr = 4),
                OpcionOptativa(c = "2016056", n = "Teoría de la decisión", cr = 4),
                OpcionOptativa(c = "2016609", n = "Seguridad industrial", cr = 3),
                OpcionOptativa(c = "2016610", n = "Sistemas de costos", cr = 4),
            ),
        ),
        GrupoOptativas(
            slot = "OPT-CR",
            t = "Construcciones rurales — exigidos 9, obligatorios 6, optativos 3",
            l = listOf(
                OpcionOptativa(c = "2016625", n = "Construcciones rurales: manejo ambiental", cr = 3),
                OpcionOptativa(c = "2023219", n = "Construcciones rurales: materiales y administración de obra", cr = 3, rec = "Más cerca de tu interés en infraestructura/obra."),
            ),
        ),
        GrupoOptativas(
            slot = "TG",
            t = "Trabajo de grado — exigidos 6",
            l = listOf(
                OpcionOptativa(c = "2015372", n = "Trabajo de grado", cr = 6),
                OpcionOptativa(c = "2015373", n = "Trabajo de grado – asignaturas de posgrado", cr = 6, rec = "Cursar materias de maestría como trabajo de grado; sirve si quieres seguir a posgrado."),
            ),
        ),
)
