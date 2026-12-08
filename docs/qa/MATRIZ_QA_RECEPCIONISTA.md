# Matriz QA recepcionista — corrida 2026-12-08T09-01-12-239Z-217b1aa7

Referencia 48dd35562727789687689ee92b794d0aeb7da528. [HTML](evidencias/recepcionista/2026-12-08T09-01-12-239Z-217b1aa7/index.html), [JSON](evidencias/recepcionista/2026-12-08T09-01-12-239Z-217b1aa7/resumen.json).
Dictamen automático: **APROBADO**. Auditoría: passed.
Planificados 89; ejecutados 89; PASS 89; FAIL 0;
omitidos 0; bloqueados 0; interrumpidos 0; no ejecutados 0.
Intentos 89; reintentos 0. Los intentos se conservan dentro de cada caso en el JSON.

| Caso | Resultado | Intentos |
|---|---|---|
| REC-E01 agenda diaria con detalle de la cita | passed | 1 |
| REC-E02 disponibilidad coherente con Django | passed | 1 |
| REC-E03 estados administrativos visibles en el calendario | passed | 1 |
| REC-F01 listado y filtros de citas | passed | 1 |
| REC-F02 búsqueda de citas por paciente y servicio | passed | 1 |
| REC-F03 detalle administrativo sin acciones clínicas | passed | 1 |
| REC-F04 reserva, confirmación, reprogramación y cancelación | passed | 1 |
| REC-F05 reserva inválida rechazada sin efectos en el negocio | passed | 1 |
| REC-F06 transición clínica directa rechazada | passed | 1 |
| REC-A01 credenciales incorrectas rechazadas en React y Django | passed | 1 |
| REC-A02 login real, panel de recepción y persistencia | passed | 1 |
| REC-A03 panel y menú derivados de API real de recepción | passed | 1 |
| REC-A04 logout bloquea React y Django y persiste al recargar | passed | 1 |
| REC-A05 raíz redirige al panel de recepción | passed | 1 |
| REC-D01 fisioterapeutas de solo lectura y contacto oculto en la interfaz | passed | 1 |
| REC-D02 servicios de solo lectura con precio y duración | passed | 1 |
| REC-D03 jornadas del fisioterapeuta de solo lectura | passed | 1 |
| REC-D04 listados de catálogo sin enlaces de alta para recepción | passed | 1 |
| REC-B01 métricas reales y agenda del día | passed | 1 |
| REC-B02 accesos del rol de recepción | passed | 1 |
| REC-B03 actualización del panel sin datos clínicos | passed | 1 |
| REC-I 1440x900 /panel/recepcionista: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /pacientes: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /pacientes/nuevo: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /pacientes/1: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /fisioterapeutas: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /fisioterapeutas/1: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /fisioterapeutas/1/horarios: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /servicios: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /servicios/1: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /citas: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /citas/nueva: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /citas/1: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /agenda: carga, overflow y errores | passed | 1 |
| REC-I 1440x900 /notificaciones: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /panel/recepcionista: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /pacientes: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /pacientes/nuevo: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /pacientes/1: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /fisioterapeutas: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /fisioterapeutas/1: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /fisioterapeutas/1/horarios: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /servicios: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /servicios/1: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /citas: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /citas/nueva: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /citas/1: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /agenda: carga, overflow y errores | passed | 1 |
| REC-I 390x844 /notificaciones: carga, overflow y errores | passed | 1 |
| REC-J01 geometría de formularios sin superposición | passed | 1 |
| REC-J02 menú móvil abre, navega y devuelve el foco | passed | 1 |
| REC-G01 contador, lectura individual y persistencia | passed | 1 |
| REC-G02 aislamiento de avisos y lectura masiva | passed | 1 |
| REC-C01 búsqueda de paciente por nombre | passed | 1 |
| REC-C01 búsqueda de paciente por apellidos | passed | 1 |
| REC-C01 búsqueda de paciente por nombre completo | passed | 1 |
| REC-C01 búsqueda de paciente por usuario | passed | 1 |
| REC-C01 búsqueda de paciente por correo | passed | 1 |
| REC-C01 búsqueda de paciente por teléfono | passed | 1 |
| REC-C02 alta, detalle, edición y persistencia del paciente | passed | 1 |
| REC-C03 recepción no puede desactivar pacientes | passed | 1 |
| REC-C04 alta duplicada rechazada sin crear cuenta | passed | 1 |
| REC-C05 ficha de paciente sin expediente clínico | passed | 1 |
| REC-H01 ruta React denegada /panel/administrador | passed | 1 |
| REC-H01 ruta React denegada /panel/fisioterapeuta | passed | 1 |
| REC-H01 ruta React denegada /panel/paciente | passed | 1 |
| REC-H01 ruta React denegada /usuarios | passed | 1 |
| REC-H01 ruta React denegada /usuarios/nuevo | passed | 1 |
| REC-H01 ruta React denegada /reportes | passed | 1 |
| REC-H01 ruta React denegada /clinica | passed | 1 |
| REC-H01 ruta React denegada /clinica/citas/3 | passed | 1 |
| REC-H01 ruta React denegada /mi-progreso | passed | 1 |
| REC-H01 ruta React denegada /mis-calificaciones | passed | 1 |
| REC-H01 ruta React denegada /mis-indicaciones | passed | 1 |
| REC-H01 ruta React denegada /indicaciones/citas/3 | passed | 1 |
| REC-H01 ruta React denegada /fisioterapeutas/nuevo | passed | 1 |
| REC-H01 ruta React denegada /fisioterapeutas/1/editar | passed | 1 |
| REC-H01 ruta React denegada /servicios/nuevo | passed | 1 |
| REC-H01 ruta React denegada /servicios/1/editar | passed | 1 |
| REC-H01 ruta React denegada /pacientes/1/desactivar | passed | 1 |
| REC-H02 usuarios y reportes reservados a administración | passed | 1 |
| REC-H03a estado de paciente reservado | passed | 1 |
| REC-H03b fisioterapeutas reservados | passed | 1 |
| REC-H03c servicios reservados | passed | 1 |
| REC-H03d horarios reservados | passed | 1 |
| REC-H04 módulos clínicos y calificaciones reservados | passed | 1 |
| REC-H05 CSRF real rechaza escritura sin token | passed | 1 |
| REC-H06 lecturas sin datos clínicos ni secretos | passed | 1 |
| REC-H07 identidad del panel no manipulable | passed | 1 |
