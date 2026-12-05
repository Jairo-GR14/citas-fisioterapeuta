# Implementación de arquitectura — fase técnica

Fecha: 2026-12-04. Responsable: 02-arquitecto.

## Autorización y alcance

Actualización del usuario: «Mocks primero», exclusivamente estructura independiente y componentes compartidos. No autoriza formularios de negocio con tablas incompletas ni integración API. No se modificaron Django, BD, templates ni pruebas históricas; no se consultaron secretos.

Contrato publicado **antes del código**: `docs/coordinacion/contrato-frontend.md`. Skill visual `ui-ux-pro-max` no disponible y no utilizado.

## Cambios y contratos

- `frontend/package.json` y `package-lock.json`: stack autorizado con versiones exactas, scripts dev/build/preview.
- `index.html`, `vite.config.js`, `.gitignore`, `README.md`: proyecto independiente; Tailwind mediante `@tailwindcss/vite`, Montserrat y Google Material Icons mediante Google Fonts.
- `src/main.jsx`: montaje StrictMode/BrowserRouter y consumo de estilos UI y Animate.css.
- `src/app/App.jsx`: consume export nombrado `SharedComponentsPreview`.
- `src/domain/roles.js`: exports `ROLES` y `ROLE_CATALOG` inmutables con cuatro roles exactos, sin autorización ni sesión.
- `src/application/prototype-status.js`: export `PROTOTYPE_STATUS`, aviso técnico sin usuario.
- `src/infrastructure/data-mode.js`: export `DATA_MODE = 'mock'`, sin repositorios, red, persistencia o fallback.
- UI recibe exclusivamente `src/shared/ui/**` y `src/styles.css`. No se crearon stubs en su territorio. Infraestructura HTTP no transferida ni implementada.

No existen entidades clínicas simuladas, formularios, dashboards, DI funcional ni esquemas inventados. Arquitectura por capas preparada de forma mínima para el alcance técnico; contratos de negocio siguen siendo candidatos documentales en la auditoría.

## Comandos realmente ejecutados

1. Consulta de entorno y versiones disponibles con `node --version`, `npm --version` y `npm view` para las siete dependencias autorizadas: Node `v26.13.1`, npm `11.20.0`.
2. Desde `frontend/`: `npm install` → código 0; **40 paquetes añadidos, 47 auditados, 0 vulnerabilidades** según salida de npm. Se generó lockfile. Esto no constituye una revisión exhaustiva de seguridad.

Versiones: React/React DOM `19.3.1`, React Router DOM `7.18.7`, Animate.css `4.1.1`, Vite `8.4.1`, Tailwind CSS y plugin Vite `4.3.5`. Sin plugin React ni dependencias adicionales: transformación JSX incluida en Vite. Los archivos de arranque de Arquitectura importan React explícitamente; esto no impone ese import a los componentes UI con runtime JSX automático.

## Compilación posterior a la entrega UI

En el aviso intermedio el build estaba pendiente de los archivos UI. Tras su entrega, el **Orquestador** ejecutó `npm run build` desde `frontend/` y comunicó resultado satisfactorio: Vite `8.4.1`, 27 módulos, 178 ms; JS 265.42 kB y CSS 34.44 kB. Arquitectura registra esa evidencia recibida, **no atribuye la ejecución a esta sesión**.

Se comunicaron dos advertencias `MODULE_LEVEL_DIRECTIVE` por directivas `'use client'` de React Router. No impidieron compilar; se conservan como limitación conocida, sin ocultarlas ni modificar UI o dependencias para suprimirlas. Compilación correcta no acredita ejecución en navegador, accesibilidad ni lógica de negocio.

El Orquestador también informó `git diff --name-only` vacío y estado con documentos/frontend nuevos. Es evidencia de su revisión, no una afirmación de repositorio limpio: los archivos nuevos sin seguimiento no aparecen en ese diff.

No se ejecutaron pruebas Django, migraciones o comandos que escriban BD. Los 483 tests OK siguen siendo evidencia histórica Linux de `docs/qa/validacion-local.md`, no resultado actual.

## Pendientes

Revisión visual, ejecución en navegador y accesibilidad efectiva por QA; responsable backend y contratos antes de API; tablas aprobadas antes de formularios de negocio. El acceso externo a Google Fonts requiere red y no es conexión a API clínica. No se garantiza tipografía/iconos offline ni despliegue SPA hasta verificarlos expresamente. No se modificó UI durante este cierre ni se diagnosticó un defecto de JSX por la sola ausencia de import default de React.
