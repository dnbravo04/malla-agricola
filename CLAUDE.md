# Malla agrícola — contexto para trabajar en este repo

App personal (un solo usuario) para trackear la carrera de Ingeniería Agrícola en la UNAL. El prototipo funcional (`malla_agricola_4.html`, fuera de este repo) es la especificación: no se reinventa, se porta y se mejora donde se indique en cada hito.

Filosofía: poco código que se entienda, no arquitectura elegante. Si dudas entre una abstracción y repetir tres líneas, repite las tres líneas. Sin Redux, sin React Query, sin backend propio: Firestore hace de backend, un solo usuario.

## Las 12 reglas de negocio (`src/domain/logic.ts`, probadas en `logic.test.ts`)

1. **PAPA** = Σ(nota×créditos)/Σ(créditos) sobre aprobadas y reprobadas con nota numérica. Las reprobadas cuentan y arrastran el promedio.
2. Aprobadas por **validación por suficiencia** no tienen nota y no entran al PAPA ni al denominador.
3. Asignaturas **en curso** no entran al PAPA real, sí a un PAPA proyectado aparte (con el promedio de lo ya evaluado).
4. **Nivelación** cuenta en el PAPA pero no en los 180 créditos del plan. Dos contadores: `creditosAprobadosDelPlan` (180, sin nivelación) y `creditosTotalesEstudiante` (196, con nivelación).
5. Aprobado = nota **≥ 3.0**.
6. Proyección de una asignatura en curso: promedio de lo evaluado, y nota necesaria para cerrar en un objetivo (3.0 o la meta de PAPA). Si da > 5.0 ya no alcanza; si da ≤ 0 ya está asegurado.
7. Los pesos de las evaluaciones deberían sumar 100; si no, se **advierte, no se bloquea**.
8. Estado de una asignatura: la del historial si hay registro (`aprobada`/`reprobada`/`curso`/`cancelada`); si no, `disponible` si cumple prerrequisitos (y el mínimo de créditos si aplica), si no `bloqueada`.
9. Asistencia: faltas máximas = `floor(sesiones × tope% / 100)`. Pasarse implica nota final 0.0. Tope institucional 20%, editable por asignatura (algunas exigen más, p. ej. 15%).
10. Cupo de créditos: disponibles = cupo total − créditos pendientes por aprobar. Cada reprobada o cancelada consume cupo aparte del avance normal. Limitación conocida: no se reconstruye el historial completo de intentos (ver DECISIONES.md).
11. Créditos exigidos por tipología (`EXIGIDOS` en `data.ts`): FO 49, FOpt 10, DO 76, DOpt 9, LE 36, TG 6 (total 180) + NIV 16 aparte.
12. Planeación: al validar el periodo `i` de un plan, se asume aprobado todo lo de los periodos anteriores del plan más lo aprobado/en curso hoy. Se marca inválido lo que no cumpla prerrequisitos en ese orden, y se avisa si un periodo excede el tope de créditos.

## Convención `fuente: 'confirmado' | 'inferido'`

**Nunca se muestra un dato inferido como si viniera del SIA.** No hay integración con el SIA (no tiene API pública, no se van a poner credenciales institucionales en la app) — todo prerrequisito, horario y fecha reconstruido de la estructura estándar del plan es `'inferido'` por defecto.

- **Prerrequisitos**: el catálogo (`data.ts`, `Asignatura.p`) es siempre inferido. Se vuelve `'confirmado'` únicamente cuando el usuario lo edita a mano en Ajustes (`fuentePrerrequisitos` en `logic.ts`) — se asume que en ese momento lo revisó contra su SIA real.
- **Horario** (`BloqueHorario.fuenteD`) y **fechas de evaluación** (`Evaluacion.fuenteF`): mismo criterio, se resuelve en el Hito 1 cuando se construya la pantalla de horario/semestre.

Los menos confiables del catálogo actual (documentado en `data.ts` vía `nota` o para tu propia verificación): el prerrequisito de Álgebra lineal, el de Suelos agrícolas, y los umbrales `minCr` de Taller de proyectos interdisciplinarios (100 cr) y Trabajo de grado (144 cr).

## Estructura

- `src/domain/types.ts` — tipos del dominio.
- `src/domain/data.ts` — catálogo estático del plan (`BASE`, `OPTATIVAS`, `LE_SLOTS`, `EXIGIDOS`, `COMP`).
- `src/domain/logic.ts` — funciones puras, sin dependencias de UI ni de Firebase.
- `src/domain/logic.test.ts` — un `describe` por regla.

- `src/storage` — persistencia. `usePersistedState` es el único hook que habla con IndexedDB (vía `idb-keyval`); `AppStateContext` junta las 5 secciones (`config`, `historial`, `semestre`, `plan`, `catalogo` — misma forma que tendrán los documentos de Firestore en Hito 2). En Hito 2, este es el archivo que cambia de adaptador; las pantallas no deberían tener que tocarse.
- `src/components` — UI compartida. `useDraftValue` es el hook a usar en **cualquier** input de texto/número: estado local, confirma en blur/Enter. No controlar un input directo contra el estado global — así se perdió el foco en el prototipo.
- `src/features/*` — una pantalla por carpeta. Los ítems de un periodo del plan (`SemestrePlan.c`) se identifican por posición, no por código, porque 'LE' se repite.
- `src/lib/firebase.ts` + `AuthContext.tsx` — Firebase (Hito 2). `firebaseListo` es false sin `.env.local`; ahí `auth`/`db` quedan `undefined` a propósito, así que nada debe asumir que existen sin antes checar `uid`/`firebaseListo`. `useSectionState` (en `storage/`) decide IndexedDB vs Firestore por sección según haya `uid` o no — las pantallas no lo saben, solo usan `useAppState()`.
- `src/sw.ts` — el único service worker (Hito 3): precache de Workbox + push de Firebase Messaging juntos (`vite-plugin-pwa` en modo `injectManifest`, no `generateSW`). Tiene su propio `tsconfig.sw.json` (lib `WebWorker`) — no se puede type-checkear junto con el resto de `src/` porque los globals de página y de service worker chocan. `functions/` es un proyecto de Node aparte (Cloud Function programada de los recordatorios); no comparte código con el app Vite a propósito, ver DECISIONES.md.

