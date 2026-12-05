# Entrega incremental — Fisio-Citas

## Estado vigente: módulos maestros mock

Alcance autorizado tras verificar las tablas y publicar
`docs/coordinacion/contrato-modulos-maestros.md`. Se incorporan Pacientes,
Fisioterapeutas y Servicios, conservando login, cuatro paneles, roles y estilo.

### Decisiones que rigen esta entrega

- Antecedentes médicos de Administrador: **bloqueados**. Recepción nunca recibe
  clínica. Fisioterapeuta relacionado y Paciente propio mantienen la lectura
  documentada, sin permiso de edición clínica en estos maestros.
- Recepción solo consulta profesionales activos y jornadas activas de referencia;
  no crea, edita ni cambia su estado, ni recibe contacto de gestión. Diferencia
  aprobada respecto a Django, que queda intacto; la futura API deberá respetarla.
- Altas ficticias sin nuevos accesos demo ni envío de credenciales. Validadores
  de contraseña con lógica y datos estáticos verificables; las claves se descartan.
- Correo profesional máximo **254**, decisión expresa frente al form heredado320.
- Horarios son jornadas de referencia, **no turnos reservables ni disponibilidad
  de citas calculada**. Gestión de jornadas/citas permanece fuera de alcance.

### Estado y evidencias de maestros

| Responsable | Entrega | Evidencia |
| --- | --- | --- |
| Arquitectura | Contrato previo aprobado, capas y store único entregados; 28 pruebas nuevas y 21 regresiones aprobadas; 22.329 vectores de contraseña contrastados | `docs/reportes/02-maestros.md` |
| UI | FormField ampliado compatible: textarea, checkbox y atributos numéricos; 5 comprobaciones SSR aprobadas | `docs/reportes/03-maestros.md`, `docs/contratos/ui/maestros.md` |
| CRUD | Once páginas, búsquedas/listas/detalles/formularios/estados y jornadas; 5 pruebas de presentación y 11 exports SSR comprobados | `docs/reportes/06-maestros.md` |
| Navegación | 14 rutas con guardas, sidebar contextual y expediente propio; 24 pruebas de navegación aprobadas | `docs/reportes/07-maestros.md` |
| QA | Verificación de navegador reanudada tras interrupción del usuario; no se anticipa aprobación | `docs/qa/modulos-maestros.md` al finalizar |

Orquestación repitió `npm run build` desde `frontend/` tras reanudar: **correcto**, 62 módulos,
JS 515.23 kB (gzip 171.58 kB), CSS 49.81 kB (gzip 9.41 kB). Avisos no bloqueantes:
chunk principal >500 kB y dos directivas `use client` de React Router. No se
ocultan ni se afirma que el build compruebe flujos.

Orquestación ejecutó la suite conjunta después de actualizar, con autorización,
la aserción antigua que exigía exactamente cuatro métodos en `services`. Ahora
se exige conservar los cuatro métodos previos sin prohibir los maestros aprobados;
no se retiraron pruebas ni se desactivó cobertura.

```powershell
cd frontend
node --test --test-timeout=20000 tests/architecture-functional.test.js tests/architecture-masters.test.js tests/architecture-masters-password.test.js src/features/auth/session-controller.test.js src/features/dashboard/presentation.test.js src/features/navigation/routes.test.js src/features/masters/presentation.test.js
```

Resultado real: **86 pruebas aprobadas, 0 fallos, 0 omitidas**. La comparación de
contraseñas comprende 22.329 vectores con Python stdlib y el corpus público de
Django; no ejecuta Django ni demuestra equivalencia exhaustiva de todos los
strings/versiones Unicode. El informe de Arquitectura documenta procedencia y límites.

### Reanudación de la verificación interrumpida

Se conservaron implementación, contratos y arneses QA existentes. Al retomar no
existía todavía `docs/qa/modulos-maestros.md`: no se atribuye a la ejecución
interrumpida una aprobación de navegador no documentada.

