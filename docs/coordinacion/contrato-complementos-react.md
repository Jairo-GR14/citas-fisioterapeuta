# Fisio-Citas — contrato propuesto para módulos complementarios (frontend React)

**Estado:** propuesta para Juan, Salazar y Kevin; **ningún endpoint existe todavía en Django por este parche**.
**Modo actual:** repositorio mock en memoria, se reinicia al refrescar. Solo datos ficticios.

## Roles y reglas

- **FISIOTERAPEUTA**: solo citas asignadas; redacta y edita indicaciones/recetas *durante* atención `EN_PROCESO`, y solo tras una consulta registrada. No debe poder editar citas de otros profesionales ni después de finalizadas.
- **PACIENTE**: lee sus propias indicaciones y puede registrar una sola calificación por cita propia `FINALIZADA`.
- **ADMINISTRADOR**: consulta únicamente estadísticas agregadas y estado de citas. No recibe antecedentes, diagnóstico ni recomendaciones clínicas.
- **RECEPCIONISTA**: vista informativa de estados de citas, sin acceso clínico ni a reportes administrativos en esta versión.
- **TODOS**: ven notificaciones **simuladas** de estados; esto no envía correo, SMS ni push.

## Propuesta de endpoints REST para acordar con backend

| Operación | Método y ruta propuestos | Roles | Respuesta mínima |
| --- | --- | --- | --- |
| Indicaciones de consulta | `GET /api/consultas/{consulta_id}/indicaciones/` | Fisioterapeuta asignado | `items[]: id,tipo,titulo,contenido,recomendaciones,proxima_revision,revision` |
| Crear indicación | `POST /api/consultas/{consulta_id}/indicaciones/` | Fisioterapeuta asignado | `item` creado con versión |
| Editar indicación | `PATCH /api/indicaciones/{id}/` | Fisioterapeuta asignado | `item` actualizado; campo `expected_revision` obligatorio |
| Mis indicaciones | `GET /api/pacientes/me/indicaciones/` | Paciente propio | `items[]` sin información clínica reservada |
| Mis atenciones por calificar | `GET /api/calificaciones/me/` | Paciente propio | Citas terminadas y calificaciones existentes |
| Calificar | `POST /api/citas/{cita_id}/calificacion/` | Paciente propio | `item: id,puntuacion,comentario` |
| Centro de notificaciones | `GET /api/notificaciones/me/` | Usuario autenticado | `items[]` propios, sin datos clínicos de terceros |
| Estadísticas agregadas | `GET /api/reportes/resumen/` | Administrador | Contadores por estado; importe **estimado**, no cobrado |

**Contrato sujeto a acuerdos y verificación del Django existente**. No implementar los endpoints inventados sin conciliación.

### Validaciones y seguridad en servidor

- Token/sesión real, permisos a nivel objeto, autenticación Django, bloqueo por cuentas inactivas.
- Indicación: `tipo=INDICACION|RECETA`, `titulo` 3–120, `contenido` 8–3000, `recomendaciones` 0–1500, `proxima_revision` ISO opcional. No crear recomendaciones médicas automáticas.
- Calificación: entero 1–5, comentario máximo 500, unicidad por cita, solo cuando `FINALIZADA`, y solo el paciente propietario.
- Edición clínica optimista con `revision` para impedir escrituras perdidas; sesiones invalidadas antes de persistir operaciones pendientes.
- No enviar diagnósticos, antecedentes o identificadores privados en notificaciones o reportes agregados.
- Error HTTP recomendado: `401` sin sesión, `403` sin permiso, `404` recurso ajeno o inexistente, `409` estado conflictivo/duplicado, `400/422` validación.
- La API real tendrá que resolver concurrencia, persistencia, auditoría, privacidad y respaldo.

## Alcance del parche

Nuevas pantallas: `/indicaciones/citas/:appointmentId`, `/mis-indicaciones`, `/mis-calificaciones`, `/notificaciones`, `/reportes`.
Las rutas protegidas de React no reemplazan permisos del servidor. Los nuevos módulos son de prueba, **no vendibles ni aptos para pacientes reales aún**.
