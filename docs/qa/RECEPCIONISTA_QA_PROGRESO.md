# QA recepcionista — progreso de trabajo

## Fase 1 — revisión de contratos, permisos e infraestructura (completada)

Referencia `main` verificada: `48dd35562727789687689ee92b794d0aeb7da528`.
No se han ejecutado todavía pruebas de esta campaña. No se modifica la suite de
administrador ni el código funcional.

### Contrato real observado

- Rutas permitidas por rol `RECEPCIONISTA`:
  - `/panel/recepcionista`
  - `/pacientes`, `/pacientes/nuevo`, `/pacientes/:id`, `/pacientes/:id/editar`
  - `/fisioterapeutas`, `/fisioterapeutas/:id`, `/fisioterapeutas/:id/horarios`
  - `/servicios`, `/servicios/:id`
  - `/citas`, `/citas/nueva`, `/citas/:id`, `/citas/:id/reprogramar`, `/agenda`
  - `/notificaciones`
  - `/componentes`
- Rutas denegadas por guardas React: paneles de otros roles, `/usuarios*`,
  `/reportes`, `/clinica*`, `/mi-progreso`, `/mis-indicaciones`,
  `/mis-calificaciones`, `/indicaciones/citas/:id`, desactivación de pacientes,
  alta/edición de fisioterapeutas y alta/edición de servicios.
- Pacientes: lectura total y edición/alta permitidas; desactivación reservada a
  administrador (`admin=True` en el endpoint).
- Fisioterapeutas: lectura de activos con contacto en la API; alta, edición y
  cambio de estado reservados a administrador.
- Servicios: lectura de activos; alta, edición y cambio de estado reservados a
  administrador.
- Horarios: lectura de jornadas; la UI no muestra controles de escritura para
  recepción. Los endpoints de escritura usan `admin=True`, por lo que responden
  `403` a recepción aunque el módulo declare `GESTION` (constante no efectiva).
  Se documentará como restricción efectiva, no como fallo inventado.
- Citas: listado y lectura totales, alta, reprogramación, confirmación y
  cancelación. Inicio/fin de atención clínica responden `409 CONFLICT` y solo se
  realizan desde la API de consultas.
- Notificaciones: únicamente el perfil de la sesión; una notificación ajena
  responde `404`.
- Dashboard de recepción: `citas_hoy`, `total_pacientes`, `citas_pendientes` y
  agenda del día sin canceladas.
- Operaciones clínicas (`consultas`, `tratamientos`, `progreso`, `recetas`,
  `calificaciones`) y módulos de usuarios/reportes: `403` para recepción.
- CSRF real obligatorio en escrituras; el cliente React envía `X-CSRFToken`.

### Infraestructura reutilizada sin modificarla

- `frontend/e2e/admin/counts.mjs`: `summarize()` para conteos, reintentos,
  flakiness y dictamen.
- `frontend/e2e/admin/evidence_policy.py`: `Policy`, `audit_tree`, `lines_json`,
  `sha`, `long_path` para saneamiento y auditoría.
- Se escriben versiones propias y delgadas para runner, reporter, fixtures,
  preparación de base, snapshot ORM, exportación y ensamblado.

### Aislamiento definido

- SQLite exclusiva por módulo: `qa-recepcionista.sqlite3` dentro de una corrida
  temporal bajo `%LOCALAPPDATA%\Temp\opencode\fisio-recepcionista-e2e-<id>`.
- Puertos propios: Django `8018`, Vite `5188`; se rechaza la corrida si están
  ocupados y nunca se detiene un proceso ajeno.
- Variables `QA_REC_*`, cookie `qa_recepcionista_session`, contraseña y clave
  Django aleatorias por corrida.
- Sólo datos ficticios; no se copia `db.sqlite3` ni información del equipo.
- Evidencia publicada únicamente después de sanear; base, sesiones, cookies,
  trazas y secretos permanecen en el directorio privado temporal.

### Riesgo detectado antes de ejecutar

- La API entrega `contacto` del fisioterapeuta a recepción, pero
  `professionalContact()` en la UI solo lo muestra a administrador o al propio
  fisioterapeuta. Se incluirá un caso que verifique el contrato visible; si
  falla, se reportará como incidente, no se corregirá en esta fase.

### Siguiente fase

- Publicar la matriz de casos con identificadores únicos.
- Implementar `frontend/e2e/recepcionista/` y
  `frontend/playwright.recepcionista.config.js`.
- Ejecutar descubrimiento, piloto de autenticación y después la campaña
  completa con auditoría de evidencia.

## Fase 2 — matriz de casos y ejecución (en curso)

Los identificadores `REC-*` son los títulos de los casos Playwright y se
conservan en el registro, la matriz generada y la evidencia. La matriz
publicada `docs/qa/MATRIZ_QA_RECEPCIONISTA.md` se regenera desde la corrida
real; este documento es el plan previo.