Orquestación amplió la ejecución a los cinco tests SSR de FormField y los cinco
tests QA de permisos/ausencia de credenciales ya presentes:

```powershell
node --test --test-timeout=20000 tests/architecture-functional.test.js tests/architecture-masters.test.js tests/architecture-masters-password.test.js tests/qa-masters-security.test.js src/features/auth/session-controller.test.js src/features/dashboard/presentation.test.js src/features/navigation/routes.test.js src/features/masters/presentation.test.js src/shared/ui/FormField.test.mjs
```

Resultado: **96/96 aprobadas, 0 fallos, 0 omitidas**. Son las 86 anteriores más diez
comprobaciones existentes; no implica implementar nuevas funcionalidades.
La verificación de navegador se reanuda sobre los arneses conservados. Únicamente
se autoriza corregir defectos reproducidos, por el propietario del archivo;
los contratos aprobados no se modifican.

Al reanudar ya había archivos frontend/documentación preparados en el índice de Git.
Se conserva ese estado del usuario: no se realiza `git add`, reset, commit ni push.

Orquestación comparó SHA256 de los **81 templates** con sus originales:
**0 diferencias**. `git diff --name-only` no muestra cambios de archivos existentes
seguidos por Git. No se ejecutaron Django, migraciones ni las 483 pruebas históricas.

Arranque y cuentas demo permanecen iguales (`frontend/README.md`). Mutaciones
maestros solo en memoria de la instancia: logout conserva cambios ficticios,
recargar reinicia datos y sesión. No se conectó Django ni una API.

---

## Historial: primera entrega funcional mock

El usuario amplió el alcance del catálogo técnico: login simulado de cuatro roles,
cuatro paneles independientes, sidebar y rutas protegidas mock. El contenido de
la entrega técnica anterior se conserva más abajo como historial, no como
restricción vigente de esta etapa.

### Módulos y responsables

| Responsable | Entregado | Evidencia |
| --- | --- | --- |
| Arquitectura | Esquema login, errores, casos de uso, DI, repositorios y fixtures mock, aislamiento por rol/propiedad | `docs/reportes/02-fase-funcional.md` |
| UI | FormField, PageState, estilos accesibles conservando teal/stone, Montserrat y Tailwind | `docs/reportes/03-fase-funcional.md` |
| Autenticación | Login validado, cuatro demos públicas, AuthProvider/useAuth, logout y sesión en memoria | `docs/reportes/04-fase-funcional.md` |
| Dashboard | Cuatro variantes, métricas desde casos de uso, agenda propia, carga/vacío/error/reintento | `docs/reportes/05-fase-funcional.md` |
| CRUD | Matriz de 81 templates y tablas para siguientes formularios; CRUD funcional todavía pendiente | `docs/reportes/06-fase-funcional.md`, `docs/contratos/crud/plan-modulos.md` |
| Navegación | Integración App, cuatro rutas de panel por rol, sidebar responsive, catálogo, 403/404 | `docs/reportes/07-fase-funcional.md` |
| QA | Alcance mock comprobado: 34/34 pruebas Node y 33/33 grupos Edge/CDP; sin defectos funcionales confirmados abiertos | `docs/qa/fase-funcional.md`, `frontend/tests/qa-browser.mjs` |

### Contratos actuales

- `docs/coordinacion/contrato-fase-funcional.md`: modelo de sesión, tabla completa de
  login, métodos de `services`, métricas trazables, rutas y exports.
- `docs/contratos/ui/fase-funcional.md`: campos y estados reutilizables.
- `docs/coordinacion/plan-fase-funcional.md`: territorios y traspaso de App a Navegación.
- Infraestructura HTTP continúa sin transferencia ni implementación. Ninguna
  pantalla consume Django; no hay API real ni fallback a mocks.

### Verificaciones de Orquestación

`npm run build` desde `frontend/` después de integrar las pantallas: **correcto**,
48 módulos, JS 300.26 kB (gzip 93.75 kB), CSS 45.68 kB (gzip 8.61 kB).
Persisten dos avisos no bloqueantes `MODULE_LEVEL_DIRECTIVE` de React Router.

