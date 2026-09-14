# Malla agrícola — tracker de carrera

App personal (PWA) para trackear la carrera de Ingeniería Agrícola en la UNAL: historial académico, PAPA, prerrequisitos, planeación de semestres, notas y asistencia del semestre en curso.

Stack: Vite + React 18 + TypeScript + Tailwind CSS + Firebase (Auth/Firestore/Hosting) + Vitest. Sin backend propio, sin librerías de manejo de estado — un solo usuario, datos pequeños.

## Desarrollo

```bash
npm install
npm run dev      # servidor de desarrollo
npm test         # tests de src/domain (lógica pura, sin interfaz todavía)
npm run lint      # ESLint
npm run build     # type-check + build de producción
```

## Estado del proyecto

- **Hito 0**: catálogo del plan de estudios y lógica de dominio (`src/domain`), con tests de las 12 reglas de negocio.
- **Hito 1**: paridad funcional con el prototipo — las 7 pantallas, persistencia local (IndexedDB), importador del respaldo del prototipo.
- **Hito 2 (siguiente)**: Firebase (Auth, Firestore, offline, PWA, Hosting).
- **Hito 3**: mejoras sobre el prototipo (faltas con fecha, notificaciones, historial de PAPA, exportar, lector de programas).

Ver `CLAUDE.md` para las reglas de negocio y `DECISIONES.md` para decisiones técnicas tomadas sobre la marcha.

## Configurar Firebase (a partir del Hito 2)

_Pendiente — se documenta cuando se implemente el Hito 2._
