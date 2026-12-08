# Matriz QA administrador — corrida 2026-12-08T06-09-39-425Z-ba9f7a8a

Referencia ddf272fa9da2c958cf7b0713e339ad90dc694361. [HTML](evidencias/admin-v2/2026-12-08T06-09-39-425Z-ba9f7a8a/index.html), [JSON](evidencias/admin-v2/2026-12-08T06-09-39-425Z-ba9f7a8a/resumen.json).
Dictamen automático: **NO APROBADO**. Auditoría: passed.
Planificados80; ejecutados80; PASS77; FAIL3;
omitidos0; bloqueados0; interrumpidos0; no ejecutados0.
Intentos80; reintentos0. Los intentos se conservan dentro de cada caso en el JSON.

| Caso | Resultado | Intentos |
|---|---|---|
| F búsqueda citas nombre [BUG-004] | passed | 1 |
| F búsqueda citas nombre completo [BUG-004] | failed | 1 |
| F búsqueda citas servicio [BUG-004] | passed | 1 |
| F listado filtros fecha estado detalle y agenda | passed | 1 |
| F reserva React confirmación reprogramación cancelación persistente | passed | 1 |
| F reserva ocupado rechazada por Django y excluida de React | passed | 1 |
| F reserva fuera de jornada rechazada por Django y excluida de React | passed | 1 |
| F administrador no inicia atención clínica vía transición directa | passed | 1 |
| A01 credenciales incorrectas rechazadas en React y Django | passed | 1 |
| A02 login real y persistencia qa.admin | passed | 1 |
| A02 login real y persistencia qa.super | passed | 1 |
| A03 dashboard y menú derivados de API real | passed | 1 |
| I01 logout bloquea React y Django y persiste al recargar | passed | 1 |
| J 1440x900 /panel/administrador: navegación captura overflow errores | passed | 1 |
| J 1440x900 /usuarios: navegación captura overflow errores | passed | 1 |
| J 1440x900 /pacientes: navegación captura overflow errores | passed | 1 |
| J 1440x900 /fisioterapeutas: navegación captura overflow errores | passed | 1 |
| J 1440x900 /servicios: navegación captura overflow errores | passed | 1 |
| J 1440x900 /citas: navegación captura overflow errores | passed | 1 |
| J 1440x900 /agenda: navegación captura overflow errores | passed | 1 |
| J 1440x900 /notificaciones: navegación captura overflow errores | passed | 1 |
| J 1440x900 /reportes: navegación captura overflow errores | passed | 1 |
| J 1440x900 /pacientes/nuevo: navegación captura overflow errores | passed | 1 |
| J 1440x900 /servicios/nuevo: navegación captura overflow errores | passed | 1 |
| J 390x844 /panel/administrador: navegación captura overflow errores | passed | 1 |
| J 390x844 /usuarios: navegación captura overflow errores | passed | 1 |
| J 390x844 /pacientes: navegación captura overflow errores | passed | 1 |
| J 390x844 /fisioterapeutas: navegación captura overflow errores | passed | 1 |
| J 390x844 /servicios: navegación captura overflow errores | passed | 1 |
| J 390x844 /citas: navegación captura overflow errores | passed | 1 |
| J 390x844 /agenda: navegación captura overflow errores | passed | 1 |
| J 390x844 /notificaciones: navegación captura overflow errores | passed | 1 |
| J 390x844 /reportes: navegación captura overflow errores | passed | 1 |
| J 390x844 /pacientes/nuevo: navegación captura overflow errores | passed | 1 |
| J 390x844 /servicios/nuevo: navegación captura overflow errores | passed | 1 |
| J geometría: controles de navegación y formularios sin superposición central | passed | 1 |
| C búsqueda paciente por nombre [BUG-002] | passed | 1 |
| C búsqueda paciente por apellidos [BUG-002] | passed | 1 |
| C búsqueda paciente por nombre completo [BUG-002] | failed | 1 |
| C búsqueda paciente por usuario [BUG-002] | passed | 1 |
| C búsqueda paciente por correo [BUG-002] | passed | 1 |
| C búsqueda paciente por teléfono [BUG-002] | passed | 1 |
| pacientes alta detalle edición estado y persistencia | passed | 1 |
| fisioterapeutas alta detalle edición estado y persistencia | passed | 1 |
| D búsqueda de fisioterapeutas | passed | 1 |
| E servicios alta búsqueda detalle edición precio duración desactivar reactivar | passed | 1 |
| E precio inválido 0 UI y Django | passed | 1 |
| E precio inválido -1 UI y Django | passed | 1 |
| E precio inválido 1.001 UI y Django | passed | 1 |
| E precio inválido 1000000 UI y Django | passed | 1 |
| C paciente con citas no se puede desactivar | passed | 1 |
| G notificaciones contador leer una todas persistencia y aislamiento | passed | 1 |
| BUG-006 superusuario sin perfil: notificaciones deben ser utilizables como administrador | failed | 1 |
| H01 reportes: agregados conocidos y privacidad API/UI | passed | 1 |
| BUG-001 confirmación de desactivación correctamente acentuada | passed | 1 |
| BUG-003 cancelar edición correctamente acentuado | passed | 1 |
| BUG-005 miércoles y sábado correctamente acentuados | passed | 1 |
| D horarios registrar editar desactivar persistencia | passed | 1 |
| D horario invertido rechazado UI y Django | passed | 1 |
| D horario solapado rechazado UI y Django | passed | 1 |
| I React deniega ruta /panel/recepcionista | passed | 1 |
| I React deniega ruta /panel/fisioterapeuta | passed | 1 |
| I React deniega ruta /panel/paciente | passed | 1 |
| I React deniega ruta /clinica | passed | 1 |
| I React deniega ruta /clinica/citas/3 | passed | 1 |
| I React deniega ruta /mi-progreso | passed | 1 |
| I React deniega ruta /mis-calificaciones | passed | 1 |
| I React deniega ruta /indicaciones/citas/3 | passed | 1 |
| I Django permisos PATCH consultas/1/valoracion/ | passed | 1 |
| I Django permisos POST consultas/1/tratamientos/ | passed | 1 |
| I Django permisos PATCH tratamientos/1/ | passed | 1 |
| I Django permisos POST consultas/2/progreso/ | passed | 1 |
| I Django permisos PATCH consultas/1/progreso/ | passed | 1 |
| I Django permisos POST recetas/consulta/1/ | passed | 1 |
| I Django permisos GET calificaciones/me/ | passed | 1 |
| I Django permisos POST citas/7/calificacion/ | passed | 1 |
| I CSRF real rechaza escritura sin cabecera y no cambia estado | passed | 1 |
| I lectura de consulta administrativa no expone valoración privada | passed | 1 |
| I dashboard Django no permite identidad de otro rol | passed | 1 |
| B usuarios listar buscar crear detalle editar desactivar reactivar | passed | 1 |
