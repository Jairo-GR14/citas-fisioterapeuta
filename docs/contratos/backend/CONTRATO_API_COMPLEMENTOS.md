# API v1 — Notificaciones, calificaciones y reportes básicos

Base: `f56c2f9`. Cookie de sesión Django, CSRF obligatorio en POST, JSON, `Cache-Control: no-store`. Sin cambios de modelos ni migraciones; sin fallback a datos mock. Todas las respuestas exitosas incluyen `mode: "api"`, `userId` (ID de cuenta como cadena) y `role` calculados por el servidor. No se aceptan parámetros de identidad, filtros ni roles en URL/query/body. Los ID de recursos son cadenas decimales positivas.

| Método y ruta | Acceso | Entrada y respuesta adicional |
|---|---|---|
| GET `/api/v1/notificaciones/` | Cuatro roles con perfil activo | `items` (hasta 100 propias, más recientes primero), `unreadCount` (todas las propias sin leer) |
| POST `/api/v1/notificaciones/{id}/leer/` | Propietario | `{}` → `item`, `unreadCount`. Idempotente, conserva fecha de lectura inicial. |
| POST `/api/v1/notificaciones/leer-todas/` | Cuatro roles con perfil activo | `{}` → `updated`, `unreadCount`. Solo propias. |
| GET `/api/v1/calificaciones/me/` | Paciente activo | `items`: citas finalizadas propias, con `calificacion` nula o existente. |
| POST `/api/v1/citas/{id}/calificacion/` | Paciente activo propietario | `puntuacion` entero 1–5, `comentario` opcional hasta 500 caracteres válidos. 201 → `item`. |
| GET `/api/v1/reportes/resumen/` | Administrador | `referenceDate` local ISO, `item` con agregados. |

DTO notificación: `id`, `tipo`, `titulo`, `mensaje`, `leida`, `fecha_creacion`, `fecha_lectura` (ISO con zona o null). No contiene ID de otros usuarios. Se reutilizan las señales y recordatorios existentes; no se añade correo ni SMS.

DTO cita calificable: `appointmentId`, `serviceName`, `fecha` (YYYY-MM-DD), `calificacion` (`id`, `puntuacion`, `comentario`, o null). El POST devuelve `appointmentId` además del DTO de calificación. No se sobrescribe una calificación: OneToOne y get_or_create. El backend comprueba FINALIZADA y propiedad.

Reporte: `patients`, `physiotherapists` (cuenta, perfil y registro activos), `services` activos, `appointments`, `statusCounts` (cinco estados), `ratingsCount`, `averageRating` (null sin calificaciones), `totalFinalCompletedCents` (suma de costo_final no nulo exclusivamente de citas FINALIZADA, en centavos), `completedWithoutFinalCost` (citas finalizadas sin importe). No incluye datos de pacientes individuales, comentarios ni notas clínicas; no representa pagos, facturas ni ingresos cobrados.

Errores: 400 JSON inválido, campo prohibido o validación; 401 sin sesión; 403 rol/perfil no autorizado o CSRF; 404 recurso ajeno/inexistente; 405 método incorrecto; 409 cita no finalizada o ya calificada. Los endpoints conservan la autorización del servidor; React invalida resultados al cambiar sesión. Una escritura ya recibida y autorizada por el servidor no se cancela retroactivamente al cerrar sesión.

Alcance: conexión de las tres pantallas complementarias que ya existían en React. Las vistas HTML originales, incluidos reportes detallados y lista administrativa de calificaciones, permanecen disponibles en Django y no se convierten en nuevas pantallas React con este parche. El modo mock explícito se conserva para demostración y pruebas.