| Módulo | Casos | Objetivo | Datos y verificaciones | Resultado esperado |
|---|---|---|---|---|
| A. Autenticación | REC-A01 | Credenciales incorrectas en React y Django | Usuario `qa.recep`, contraseña inválida; POST `/auth/login/` | `401`, alerta de credenciales y permanencia en `/login` |
| A. Autenticación | REC-A02 | Login real y persistencia | Credenciales temporales; `/panel/recepcionista`; `/auth/me/` | `200`, panel de recepción, rol `RECEPCIONISTA`, sesión tras recarga |
| A. Autenticación | REC-A03 | Panel y menú derivados de API real | `/dashboard/`; navegación principal | Métricas y enlaces de recepción; sin Reportes ni módulos clínicos |
| A. Autenticación | REC-A04 | Logout bloquea React y Django | Cerrar sesión; `/pacientes`; `/auth/me/`; recarga | Redirección a `/login`, `401` y bloqueo persistente |
| A. Autenticación | REC-A05 | Raíz redirige al panel del rol | `/` con sesión de recepción | Redirección a `/panel/recepcionista` |
| B. Dashboard | REC-B01 | Métricas reales y agenda del día | `citas_hoy`, `total_pacientes`, `citas_pendientes`; cita `EN_PROCESO` de hoy | `1`, `2`, `2`; agenda del día sin canceladas |
| B. Dashboard | REC-B02 | Accesos del rol | Enlaces reales del panel | Pacientes, Fisioterapeutas, Servicios y precios, Citas, Agenda diaria, Notificaciones; sin Usuarios/Reportes/Clínica |
| B. Dashboard | REC-B03 | Actualización y ausencia de datos clínicos | Botón `Actualizar panel`; cuerpo de `/dashboard/` | Panel reconsultado; sin `QA_PRIVATE_CLINICAL_SENTINEL` ni diagnóstico/valoración |
| C. Pacientes | REC-C01 | Búsqueda por nombre, nombre completo, usuario, correo y teléfono | Seis variantes sobre `qa.patient` | La fila de `ÁngelaQA López Prueba` permanece visible |
| C. Pacientes | REC-C02 | Alta, detalle, edición y persistencia | Paciente ficticio nuevo; cambio de teléfono | URL de detalle, edición guardada y API con el teléfono nuevo |
| C. Pacientes | REC-C03 | Sin desactivación para recepción | Detalle, ruta `/desactivar`, PATCH de estado | Sin enlaces/botones de desactivación; ruta denegada; API `403`; paciente activo |
| C. Pacientes | REC-C04 | Alta duplicada rechazada | `username`/`email` existentes; UI y POST | Alerta de error, `409 CONFLICT`, sin cuenta nueva |
| C. Pacientes | REC-C05 | Ficha sin expediente clínico | Detalle y API del paciente | Sin antecedentes clínicos ni `QA_PRIVATE_CLINICAL_SENTINEL` |
| D. Catálogo | REC-D01 | Fisioterapeutas de solo lectura | Búsqueda, fila, detalle; API del fisioterapeuta | Sin alta/edición/desactivación; datos profesionales visibles; contacto oculto en UI pese a que la API lo entrega (incidente documentado) |
| D. Catálogo | REC-D02 | Servicios de solo lectura | Búsqueda, fila, detalle; precio y duración | Sin alta/edición/desactivación; `450.25` y `60 minutos` visibles |
| D. Catálogo | REC-D03 | Jornadas de solo lectura | Siete jornadas sembradas; tabla de horarios | Sin columna Acciones, sin formulario; Miércoles y Sábado correctos |
| D. Catálogo | REC-D04 | Sin enlaces de alta | Listados de fisioterapeutas y servicios | No aparece `Registrar fisioterapeuta` ni `Registrar servicio` |
| E. Agenda | REC-E01 | Agenda diaria y detalle | Fecha `+14d`; una cita programada | Una fila con paciente y estado; enlace a detalle funcional |
| E. Agenda | REC-E02 | Disponibilidad coherente con Django | Fecha `+14d` con cita a las `10:00`; servicio de 60 min | UI y API excluyen `10:00` y ofrecen `12:00`; `07:00` fuera de jornada no aparece |
| E. Agenda | REC-E03 | Estados administrativos en calendario | Fecha `-2d` con cita cancelada | Fila `Cancelada` visible para recepción |
| F. Citas | REC-F01 | Listado y filtros | Cinco citas sembradas; fecha y estado `PROGRAMADA` | Cinco filas, una tras filtrar; `Limpiar` restaura cinco |
| F. Citas | REC-F02 | Búsqueda por nombre y servicio | `ÁngelaQA` y `QA Terapia base` | Todas las citas del paciente/servicio según contrato |
| F. Citas | REC-F03 | Detalle administrativo | Cita `PROGRAMADA` futura | Datos no clínicos, motivo, precio; acciones de confirmar/reprogramar/cancelar; sin acciones clínicas |
| F. Citas | REC-F04 | Reserva, confirmación, reprogramación y cancelación | Flujo completo en `bookingDate` `12:00` → `13:00`; cancelación confirmada | `201/200`, estados `PROGRAMADA`→`CONFIRMADA`→`PROGRAMADA`→`CANCELADA`, persistencia |
| F. Citas | REC-F05 | Reserva inválida sin efectos | Horario ocupado `10:00` y fuera de jornada `07:00`; UI y API | Opciones ausentes; `400/409`; instantánea de negocio sin cambios |
| F. Citas | REC-F06 | Transición clínica directa | PATCH a `EN_PROCESO` y `FINALIZADA` | `409 CONFLICT`; cita sigue `CONFIRMADA`; sin cambios |
| G. Notificaciones | REC-G01 | Contador, lectura y persistencia | Dos avisos propios; uno ajeno | Contador real; `Leída` tras recargar; aviso ajeno ausente |
| G. Notificaciones | REC-G02 | Aislamiento y lectura masiva | Aviso ajeno `QA AJENA`; marcar todas; otra cuenta | `404` para ajena; contador `0` persistente; la otra cuenta solo ve su aviso |
| H. Seguridad | REC-H01 | Rutas React denegadas | 17 rutas de otros roles, usuarios, reportes, clínica, progreso, calificaciones y edición/desactivación | `/acceso-denegado` con `Acceso denegado` y sin sentinel clínico |
| H. Seguridad | REC-H02 | Usuarios y reportes reservados | GET/POST `/usuarios/`; GET `/reportes/resumen/` | `403 FORBIDDEN`; sin cambios de negocio |
| H. Seguridad | REC-H03a | Estado de paciente reservado | PATCH `/pacientes/:id/estado/` | `403`; paciente sigue activo; instantánea intacta |
| H. Seguridad | REC-H03b | Fisioterapeutas reservados | POST, PATCH y estado con cargas válidas | `403`; fisioterapeuta sin cambios |
| H. Seguridad | REC-H03c | Servicios reservados | POST, PATCH y estado con cargas válidas | `403`; servicio sin cambios |
| H. Seguridad | REC-H03d | Horarios reservados | POST, PATCH y estado con cargas válidas | `403`; jornada sin cambios |
| H. Seguridad | REC-H04 | Módulos clínicos y calificaciones | Consultas, valoración, tratamientos, progreso, recetas, seguimiento y calificación | `403` en lecturas/escrituras; instantánea intacta; sin sentinel |
| H. Seguridad | REC-H05 | CSRF real | PATCH de paciente sin `X-CSRFToken` | `403`; teléfono sin cambios |
| H. Seguridad | REC-H06 | Exposición de datos | Dashboard, pacientes, fisios, servicios, citas y notificaciones | Sin notas clínicas; incidencia de contacto de fisio documentada |
| H. Seguridad | REC-H07 | Identidad no manipulable | `/dashboard/?role=PACIENTE` | `400`; el panel solo usa la identidad de la sesión |
| I. Interfaz | REC-I-* | 1440×900 y 390×844 en 14 rutas | `h1`, carga, overflow, errores, acentos, captura | Sin desbordes ni errores; estados de datos visibles; navegación móvil |
| J. Layout | REC-J01 | Geometría de formularios | Alta de paciente, alta de cita y edición de paciente en ambos anchos | Controles visibles sin superposición |
| J. Layout | REC-J02 | Menú móvil | Abrir, navegar y Escape a 390×844 | Menú abre, navega y devuelve el foco al botón |

### Cambios de preparación antes de ejecutar

- La carga válida de alta de paciente usa `qa.alta.recepcion` y correo
  `qa.alta.recepcion@example.invalid` para no colisionar con la cuenta
  sembrada.
- La carga válida de cita usa `bookingDate` a las `12:00`, fuera del horario
  ocupado `+14d 10:00` de la cita programada sembrada.

### Estado

- Infraestructura, configuración y casos en implementación.
- Aún no se declara ninguna prueba como aprobada.

## Cierre definitivo - 2026-12-08

- Automatizacion recuperada y completada.
- Primera ejecucion completa: 84/89.
- Cinco fallos de automatizacion corregidos.
- Regresion definitiva: 89/89.
- Auditoria de evidencias aprobada.
- React: 190/190.
- Build Vite: exitoso.
- Dictamen: APROBADO.
- Pendiente: publicacion en GitHub.
