# Decisiones técnicas

Registro de decisiones que no estaban explícitas en el pedido original, con el porqué. Una entrada por decisión, más recientes abajo.

## Hito 0

**React 18, no 19.** `npm create vite@latest` trae React 19 por defecto ahora. El pedido original fue explícito con "React 18" (lo que se asume que ya usa el prototipo), así que se fijó la versión en vez de tomar la última.

**ESLint en vez de oxlint.** El scaffold nuevo de Vite trae oxlint por defecto (más rápido, pero un ecosistema de plugins más chico). El pedido original pidió ESLint explícitamente, así que se reemplazó.

**Tailwind CSS v4** (`@tailwindcss/vite`, sin `tailwind.config.js`, tema vía `@theme` en CSS) en vez de v3. El prototipo ya define su paleta como variables CSS (`--papel`, `--tinta`, `--riego`, etc.) en `:root`; Tailwind v4 permite declarar el tema directamente en CSS con esas mismas variables (con el prefijo `--color-*`) y usarlas como utilidades (`bg-papel`, etc.), que es más directo que mantener un `tailwind.config.ts` aparte. Se aplica en Hito 1 cuando empiece la interfaz; en Hito 0 solo se instaló y se probó que compila.

**`creditosDisponibles` calculado de verdad, no un campo manual.** En el prototipo, `S.disp` era un número que el usuario copiaba a mano del SIA. La regla 10 del pedido original pide que sea `cupo total − créditos pendientes por aprobar`, así que se implementó como función pura (`creditosPendientesPorAprobar` + `creditosDisponibles` en `logic.ts`). Limitación: como el historial (`Historial`) solo guarda el último intento de cada asignatura (igual que el prototipo), si una asignatura reprobada se vuelve a aprobar más adelante, el crédito que consumió el intento fallido deja de contarse en el cupo. Reconstruir el historial completo de intentos no estaba pedido para Hito 0 — si hace falta, es candidato para el Hito 3.

**Estado `'cancelada'` agregado a `Registro` y `EstadoAsignatura`.** La regla 10 menciona explícitamente "reprobada o cancelada" consumiendo cupo, pero el prototipo no tenía ese estado modelado (solo aprobada/reprobada/curso). Se agregó al tipo para que el dato se pueda representar desde ya; la interfaz para registrarlo es un pendiente de Hito 1.

**`proyeccion()` no incluye textos en español.** El prototipo arma los mensajes ("ya no alcanzas", "ya tienes asegurado el 3.0") directamente en la función de render. Se separó en datos (`notaRequerida3`, `notaRequeridaMeta`, `claseNecesidad`) para que la lógica de dominio no tenga strings de UI — el texto se arma en Hito 1.

## Hito 1

**`disp` se queda como campo manual, no se reemplaza por el cálculo.** La arquitectura del pedido original ya listaba `disp` dentro de `config`. En vez de quitarlo porque ahora hay `creditosDisponibles()` calculado, se dejan los dos en Ajustes: el calculado (en vivo, en el KPI del encabezado y en Ajustes) y "disponibles según SIA" como referencia manual que el usuario copia — sirven para cruzar cuentas, sobre todo porque el cálculo de la app tiene la limitación de historial de intentos que ya se documentó en Hito 0.

**Sin librería de drag-and-drop en el Planeador.** Mover una asignatura entre periodos es un `<select>` "mover a periodo" por ítem, no arrastre. El pedido original ya daba esta opción como válida junto con "una librería con soporte de punteros"; se prefirió la primera por ser menos código y funcionar con el dedo y con teclado sin nada que instalar.

**Los ítems de un periodo del plan se identifican por posición, no por código.** 'LE' (libre elección) se repite varias veces dentro de un mismo periodo cuando hace falta cubrir varios cupos de 3 créditos. Si "quitar"/"mover" filtraban por código, una sola acción afectaba a todos los 'LE' del periodo a la vez. Se corrigió usando el índice dentro del arreglo `c` del periodo.

**IndexedDB vía `idb-keyval`**, un store propio (`malla-agricola` / `documentos`) con 5 claves (`config`, `historial`, `semestre`, `plan`, `catalogo`) — la misma forma que tendrán los documentos de Firestore en Hito 2.