Orquestación repitió la suite conjunta desde `frontend/`:

```powershell
node --test tests/architecture-functional.test.js src/features/auth/session-controller.test.js src/features/dashboard/presentation.test.js src/features/navigation/routes.test.js
```

Resultado: **34 aprobadas, 0 fallos, 0 omitidas**. QA además ejecutó
`node tests/qa-browser.mjs`: **33 grupos aprobados** en Edge headless real mediante
CDP, sin nuevas dependencias. Son grupos de acciones/aserciones, no 33 pruebas
Node adicionales. Ver informe QA para comandos, matriz y evidencias temporales.

Se comprobaron cuatro accesos/paneles, errores y validación, propiedad de datos
ficticios, bloqueo de panel ajeno, logout/Atrás/recarga, 404, escenarios y descarte
de respuestas antiguas, menú móvil a 320px y ausencia de almacenamiento o llamadas
API/Django en los recorridos observados. QA revisó nueve capturas a 320/1440px.
El navegador se probó sobre Vite dev, no sobre hosting final. Quedan pendientes
lector de pantalla, contraste medido, zoom, recorrido completo solo teclado y
otros navegadores/breakpoints. No se certifica accesibilidad completa ni seguridad
backend. No hay defectos de producto confirmados pendientes de reasignación;
las limitaciones de cobertura están asignadas en el informe QA.

Revisión `git diff --name-only` y `git status --short`: ningún archivo preexistente
seguido por Git modificado; cambios limitados a los nuevos frontend y documentos.
No se ejecutaron Django, migraciones ni las 483 pruebas históricas.

### Arranque y cuentas públicas de prueba

```powershell
cd frontend
npm run dev
```

Usuarios: `admin.demo`, `recepcion.demo`, `fisio.demo`, `paciente.demo`.
Contraseña pública común: `Demo123!`. No usar credenciales reales.
La sesión vive solo en memoria: recargar o cerrar la página termina la sesión.
Las guardas son una simulación UX, no seguridad de servidor.

### Pendientes funcionales

Registro/recuperación, CRUD de pacientes/profesionales/servicios, reserva y gestión de
citas, atención clínica, seguimiento, indicaciones, notificaciones, calificaciones
y reportes completos no se implementaron en React en esta etapa. Las capacidades
se muestran como «Pendiente», sin enlaces de operaciones inexistentes.
Sus equivalentes Django permanecen intactos.

API real requiere responsable backend y contratos aprobados. Los demás formularios
necesitan sus tablas aprobadas. Skill `ui-ux-pro-max` no disponible ni utilizada.

---

## Historial: entrega técnica anterior

Fecha: 2026-12-04. Alcance: tres auditorías pendientes y primera base técnica React
independiente con componentes compartidos. No es una migración funcional completa.

## Estado por responsable

| Responsable | Estado y evidencia |
| --- | --- |
| Orquestación | Plan publicado en `plan-integracion-react.md`; usuario aprobó «Mocks primero» |
| Arquitectura | Auditoría y base entregadas; `docs/reportes/auditoria-arquitectura.md`, `implementacion-arquitectura.md` |
| Navegación | Auditoría estática entregada: 78 rutas nombradas de módulos y 81 templates; `docs/reportes/auditoria-navegacion.md` |
| Integración API | Auditoría estática entregada; dos auxiliares JSON, no API completa; `docs/reportes/auditoria-integracion-api.md` |
| UI | Catálogo entregado; contrato `docs/contratos/ui/componentes.md` y reporte `docs/reportes/03-ui.md`; compilación correcta |
| Autenticación, Dashboard y CRUD | No ejecutados: fuera del alcance técnico inicial; no hay paridad React implementada |
| QA | No se repiten auditorías anteriores ni se declara QA visual/funcional nuevo |

No se localizaron auditorías anteriores en los documentos disponibles. Se recuperaron
el inventario de templates, el estado inicial y la evidencia histórica de QA; los tres
informes de auditoría son nuevos.

