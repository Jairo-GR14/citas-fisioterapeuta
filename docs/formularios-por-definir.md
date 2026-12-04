# Formularios — inventario y datos por confirmar

**No usar esta tabla para inventar reglas.** Los campos y límites enumerados a continuación provienen del código anterior y/o el documento del caso; cada agente debe revisar el original y completar los faltantes antes de programar.

## Ejemplo verificado: Agendar cita

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato o regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| paciente | Paciente | select | Por determinar según rol (para paciente autenticado, se determina de su sesión) | — | — | Paciente activo; un paciente no puede reservar por otra persona | Selecciona paciente | Solo usuarios habilitados |
| fisioterapeuta | Fisioterapeuta | select | Sí | — | — | Fisioterapeuta y cuenta activos, con horario disponible | Selecciona profesional | Muestra profesionales activos |
| servicio | Servicio | select | Sí | — | — | Servicio activo; duración y costo según catálogo | Selecciona servicio | Costo estimado antes de confirmar |
| motivo | Motivo | select | Sí | — | — | Motivo de consulta válido | Selecciona motivo | Indica el motivo principal |
| fecha | Fecha | date | Sí | Hoy o futura, con reserva futura | — | ISO `YYYY-MM-DD`; nunca agendar en el pasado | Selecciona fecha | Días y horarios disponibles |
| hora | Hora | time | Sí | — | — | `HH:mm`; dentro de jornada; sin solapamientos | Selecciona hora | Mostrar fin estimado del turno |
| observaciones | Observaciones | textarea | No | Por determinar | Por determinar | Texto libre validado | Información adicional | Evita incorporar datos ajenos |

El código actual de referencia usa `CitaForm` con esos campos; la duración se calcula/almacena según servicio. La exactitud final exige validar `citas/forms.py` y pruebas del original.

## Servicio (referencia: `precios/models.py`)

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato o regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| nombre | Nombre del servicio | text | Sí | Por determinar | 100 caracteres | Nombre único | Nombre del servicio | Identifica el servicio |
| descripcion | Descripción | textarea | No | — | Por determinar | Texto opcional | Describe el servicio | — |
| precio_base | Precio base | number | Sí | 0.01 MXN (formulario) | 999999.99 (modelo decimal 8,2) | Dos decimales | 0.00 | Costo base en MXN |
| duracion_minutos | Duración | number | Sí | 15 | 480 | Entero positivo, minutos | Ej. 45, 60, 90 | Duración estimada |
| activo | Activo | checkbox | Según política | — | — | Booleano | — | Permite habilitar/deshabilitar |

**Resto de formularios pendientes de inventario completo:** registro/edición de usuario, recuperación de contraseña, perfil, paciente, fisioterapeuta, horario, motivo, cita editable, cancelación, consulta, tratamiento, progreso, receta, notificación, calificación y reportes. El caso presentado **no contiene las tablas completas** exigidas por los agentes; el orquestador debe completarlas a partir de los formularios del código original y llevar a aprobación las reglas no verificables.
