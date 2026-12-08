# Dashboard real — propuesta de integración Jairo

Base: b19db41. GET `/api/v1/dashboard/`, sesión Django; no admite query ni identidad enviada por cliente. Rol obtenido en servidor. 401 sin sesión, 403 perfil no autorizado/inactivo, 400 filtros, 405 método distinto de GET. Sin caché. No requiere migraciones.

Respuesta: `role`, `userId` (ID de cuenta como cadena), `mode: "api"`, `referenceDate` (YYYY-MM-DD), `referenceTime` (HH:mm, zona Django), `metrics` (lista de id,label,value,format,helperText), `appointments`, `nextAppointment` (objeto o null). Citas: id, patientId, patientName, physiotherapistId, physiotherapistName, serviceName, date, time, status, estimatedCostCents. IDs cadena; dinero centavos enteros. No diagnóstico, motivo, notas, credenciales ni observaciones.

| Rol | Métricas (orden) | Agenda |
|---|---|---|
| ADMINISTRADOR | total_pacientes, total_fisioterapeutas, citas_hoy, ingreso_estimado | 10 recientes por creación |
| RECEPCIONISTA | citas_hoy, total_pacientes, citas_pendientes | día local sin canceladas |
| FISIOTERAPEUTA | citas_hoy, pacientes_atendidos, citas_pendientes | día propio sin canceladas y próxima cita propia |
| PACIENTE | citas_pendientes, citas_completadas | futuras propias y próxima cita propia |

Catálogos cuentan también inactivos. Pendientes son PROGRAMADA o CONFIRMADA desde el minuto local de consulta; completadas son FINALIZADA; pacientes atendidos son pacientes distintos en citas propias finalizadas. Proyección suma costo estimado de citas futuras, no pagos ni ingreso cobrado. Únicamente administrador recibe proyección. Fisio/paciente requieren registro asistencial activo. Se reutiliza el alcance de citas existente.

React valida identidad y rol de respuesta, proyecta campos permitidos y rechaza citas ajenas para roles personales; conserva invalidación de sesión y no recurre a mock en modo API. No cambia los módulos de complementos pendientes (reportes, notificaciones, calificaciones). Las métricas mantienen el alcance de las pantallas originales. Las pruebas de Django deben ejecutarse localmente antes de publicar.
