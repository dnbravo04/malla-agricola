# Malla agrícola — tracker de carrera

App personal (PWA) para trackear la carrera de Ingeniería Agrícola en la UNAL: historial académico, PAPA, prerrequisitos, planeación de semestres, notas y asistencia del semestre en curso.

Stack: Vite + React 18 + TypeScript + Tailwind CSS + Firebase (Auth/Firestore/Hosting) + Vitest. Sin backend propio, sin librerías de manejo de estado — un solo usuario, datos pequeños.

## Desarrollo

```bash
npm install
npm run dev      # servidor de desarrollo
npm test         # tests (lógica pura de src/domain, principalmente)
npm run lint      # ESLint
npm run build     # type-check + build de producción
```

La app es 100% usable sin Firebase configurado — funciona en modo invitado con IndexedDB local. Firebase solo hace falta para iniciar sesión y sincronizar entre dispositivos.

## Estado del proyecto

- **Hito 0**: catálogo del plan de estudios y lógica de dominio (`src/domain`), con tests de las 12 reglas de negocio.
- **Hito 1**: paridad funcional con el prototipo — las 7 pantallas, persistencia local (IndexedDB), importador del respaldo del prototipo.
- **Hito 2**: Firebase — Auth con Google, Firestore con offline y tiempo real, PWA instalable, Hosting.
- **Hito 3 (siguiente)**: mejoras sobre el prototipo (faltas con fecha, notificaciones, historial de PAPA, exportar, lector de programas).

Ver `CLAUDE.md` para las reglas de negocio y `DECISIONES.md` para decisiones técnicas tomadas sobre la marcha.

## Configurar Firebase desde cero

1. **Crear el proyecto** en [console.firebase.google.com](https://console.firebase.google.com) → "Agregar proyecto". El plan gratuito (Spark) alcanza.
2. **Authentication** → pestaña "Sign-in method" → habilitar **Google**.
3. **Firestore Database** → "Crear base de datos" → modo producción (las reglas de este repo ya restringen todo por usuario) → elegir la región más cercana.
4. **Registrar una app web**: en la página principal del proyecto, ícono `</>` → nombre cualquiera → "Registrar app". Firebase muestra un objeto `firebaseConfig` con `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId` — **son públicos por diseño, no son secretos**.
5. Copiar `.env.example` a `.env.local` y pegar esos valores en las variables `VITE_FIREBASE_*`.
6. **Instalar el CLI** (si no lo tienes) y enlazar el proyecto:
   ```bash
   npm install -g firebase-tools
   firebase login
   # .firebaserc ya debe apuntar al project ID; si no, firebase use --add
   ```
7. **Desplegar las reglas de Firestore** (el archivo `firestore.rules` de este repo ya trae las reglas por-usuario):
   ```bash
   firebase deploy --only firestore:rules
   ```
8. **Desplegar a Hosting**:
   ```bash
   npm run build
   firebase deploy --only hosting
   ```

`functions/` es el scaffold de Cloud Functions que crea `firebase init` por defecto — esta app no usa backend propio (Firestore hace de backend), así que no hay nada que desplegar ahí; se puede ignorar o borrar sin afectar la app.

### Estructura de datos en Firestore

```
usuarios/{uid}                      → { displayName, email, creadoEn, metaPapa, maxCr, notaSup, cupo, adic, disp }
usuarios/{uid}/datos/historial      → { est: Record<codigo, Registro>, actualizadoEn }
usuarios/{uid}/datos/semestre       → { evals, asist, horario, actualizadoEn }
usuarios/{uid}/datos/plan           → { plan, sim, actualizadoEn }
usuarios/{uid}/datos/catalogo       → { custom, pre, actualizadoEn }
```

Separado en 5 documentos (no uno solo) para que editar notas desde el celular no pise el plan que se dejó en el computador — ver `DECISIONES.md`.
