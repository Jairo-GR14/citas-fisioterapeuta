# Contrato API v1 — Módulos clínicos (pacientes, fisioterapeutas, horarios y citas)

**Estado:** propuesta definitiva publicada antes de implementación; el usuario autorizó la implementación en la sesión de coordinación (Orquestador Backend / Salazar).
**Fecha:** 2026-12-06.
**Responsable backend:** Salazar (CRUD backend) bajo coordinación del Orquestador Backend; arquitectura consultada con el agente 02 y base de datos con el agente 03.

## 1. Base

- Prefijo: `/api/v1/`.
- Reutiliza la estrategia vigente de la API de Juan: sesión Django con cookies `HttpOnly`, `GET /api/v1/auth/csrf/` y `X-CSRFToken` en escrituras; `credentials: 'same-origin'`; cuerpo `application/json` en escrituras; errores en `{ "error": { "code": "...", "message": "..." } }`.
- Códigos de error del contrato: `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `FORBIDDEN`, `VALIDATION_ERROR`, `CONFLICT`, `NOT_FOUND`, `BAD_REQUEST`, `METHOD_NOT_ALLOWED` y `POLICY_REQUIRED` (campo bloqueado por política pendiente, p. ej. antecedentes clínicos).
- No se introduce Django REST Framework, JWT ni dependencias nuevas; se usan vistas Django con `JsonResponse`.

## 2. Endpoints definitivos

### 2.1 Pacientes — `/api/v1/pacientes/`

| Método | Ruta | Operación | Roles | Errores |
|---|---|---|---|---|
| GET | `/api/v1/pacientes/` | Listar (query `buscar` opcional ≤120) | ADMIN, RECEPCIONISTA, FISIOTERAPEUTA, PACIENTE | 401/403/404/VALIDATION_ERROR |
| POST | `/api/v1/pacientes/` | Crear paciente con cuenta PACIENTE | ADMIN, RECEPCIONISTA | 201/400/401/403/409 |
| GET | `/api/v1/pacientes/{id}/` | Consultar | según propiedad (ADMIN/RECEPCIONISTA gestión; FISIOTERAPEUTA relacionado por cita; PACIENTE propio) | 200/401/403/404 |
| PATCH | `/api/v1/pacientes/{id}/` | Editar datos generales | ADMIN, RECEPCIONISTA | 200/400/401/403/404/409 |
| PATCH | `/api/v1/pacientes/{id}/estado/` | Activar/desactivar | ADMIN | 200/401/403/404/409 |

- Listado de PACIENTE: solo su propio registro (`paciente.usuario = perfil`); de FISIOTERAPEUTA: pacientes vinculados por citas asignadas.
- Alta: crea `User`, `PerfilUsuario(rol=PACIENTE)` y `Paciente` en transacción; contraseña con validación Django (mínimo 8, no común, no numérica, no similar); duplicados → 409.
- Edición: campos `nombre, apellidos, email, telefono, fecha_nacimiento, direccion, contacto_emergencia, telefono_emergencia`; parcial (PATCH); `antecedentes_medicos` bloqueado con `POLICY_REQUIRED`.
- Estado: desactivar exige no tener citas activas/futuras (EN_PROCESO o PROGRAMADA/CONFIRMADA con fecha ≥ hoy); propaga a perfil y usuario sin borrar historial.

DTO paciente: `{id, nombre, apellidos, displayName, username, email, telefono, activo, fecha_nacimiento, direccion, contacto_emergencia, telefono_emergencia}`.

### 2.2 Fisioterapeutas — `/api/v1/fisioterapeutas/`

| Método | Ruta | Operación | Roles | Errores |
|---|---|---|---|---|
| GET | `/api/v1/fisioterapeutas/` | Listar (query `buscar`) | ADMIN (todos), RECEPCIONISTA/FISIOTERAPEUTA/PACIENTE (activos) | 200/401/403/404/VALIDATION_ERROR |
| POST | `/api/v1/fisioterapeutas/` | Crear fisioterapeuta con cuenta | ADMIN | 201/400/401/403/409 |
| GET | `/api/v1/fisioterapeutas/{id}/` | Consultar | ADMIN (todos); RECEPCIONISTA/FISIOTERAPEUTA/PACIENTE (activos); F con contacto propio | 200/401/403/404 |
| PATCH | `/api/v1/fisioterapeutas/{id}/` | Editar | ADMIN | 200/400/401/403/404/409 |
| PATCH | `/api/v1/fisioterapeutas/{id}/estado/` | Activar/desactivar | ADMIN | 200/401/403/404/409 |

- Política API: recepcionista no crea/edita/estado; solo administrador gestiona (decisión aprobada para la API futura frente al `GESTION=(A,R)` del código original).
- Desactivar: no con citas activas/futuras (misma regla que profesionales).

DTO fisioterapeuta: `{id, nombre, apellidos, displayName, especialidad, cedula_profesional, descripcion, activo, fecha_registro, contacto?}`.

### 2.3 Horarios — `/api/v1/fisioterapeutas/{id}/horarios/`

| Método | Ruta | Operación | Roles | Errores |
|---|---|---|---|---|
| GET | `/api/v1/fisioterapeutas/{id}/horarios/` | Listar jornadas activas | ADMIN, RECEPCIONISTA, FISIOTERAPEUTA, PACIENTE | 200/401/403/404/VALIDATION_ERROR |
| POST | `/api/v1/fisioterapeutas/{id}/horarios/` | Crear jornada | ADMIN, RECEPCIONISTA | 201/400/401/403/409 |
| PATCH | `/api/v1/fisioterapeutas/{id}/horarios/{horario_id}/` | Editar jornada | ADMIN, RECEPCIONISTA | 200/400/401/403/409 |
| PATCH | `/api/v1/fisioterapeutas/{id}/horarios/{horario_id}/estado/` | Activar/desactivar | ADMIN, RECEPCIONISTA | 200/400/401/403/409 |

Body crear/editar: `dia_semana` (1–7), `hora_inicio`, `hora_fin` (HH:MM), `activo` (opcional). Reglas: `hora_inicio < hora_fin`; activo requiere profesional activo; solapamiento con otra jornada activa → 409; edición que deje sin jornada válida una cita futura → 409.

DTO horario: `{id, fisioterapeuta, dia_semana, hora_inicio, hora_fin, activo}`.

### 2.4 Citas — `/api/v1/citas/`

| Método | Ruta | Operación | Roles | Errores |
|---|---|---|---|---|
| GET | `/api/v1/citas/` | Listar (query `buscar`, `fecha`, `estado`) | según propiedad | 200/401/403/VALIDATION_ERROR |
| POST | `/api/v1/citas/` | Crear cita (reservar) | ADMIN, RECEPCIONISTA, PACIENTE | 201/400/401/403/409 |
| GET | `/api/v1/citas/{id}/` | Consultar | según permiso | 200/401/403/404 |
| PATCH | `/api/v1/citas/{id}/` | Editar/reprogramar | ADMIN, RECEPCIONISTA, PACIENTE propietario | 200/400/401/403/404/409 |
| PATCH | `/api/v1/citas/{id}/estado/` | Cambiar estado | según transición | 200/400/401/403/404/409 |
| GET | `/api/v1/citas/calendario/` | Eventos FullCalendar | según permiso | 200/400 |
| GET | `/api/v1/citas/disponibilidad/` | Slots disponibles | ADMIN, RECEPCIONISTA, PACIENTE | 200/400/404 |
| GET | `/api/v1/citas/opciones/` | Opciones de agenda (pacientes, profesionales, servicios) | ADMIN, RECEPCIONISTA, PACIENTE | 200/400/403/404 |

- Listado: ADMIN/RECEPCIONISTA ven todas; FISIOTERAPEUTA solo las asignadas; PACIENTE solo las propias.
- Crear: nuevo estado `PROGRAMADA`, `costo_estimado = servicio.precio_base`; valida con el `CitaForm` existente (fecha/hora futuras, jornada, duración, solapamiento) y conserva `duracion_minutos`.
- Reprogramar: solo PROGRAMADA/CONFIRMADA; cambio de profesional/fecha/hora/servicio reinicia a PROGRAMADA y recalcula `costo_estimado`.
- Estados permitidos y transiciones: `PROGRAMADA → CONFIRMADA`, `CONFIRMADA → EN_PROCESO`, `EN_PROCESO → FINALIZADA`, `PROGRAMADA/CONFIRMADA → CANCELADA`.
- Disponibilidad: calcula bloques con `construir_horarios_disponibles` (excluye canceladas, considera duración real, jornada, pasado) y devuelve `items` con horarios disponibles `HH:MM`.

DTO cita: `{id, patientId, patientName, physiotherapistId, physiotherapistName, serviceId, serviceName, date, time, status, estimatedCostCents, duracion_minutos, motivo}`.

## 3. Contratos de solicitudes y respuestas

- Colecciones: `{ "items": [ ... ] }`.
- Recurso: `{ "item": { ... } }`.
- Disponibilidad: `{ "ok": true, "items": ["HH:MM", ...], "date": "YYYY-MM-DD", "durationMinutes": 60, "fisioterapeuta": "...", "servicio": "..." }`; error: `{ "ok": false, "error": "..." }`.
- Calendario: `{ "items": [ ... eventos ... ] }`; evento: `{id, title, start, end, url, backgroundColor, borderColor, textColor, extendedProps}`.
- Cita crear body: `{patientId, physiotherapistId, serviceId, motivo, date, time, observaciones?}`. Reprogramar: `{date, time}` (parcial permitido: `fisioterapeutaId?, serviceId?, date?, time?, motivo?, observaciones?`).
- Estado cita: `{estado: "PROGRAMADA|CONFIRMADA|EN_PROCESO|FINALIZADA|CANCELADA", motivo_cancelacion?}`.

## 4. Pendientes

- Política de antecedentes clínicos (B1) pendiente de aprobación expresa.
- Transición documentada no implementada: cancelación con política de plazo/recordatorios, calificaciones, notas clínicas y reportes.
- Despliegue, proxy inverso, CORS y cookies/HTTPS: responsabilidad del agente 08.
