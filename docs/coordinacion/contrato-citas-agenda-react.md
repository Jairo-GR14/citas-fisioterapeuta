# Fisio-Citas — Citas y Agenda (frontend React)

**Fecha de elaboración:** 4 de diciembre de 2026. **Estado:** implementación React con repositorios mock; **NO** API Django real.

## Alcance implementado

- `/citas`: lista con búsqueda, fecha y filtro de estado; filtrada según rol y paciente/profesional de la sesión.
- `/agenda`: lista diaria con selector de fecha; refleja los mismos datos del catálogo central.
- `/citas/nueva`: formulario de reserva para Admin/Recepción/Paciente; Paciente usa su propia identidad (no la elige).
- `/citas/:id`: detalle protegido con estados y acciones por rol.
- `/citas/:id/reprogramar`: nueva fecha y turno para citas futuras PROGRAMADA/CONFIRMADA; mantiene paciente, profesional y servicio y restablece estado a PROGRAMADA.
- Dashboard enlaza con detalle de cada cita. La navegación incluye `Citas` y `Agenda diaria`.
- Los registros son ficticios, viven en el mismo store mock de Pacientes/Fisioterapeutas/Servicios/Dashboard; desaparecen al recargar.

## Estados y permisos usados en la simulación

| Transición/operación | Administrador | Recepcionista | Fisioterapeuta | Paciente |
|---|---|---|---|---|
| Listar/ver | Todas | Todas | Solo asignadas | Solo propias |
| Agendar | Para paciente activo | Para paciente activo | No | Solo para sí |
| Reprogramar/cancelar futuras programadas o confirmadas | Sí | Sí | No | Solo propias |
| PROGRAMADA → CONFIRMADA | Sí | Sí | No | No |
| CONFIRMADA → EN_PROCESO | No | No | Solo asignada | No |
| EN_PROCESO → FINALIZADA | No | No | Solo asignada | No |
| FINALIZADA o CANCELADA → otro estado | No | No | No | No |

**Importante:** reglas de frontend para evaluación del flujo; necesitan confirmación y aplicación autoritativa del backend. No son seguridad de producción.

## Reglas mock de disponibilidad

1. Hora de inicio en intervalos de 15 minutos, respetando los rangos de `schedules` activos con lunes=1 y domingo=7.
2. Se usa duración del servicio (`duracion_minutos`, fallback de 60 min, si falta en fixture); el turno completo debe caber en una sola jornada.
3. Se impiden traslapes del fisioterapeuta y del propio paciente con PROGRAMADA, CONFIRMADA y EN_PROCESO. CANCELADA no bloquea.
4. Paciente, profesional y servicio deben estar activos. La disponibilidad se **recalcula al guardar**, no basta con que el selector muestre un turno.
5. La reprogramación excluye la propia cita del cálculo y vuelve a PROGRAMADA para requerir reconfirmación.
6. `REFERENCE_DATE=2026-12-04` y `REFERENCE_TIME=09:00` son **fijos para el escenario de demostración**. Para una API real, reemplazar por hora confiable de servidor con zona horaria del negocio; no reutilizar estos valores en producción.
7. Costo se calcula de los servicios en centavos enteros de MXN, **no es cobro ni recibo**.

## Contratos API propuestos para Juan / Salazar / Kevin (NO implementados)

Todos los nombres/rutas siguientes **son propuestas** para coordinar al agente Integrador API. Acordar la versión real con Salazar y Juan antes de programar el adaptador.

| Método | Ruta propuesta | Respuesta/uso | Roles esperados |
|---|---|---|---|
| GET | `/api/citas/?fecha=YYYY-MM-DD&estado=...&buscar=...` | `{items:[AppointmentDTO]}` filtrado por sesión | A/R/F/P |
| GET | `/api/citas/{id}/` | `{item:AppointmentDTO}` con acceso al recurso | A/R/F/P autorizados |
| GET | `/api/citas/opciones/` | `{patients:[{id,name}], physiotherapists:[...], services:[...]}` | A/R/P |
| GET | `/api/citas/disponibilidad/?paciente_id=...&fisioterapeuta_id=...&servicio_id=...&fecha=...` | `{items:["09:00",...]}`; a futuro excluir cita autorizada en reprogramación | A/R/P |
| POST | `/api/citas/` | Body `{patientId,physiotherapistId,serviceId,date,time}`; respuesta `{item}` | A/R/P propio |
| PATCH | `/api/citas/{id}/reprogramar/` | Body `{date,time}`, respuesta `{item}` | A/R/P propio |
| PATCH | `/api/citas/{id}/estado/` | Body `{expectedStatus,nextStatus}`, respuesta `{item}` | según transición |

### DTO de cita necesario

`{ id, patientId, patientName, physiotherapistId, physiotherapistName, serviceId, serviceName, date, time, status, estimatedCostCents, duracion_minutos }`.

Las citas mock anteriores pueden carecer de `serviceId`: el frontend obtiene el identificador del catálogo por `serviceName`. **La API real debe devolver siempre `serviceId` estable**. Mantener montos en centavos para evitar pérdidas de precisión. Los nombres y métodos JSON deben acordarse con el backend; pueden convertirse a snake_case en el adaptador explícitamente.

### Riesgos/bloqueos para integración real

- Falta API, autenticación, permisos en servidor y validación de propiedad.
- La disponibilidad debe calcularse de forma transaccional en PostgreSQL para impedir doble reserva entre clientes simultáneos; los mocks solo modelan concurrencia dentro de una instancia JS.
- Acordar solapamientos, festivos, bloqueos, huso horario, estado al reprogramar, plazo de cancelación y permiso para iniciar/finalizar.
- Acordar con Kevin si una cita FINALIZADA exige una consulta/registro clínico y sus validaciones.
- La vista `Jornadas de referencia` de profesionales **no** significa un calendario de turnos reales. La nueva agenda usa esas jornadas únicamente como simulación.
- React no debe recibir historia clínica de Administrador ni Recepción; el backend debe filtrar esos campos.
- No utilizar datos personales o clínicos reales hasta probar seguridad, privacidad, cifrado, backups y despliegue.

## Verificación manual sugerida

1. En Administración, visitar `/citas`, reservar **Paciente ficticio 2**, **Profesional ficticio 1**, **Sesión general**, fecha **2026-12-07**, hora **09:00** (lunes). Volver al listado.
2. Intentar otra cita 09:15 para el mismo profesional (sesión de 60 min); debe rechazar traslape.
3. Confirmar, reprogramar a las 11:00 (vuelve a PROGRAMADA) y cancelar; comprobar detalles y métricas del dashboard después de cada cambio.
4. Recepción: consultar todas y agendar; no iniciar tratamientos ni modificar clínica.
5. Fisioterapeuta demo: solo sus citas, puede iniciar una cita CONFIRMADA asignada y luego finalizarla.
6. Paciente demo: ve solo sus citas, agenda con su identidad; no ve las ajenas ni puede confirmarlas.
7. Recargar la página: el mock se reinicia y se cierra sesión, comportamiento intencional.

**Pruebas añadidas:** `src/domain/schemas/appointments.test.js` y `src/application/use-cases/create-appointment-services.test.js`.
