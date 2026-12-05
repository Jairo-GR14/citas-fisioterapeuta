# Fisio-Citas — Contrato propuesto de seguimiento clínico React

**Estado:** Fase de demostración mock, sin API. **Fecha de referencia:** 4 de diciembre de 2026. **Responsable de las pantallas:** Jairo. **Backend:** equipo de Juan, Salazar y Kevin; los endpoints enumerados aquí **NO** están implementados ni aprobados por dicho equipo.

## Alcance

Referencia funcional: templates originales `consultas/motivo_consulta.html`, `consultas/iniciar_consulta.html`, `consultas/detalle_consulta.html`, `tratamientos/registrar_tratamiento.html`, `tratamientos/editar_tratamiento.html` y `progreso/registrar_progreso.html`.

- La ficha clínica se vincula a **una cita**: `appointmentId`, `patientId`, `physiotherapistId`, `fecha`.
- El fisioterapeuta de esa cita puede consultar y registrar la valoración **solo cuando la cita está EN_PROCESO**. La consulta finalizada es de solo lectura en la UI, aunque tratamientos/progreso pueden actualizarse en la demostración (confirmar política para el backend).
- Cada consulta tiene **múltiples tratamientos** y, en esta versión, **un registro de progreso** editable. El paciente ve el historial de sus propios progresos de distintas consultas.
- Administración y Recepción no acceden a valoraciones, diagnósticos, tratamientos ni registros de progreso.
- Un paciente autenticado consulta **solo sus** tratamientos y progreso, sin las notas de diagnóstico o las observaciones de uso profesional.
- No se genera una receta, documento imprimible, historial clínico completo, cobro ni costo final. Estas funciones permanecen pendientes.
- La cuenta de demostración `fisio.demo` está asociada a `physio-1`, y `paciente.demo` a `patient-1`. Los datos clínicos iniciales son ficticios.
- No se deben introducir nombres, diagnósticos ni datos de pacientes reales en la demostración.

## Rutas React

| Ruta | Rol autorizado | Operación |
|---|---|---|
| `/clinica` | FISIOTERAPEUTA | Lista de citas asignadas confirmadas, en proceso o finalizadas |
| `/clinica/citas/:appointmentId` | FISIOTERAPEUTA | Valoración, tratamientos, progreso vinculados a cita propia |
| `/mi-progreso` | PACIENTE | Solo sus tratamientos y seguimiento de evolución, sin diagnóstico |

El control en rutas es visual; las funciones de casos de uso también realizan controles de identidad y relación. **No es seguridad del servidor**.

## Contratos propuestos para la futura API

Se proponen rutas para revisión con el backend. **No se deben presentar como endpoints existentes**:

| Método y ruta propuesta | Operación | Roles | Notas |
|---|---|---|---|
| `GET /api/clinica/atenciones/` | Lista de citas clínicas asignadas | FISIOTERAPEUTA | Filtrar por identidad del token |
| `GET /api/clinica/atenciones/{appointmentId}/` | Ficha clínica de cita asignada | FISIOTERAPEUTA | Comprobar asociación profesional/cita |
| `POST /api/clinica/atenciones/{appointmentId}/valoracion/` | Crear valoración | FISIOTERAPEUTA | Una por cita en proceso |
| `PATCH /api/clinica/atenciones/{appointmentId}/valoracion/` | Editar valoración | FISIOTERAPEUTA | Validación de `revision` |
| `POST /api/clinica/consultas/{consultationId}/tratamientos/` | Registrar tratamiento | FISIOTERAPEUTA | Consulta y profesional deben coincidir |
| `PATCH /api/clinica/consultas/{consultationId}/tratamientos/{id}/` | Editar tratamiento | FISIOTERAPEUTA | Control de revisión concurrente |
| `POST /api/clinica/consultas/{consultationId}/progreso/` | Registrar progreso | FISIOTERAPEUTA | Un registro por consulta en la UI mock |
| `PATCH /api/clinica/consultas/{consultationId}/progreso/{id}/` | Editar progreso | FISIOTERAPEUTA | Control de revisión concurrente |
| `GET /api/pacientes/me/seguimiento/` | Progreso y tratamientos propios | PACIENTE | Identidad de la sesión, nunca ID arbitrario |

## Campos utilizados

- **Consulta:** `valoracion_inicial` (5–3000 caracteres), `diagnostico` (3–1600), `informacion_atencion` (5–3000), `observaciones` (0–2500).
- **Tratamiento:** `nombre` (3–140), `descripcion` (5–2500), `objetivo` (3–1600), `fecha_inicio` (AAAA-MM-DD), `fecha_fin` opcional (no anterior al inicio), `activo` booleano.
- **Progreso:** `movilidad` (3–1600), `nivel_dolor` entero 0–10, `ejercicios_realizados` (3–2500), `avances` (3–2500), `observaciones` (0–1600), `recomendaciones` (0–2500).
- Campos de vinculación `patientId`, `physiotherapistId`, `consultationId`, `appointmentId`, `revision` **son derivados/controlados por servidor**, no aceptados como parte del payload clínico libre.
- Respuestas mock emplean `{item,mode:'mock',referenceDate}` o `{items,mode:'mock',referenceDate}`. No es todavía un esquema definitivo de Django.

## Integridad, autorización y riesgos pendientes

El backend real tendrá que exigir autenticación segura, permisos y pertenencia a recursos para cada operación, transacciones y validación de referencias, controles de concurrencia, auditoría de cambios clínicos, trazabilidad de profesionales, respaldo y retención conforme a requisitos legales. Consultar con equipo clínico antes de tomar como políticas definitivas la edición posterior a finalizar una cita y la regla de un progreso por consulta.

No considerar apto para uso con pacientes reales ni venta hasta probar API Django integrada, seguridad y protección de expedientes, respaldo/restauración y despliegue. El prototipo se reinicia al recargar y no emite diagnósticos.

## Comprobaciones

`cd frontend; node --test; npm run build` (en PowerShell ejecutar en líneas separadas). Verificar físicamente:

1. `fisio.demo` entra a `/clinica`, abre una cita propia `CONFIRMADA`, la inicia desde `/citas/:id`, entra a la ficha clínica y registra valoración, tratamiento y progreso.
2. La ficha de otra persona no puede consultarse por URL ni por caso de uso.
3. `paciente.demo` solo entra a `/mi-progreso` y ve el seguimiento asociado a su cuenta.
4. `admin.demo` y `recepcion.demo` no ven enlaces ni pueden abrir `/clinica` o `/mi-progreso`.
5. Recargar limpia cambios y sesión; cerrar sesión conserva cambios ficticios durante esa instancia.
