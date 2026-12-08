# Reportes administrativos detallados

GET `/api/v1/reportes/detalle/{kind}/`, exclusivamente administrador activo (sesión Django). Tipos: citas, pacientes, fisioterapeutas, ingresos, calificaciones. Sin modificaciones ni datos simulados. 401 anónimo, 403 no autorizado, 400 filtros inválidos, 404 tipo desconocido, 405 método no admitido.

Filtros: `page` (1 a 100000, 25 filas), `q` (máximo 100 caracteres; nombres o servicio según reporte), `start` y `end` (ISO fecha, inclusive, solo citas/ingresos/calificaciones; fecha de cita), `status` (solo citas, estados del modelo). Sin parámetros adicionales ni duplicados. El total corresponde al filtro completo; la tabla muestra una página.

Respuesta: `mode`, `role`, `userId`, `kind`, `page`, `pageSize`, `total`, `summary`, `items`. Identificadores como cadenas. El cliente verifica identidad, tipo y DTO. Las filas de citas contienen fecha, hora, paciente, profesional, servicio y estado. Las filas de personas contienen nombre, actividad, cantidad de citas, finalizadas y última cita; no incluyen antecedentes ni indicadores individualizados de tratamiento. Calificaciones: cita, fecha, servicio, profesional, puntuación y comentario del paciente; sin datos de contacto. Los importes se agrupan por mes y servicio, únicamente citas finalizadas con costo final no nulo, en centavos; se informa cantidad sin costo y total filtrado. No representan pagos recibidos. El resumen básico anterior se mantiene.

Interfaz: `/reportes`, sección Reportes detallados, disponible solo en modo API y para administrador. Consultar explícitamente cada reporte. Sin exportaciones ni acceso a expedientes clínicos. Las pruebas Django adicionales están en `reportes/tests.py`; el cliente tiene `frontend/tests/api-report-detail.test.js`.
