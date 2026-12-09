# Reporte de coordinacion - Fisio-Citas

## Estado de entrega — 8 de diciembre de 2026

Fisio-Citas es una aplicación web de gestión de citas y seguimiento de fisioterapia. El frontend React/Vite utiliza la API de Django mediante sesión y CSRF; PostgreSQL 16 es el motor objetivo. La versión integrada incluye cuatro roles (administrador, recepcionista, fisioterapeuta y paciente), usuarios, expedientes, profesionales, servicios/precios, horarios, agenda, citas, consultas, valoraciones, tratamientos, progreso, recetas, notificaciones, calificaciones, reportes y gestión de cuenta propia.

**Entrega local demostrable.** La regresión de la versión funcional `de46862` se cerró con 1,174/1,174 casos aprobados (697 Django/PostgreSQL, 200 React, 80 administrador, 89 recepción, 61 fisioterapeuta, 46 paciente y un escenario integral de diez etapas). El commit `44bdd2b` publica el cierre de QA y la suite del paciente. El total corresponde a las ejecuciones del plan, no a una certificación de seguridad ni a 1,174 requisitos independientes.

Comprobaciones manuales observadas en Docker: acceso a `/login`, inicio de sesión administrativo, panel con datos Django, listado de pacientes, apertura de reportes detallados, consulta del perfil propio, contacto prioritario sin canales configurados y flujo de recuperación con correo local, acceso posterior como paciente y rechazo del enlace reutilizado. Pendientes de confirmación manual específica: guardar y recargar los cambios del perfil, consultar los cinco tipos de reportes y completar un nuevo registro público de paciente. No se consideran fallos detectados ni pruebas manuales aprobadas sin evidencia.

El entorno de entrega utiliza HTTP en `127.0.0.1:8088` y una base de despliegue separada. No introducir datos clínicos reales. El correo se captura localmente; SMTP real, canales de contacto de la clínica, TLS, configuración de exposición pública y revisión de controles contra abuso quedan fuera del despliegue local validado. Los importes finales registrados no representan cobros reales ni contabilidad.

Los ajustes de presentación posteriores a la regresión se limitan a nombre visible, títulos y textos informativos; no cambian la API, permisos, estados clínicos ni modelo de datos. Su validación se registra por separado del resultado histórico de QA.

### Equipo y entrega

Jairo: frontend React, integración y coordinación. Juan: servicios/precios, recetas/indicaciones y QA del paciente. Salazar: consultas/valoraciones y trabajo de recepción. Kevin: tratamientos/progreso y trabajo de QA de fisioterapeuta. Jairo consolidó las campañas automatizadas, las correcciones de integración y el despliegue local.

Conservar los contratos API y las evidencias originales fuera del repositorio cuando contengan capturas o artefactos de ejecución. El ZIP académico de código se crea a partir del commit final mediante `git archive`, nunca copiando toda la carpeta de trabajo. No incluir archivos de claves, bases locales, correo de recuperación, entornos virtuales ni respaldos sin rastrear. Verificar antes de entregar el contenido del ZIP y el requisito académico de infraestructura.

Referencia de resultados: `docs/qa/REPORTE_QA_FINAL.md`. El caso adicional de fisioterapeuta comunicado por Kevin no se añade al total sin evidencia revisada. Los apartados anteriores del historial de coordinación que se conservan abajo no representan pendientes actuales si ya fueron resueltos.

---

## Estado vigente al 8 de diciembre de 2026

La aplicacion React se encuentra integrada
con las APIs JSON de Django.

### Validaciones

| Suite | Resultado |
| --- | --- |
| Django PostgreSQL | 676/676 |
| Frontend React | 190/190 |
| Administrador | 80/80 |
| Recepcionista | 89/89 |
| Fisioterapeuta | 61/61 |
| Paciente historico | 37/37 |
| Integral | 1/1, diez etapas |
| Contenedores Docker | 3/3 saludables |

### Hitos publicados

- 48dd355: correcciones y cierre QA administrador.
- 01b2159: cierre QA recepcionista.
- b89e044: correccion de portabilidad de pruebas.
- 041d3e4: cierre QA fisioterapeuta.
- 5180e69: cierre QA integral.
- 74af611: validacion global PostgreSQL.

### Arquitectura vigente

React consume la API versionada de Django.
La autenticacion utiliza sesiones y CSRF.

Las transiciones clinicas se gestionan mediante
las APIs de consultas y valoraciones.

PostgreSQL es el motor validado del backend.

Docker Compose coordina Nginx, Django con
Gunicorn y PostgreSQL en un entorno local
independiente.

### Pendientes de cierre

- Integrar automatizacion definitiva del paciente.
- Revisar entrega adicional de Kevin.
- Confirmar validacion manual del despliegue.
- Consolidar la entrega academica.
- Verificar paridad de los reportes detallados.
- Despliegue publico solo si es requerido.

### Limitaciones

Los resultados QA proceden de diferentes
campanas y commits.

El despliegue local no certifica seguridad
para exposicion publica.

El historial siguiente describe etapas anteriores.
Sus restricciones no representan necesariamente
el estado vigente del sistema.

---

## Historial de desarrollo


# Entrega incremental — Fisio-Citas

## Integración React con las APIs de Salazar

Rama de trabajo: `main`. Antes de editar se comprobó que `ddf7ba7` era el
`HEAD` de la rama (`git merge-base --is-ancestor ddf7ba7 main`: salida 0) y que
existía el [contrato clínico v1](../contratos/backend/CONTRATO_API_V1_MODULOS_CLINICOS.md).
La identidad se rige por el [contrato de Juan](../contratos/CONTRATO_API_JUAN_AUTH_USUARIOS.md).

| Responsable | Territorio y contrato de entrega |
| --- | --- |
| Arquitectura (02) | Dominio, aplicación y DI. Las páginas consumen los servicios de su modo; Django decide la autorización y la disponibilidad definitivas. |
| Integración API (09) | Traspaso de `frontend/src/infrastructure/api/` para adaptar los DTO y reutilizar la instancia de sesión y el transporte CSRF de Juan. |
| UI (03) | `features/appointments/`: cita, reserva, reprogramación y agenda diaria a partir de eventos del calendario. |
| CRUD (06) | `features/masters/`: pacientes, profesionales y jornadas. |
| Navegación (07) | `features/navigation/`: enlaces y rutas por capacidad; el modo API solo abre páginas con datos conectados. |
| Autenticación (04) y QA (08) | Recorrido en navegador y pruebas automatizadas del frontend; datos ficticios en bases aisladas para comprobar escrituras. |

### Diferencias relevantes entre el contrato y Django

- **Motivo de consulta.** La reserva exige el ID de un `MotivoConsulta`; `citas/opciones/` no devuelve ese catálogo. Un ID válido debe provenir de la clínica.
- **Jornadas.** Aunque el contrato incluye a Recepción, las tres vistas de escritura exigen administrador. La colección devuelve solo horarios activos.
- **Atención.** La vista de estado descarta al fisioterapeuta antes de evaluar `EN_PROCESO` y `FINALIZADA`. Las transiciones no quedan operativas en React hasta que el responsable del backend resuelva esta diferencia.
- **Visibilidad de profesionales.** Django incluye contacto en respuestas para Recepción y solo permite al fisioterapeuta consultar su propio detalle, pese a listar otros activos. Ocultar campos o acciones en React no cambia los datos ni los permisos que concede el servidor.
- **Reprogramación.** La disponibilidad considera a la cita actual como ocupación: la API no admite un parámetro para excluirla del cálculo.

## Historial: módulos maestros mock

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
