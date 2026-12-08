# Matriz QA fisioterapeuta — corrida 2026-12-08T23-23-29-359Z-1bfe2dec

Referencia de4686246b56e13ed58cbd1d0652ca1b81936550. [HTML](evidencias/fisioterapeuta-v2/2026-12-08T23-23-29-359Z-1bfe2dec/index.html), [JSON](evidencias/fisioterapeuta-v2/2026-12-08T23-23-29-359Z-1bfe2dec/resumen.json).
Dictamen automático: **APROBADO**. Auditoría: passed.
Planificados 61; ejecutados 61; PASS 61; FAIL 0;
omitidos 0; bloqueados 0; interrumpidos 0; no ejecutados 0.
Intentos 61; reintentos 0. Los intentos se conservan dentro de cada caso en el JSON.

| Caso | Resultado | Intentos |
|---|---|---|
| FIS-AGD-01 dashboard fisioterapeuta carga métricas propias | passed | 1 |
| FIS-AGD-02 agenda diaria muestra citas propias | passed | 1 |
| FIS-AGD-03 detalle cita propia visible | passed | 1 |
| FIS-AGD-04 cita ajena no expone datos y queda denegada | passed | 1 |
| FIS-AGD-05 listado pacientes relacionados no expone ajeno sensible | passed | 1 |
| FIS-AUTH-01 login correcto fisioterapeuta y redirección a panel | passed | 1 |
| FIS-AUTH-02 credencial incorrecta rechazada | passed | 1 |
| FIS-AUTH-03 sesión persiste tras recarga | passed | 1 |
| FIS-AUTH-04 logout bloquea acceso protegido | passed | 1 |
| FIS-CLN-01 listado atención clínica carga casos asignados | passed | 1 |
| FIS-CLN-02 abrir caso clínico asignado | passed | 1 |
| FIS-CLN-03 iniciar consulta válida en ventana permitida | passed | 1 |
| FIS-CLN-04 iniciar consulta inválida por ventana/estado rechazada sin mutación | passed | 1 |
| FIS-CLN-05 guardar valoración clínica válida | passed | 1 |
| FIS-CLN-06 valoración parcial permitida; tipo inválido y cierre incompleto no mutan | passed | 1 |
| FIS-CLN-07 consulta/caso ajeno denegado | passed | 1 |
| FIS-FIN-01 finalización rechazada sin requisitos clínicos completos | passed | 1 |
| FIS-FIN-02 finalización válida con costo final | passed | 1 |
| FIS-FIN-03 no permite cambios posteriores tras finalizar | passed | 1 |
| FIS-FIN-04 costo final inválido rechazado | passed | 1 |
| FIS-UI-01 1440x900 panel fisioterapeuta sin overflow | passed | 1 |
| FIS-UI-02 1440x900 agenda/clinica/notificaciones navegables | passed | 1 |
| FIS-UI-01 390x844 panel fisioterapeuta sin overflow | passed | 1 |
| FIS-UI-02 390x844 agenda/clinica/notificaciones navegables | passed | 1 |
| FIS-UI-03 móvil menú y navegación básica | passed | 1 |
| FIS-NOT-01 listar notificaciones propias | passed | 1 |
| FIS-NOT-02 marcar una notificación como leída y persistir | passed | 1 |
| FIS-NOT-03 marcar todas como leídas | passed | 1 |
| FIS-NOT-04 notificación ajena no se puede leer | passed | 1 |
| FIS-PRG-01 crear progreso válido | passed | 1 |
| FIS-PRG-02 editar progreso con revisión válida | passed | 1 |
| FIS-PRG-03 dolor fuera de rango -1 rechazado | passed | 1 |
| FIS-PRG-04 dolor fuera de rango 11 rechazado | passed | 1 |
| FIS-PRG-05 duplicado de progreso rechazado por consulta | passed | 1 |
| FIS-PRG-06 revisión obsoleta/concurrencia rechazada | passed | 1 |
| FIS-REC-01 crear receta/indicación válida | passed | 1 |
| FIS-REC-02 receta inválida rechazada | passed | 1 |
| FIS-REC-03 historial clínico/consulta finalizada visible y sin edición peligrosa | passed | 1 |
| FIS-REC-04 receta sobre consulta ajena denegada | passed | 1 |
| FIS-SEC-UI ruta denegada /panel/administrador | passed | 1 |
| FIS-SEC-UI ruta denegada /panel/recepcionista | passed | 1 |
| FIS-SEC-UI ruta denegada /panel/paciente | passed | 1 |
| FIS-SEC-UI ruta denegada /usuarios | passed | 1 |
| FIS-SEC-UI ruta denegada /reportes | passed | 1 |
| FIS-SEC-UI ruta denegada /mi-progreso | passed | 1 |
| FIS-SEC-UI ruta denegada /mis-calificaciones | passed | 1 |
| FIS-SEC-UI ruta denegada /mis-indicaciones | passed | 1 |
| FIS-SEC-UI ruta denegada /servicios/nuevo | passed | 1 |
| FIS-SEC-UI ruta denegada /pacientes/nuevo | passed | 1 |
| FIS-SEC-01 API rechaza dashboard de otro rol/usuario no permitido | passed | 1 |
| FIS-SEC-02 permiso API GET usuarios/ | passed | 1 |
| FIS-SEC-02 permiso API GET reportes/resumen/ | passed | 1 |
| FIS-SEC-02 permiso API POST usuarios/ | passed | 1 |
| FIS-SEC-03 CSRF real rechaza escritura sin token | passed | 1 |
| FIS-SEC-04 no acceso a consulta ajena | passed | 1 |
| FIS-SEC-05 privacidad: respuestas no exponen sentinel clínico ajeno | passed | 1 |
| FIS-TRT-01 crear tratamiento válido | passed | 1 |
| FIS-TRT-02 editar tratamiento con revisión válida | passed | 1 |
| FIS-TRT-03 activar/desactivar tratamiento | passed | 1 |
| FIS-TRT-04 tratamiento inválido rechazado sin mutación | passed | 1 |
| FIS-TRT-05 tratamiento sobre consulta ajena denegado | passed | 1 |