## Contratos y territorios

- `docs/coordinacion/contrato-frontend.md`: exports, restricciones y propiedad publicados
  antes de la fase UI. App consume `SharedComponentsPreview`; UI consume el catálogo
  inmutable de cuatro roles, no una sesión.
- Arquitectura conserva infraestructura; no hay traspaso HTTP ni endpoints inventados.
- UI solo edita sus componentes, estilos y documentación asignados.
- Los contratos de negocio/API en auditorías son propuestas, no contratos aprobados.

## Hallazgos y responsables pendientes

| Hallazgo | Responsable de resolución futura | Estado |
| --- | --- | --- |
| API completa y responsable backend ausentes | Usuario + responsable backend por designar | Bloquea conexión real, no catálogo técnico |
| Tablas de formularios incompletas | Arquitectura + usuario | Bloquea formularios de negocio |
| Recorridos paciente de seguimiento/indicaciones/calificación incompletos | Navegación + propietarios funcionales | Documentado; no corregido en Django |
| Diferencias brief/código en permisos clínicos administrativos y gestión por recepción | Usuario + backend | Requiere política explícita, sin cambios silenciosos |
| Logout por GET, errores HTML/JSON heterogéneos y concurrencia por confirmar | Backend + QA | Hallazgos estáticos, sin corrección autorizada |
| Skill `ui-ux-pro-max` no disponible | Orquestación | Limitación registrada; no se afirma uso |

Estos hallazgos no son pruebas dinámicas fallidas de QA ni certificación exhaustiva
de seguridad; proceden de inspección estática.

## Verificaciones efectivamente realizadas

- Arquitectura ejecutó `npm install` en `frontend/`: éxito; npm informó 0
  vulnerabilidades. No equivale a auditoría exhaustiva de seguridad.
- Orquestación ejecutó `node --version` y `npm --version`: `v26.13.1`, `11.20.0`.
- Orquestación ejecutó `git diff --name-only` y `git status --short` tras la entrega
  base: ningún archivo existente modificado; solo documentación y `frontend/` nuevos.
- UI y Orquestación ejecutaron por separado `npm run build` desde `frontend/`:
  **correcto**, Vite 8.4.1, 27 módulos; JS 265.42 kB (gzip 84.32 kB), CSS
  34.44 kB (gzip 6.27 kB). Dos advertencias no bloqueantes
  `MODULE_LEVEL_DIRECTIVE` por `"use client"` en React Router; no se ocultaron.
- Tras la entrega UI, Orquestación repitió la revisión Git: ningún archivo
  existente modificado; solo documentación y frontend nuevos. `dist/` y
  `node_modules/` quedan excluidos del seguimiento.
- Catálogo revisado por lectura de código: roles informativos, estados técnicos,
  botones con efectos en memoria y confirmación modal nativa. No se declara
  validación visual, de teclado o lector de pantalla en navegador.
- **No se ejecutaron** pruebas Django, migraciones ni comandos sobre la base clínica.
  Los **483 tests aprobados** constan como evidencia histórica Linux en
  `docs/qa/validacion-local.md`, no como resultado nuevo ni aceptación React.

## Uso y conexión futura

Desde `frontend/`: `npm install`, `npm run dev`; compilación con `npm run build` y
previsualización con `npm run preview`. Ver `frontend/README.md`.

El catálogo es un **prototipo sin conexión**, no una alternativa operativa a Django.
Los cuatro roles se conservan como valores de dominio e inventario funcional, sin
guardas ni autenticación simulada. Montserrat e iconos Google requieren red externa.

Django sigue funcionando por sus rutas y templates originales. No se ha configurado
despliegue, proxy, origen, cambio de rutas ni sustitución del frontend activo.
Para conectar API: designar responsable backend, aprobar sesión/CSRF y contratos
por capacidad, acordar origen/publicación, completar formularios y validar regresión
con datos ficticios sobre una base de pruebas aislada.
