# QA fisioterapeuta — preparación de regresión

Fecha: 2026-12-08. **No se ha ejecutado la regresión E2E nueva.**

Referencia solicitada: `01b2159`. No se dispone del repositorio Git local ni de Docker/PostgreSQL QA de Kevin en el entorno de preparación. El código de automatización se recuperó de su ZIP original y se contrastó con una copia del producto de la etapa de correcciones del administrador. Verificar HEAD y contratos al aplicar.

## Resultado histórico preservado

Referencia registrada en `resumen.json`: `ddf272fa9da2c958cf7b0713e339ad90dc694361`. La referencia larga escrita en el informe original difiere; se usa el registro JSON como dato reportado por la campaña, no como verificación independiente del Git remoto. Campaña: `2026-12-08T06-53-22-914Z-d5b38941`. Fecha indicada por la campaña: 2026-12-08, no 2026-04-08.

Plan 61; ejecutados 61; aprobados 50; fallidos 11 (5 aserciones, 6 timeouts); bloqueados 0; pendientes 0. Dictamen histórico: NO APROBADO. La nueva corrida no tiene aún resultados ni dictamen de aprobación. No reemplazar ni borrar la evidencia original.

## Cambios preparados

- CLN-03: cita confirmada, fecha pasada, HTTP 201, consulta y cita EN_PROCESO con GET de persistencia.
- CLN-06: PATCH parcial válido sobre consulta incompleta; tipo inválido y cierre incompleto devuelven 400 con oráculo de no mutación.
- PRG-02/03/04: revisión vigente consultada; dolor -1/11 devuelve 400 y no modifica datos. PRG-06: revisión real que se vuelve obsoleta con otra escritura; 409 sin mutación adicional.
- SEC-UI: ruta /mi-progreso; escritura prohibida con payload válido, lectura de privacidad con respuesta 200.
- evidenceGuard: captura de cabeceras disponibles sin esperar cada recurso estático; cabeceras completas y tokens en autenticación, cookies en captura/teardown, esperas acotadas, retirada de listeners antes del drenaje. Ante captura incompleta se marca el módulo privado y se rechaza exportación. Se conserva saneamiento y auditoría originales, no se amplía timeout global. Su eficacia en Edge/Windows aún no está demostrada.
- Aislamiento: lista exacta de conexión QA, comprobación de montaje del contenedor de desarrollo y volumen QA, CSRF coherente con puerto frontend. El runner valida versión instalada de Playwright contra package-lock y HEAD esperado si se suministra la variable QA_FISIO_EXPECTED_COMMIT.

## Comprobaciones locales realizadas en la preparación

- Sintaxis JS/MJS y Python: correcta.
- Cinco comprobaciones Node de conteos, dictamen y registro: 5/5.
- Diez pruebas Python de política de evidencia, incluida la nueva cuarentena: 10/10.
- La prueba Python que importa settings Django, la comprobación Node que invoca toda esa suite y las 61 pruebas E2E quedaron pendientes: Django, Docker y PostgreSQL QA no están disponibles en este entorno. No son pruebas aprobadas.

## Inventario histórico y plan de regresión

Los 61 casos se mantienen, con nombre actualizado para CLN-06 y la ruta SEC-UI corregida. El inventario real debe volver a descubrirse con Playwright. Todos los resultados de regresión están pendientes.

| Caso histórico (JSON original) | Resultado histórico | Regresión |
|---|---|---|
| FIS-AGD-01 dashboard fisioterapeuta carga métricas propias | passed | Pendiente |
| FIS-AGD-02 agenda diaria muestra citas propias | passed | Pendiente |
| FIS-AGD-03 detalle cita propia visible | passed | Pendiente |
| FIS-AGD-04 cita ajena no expone datos y queda denegada | passed | Pendiente |
| FIS-AGD-05 listado pacientes relacionados no expone ajeno sensible | passed | Pendiente |
| FIS-AUTH-01 login correcto fisioterapeuta y redirección a panel | passed | Pendiente |
| FIS-AUTH-02 credencial incorrecta rechazada | passed | Pendiente |
| FIS-AUTH-03 sesión persiste tras recarga | passed | Pendiente |
| FIS-AUTH-04 logout bloquea acceso protegido | passed | Pendiente |
| FIS-CLN-01 listado atención clínica carga casos asignados | passed | Pendiente |
| FIS-CLN-02 abrir caso clínico asignado | passed | Pendiente |
| FIS-CLN-03 iniciar consulta válida en ventana permitida | failed | Pendiente |
| FIS-CLN-04 iniciar consulta inválida por ventana/estado rechazada sin mutación | passed | Pendiente |
| FIS-CLN-05 guardar valoración clínica válida | passed | Pendiente |
| FIS-CLN-06 valoración incompleta/inválida no muta | failed | Pendiente |
| FIS-CLN-07 consulta/caso ajeno denegado | passed | Pendiente |
| FIS-FIN-01 finalización rechazada sin requisitos clínicos completos | passed | Pendiente |
| FIS-FIN-02 finalización válida con costo final | passed | Pendiente |
| FIS-FIN-03 no permite cambios posteriores tras finalizar | passed | Pendiente |
| FIS-FIN-04 costo final inválido rechazado | passed | Pendiente |
| FIS-UI-01 1440x900 panel fisioterapeuta sin overflow | failed | Pendiente |
| FIS-UI-02 1440x900 agenda/clinica/notificaciones navegables | passed | Pendiente |
| FIS-UI-01 390x844 panel fisioterapeuta sin overflow | passed | Pendiente |
| FIS-UI-02 390x844 agenda/clinica/notificaciones navegables | failed | Pendiente |
| FIS-UI-03 móvil menú y navegación básica | failed | Pendiente |
| FIS-NOT-01 listar notificaciones propias | passed | Pendiente |
| FIS-NOT-02 marcar una notificación como leída y persistir | failed | Pendiente |
| FIS-NOT-03 marcar todas como leídas | passed | Pendiente |
| FIS-NOT-04 notificación ajena no se puede leer | passed | Pendiente |
| FIS-PRG-01 crear progreso válido | passed | Pendiente |
| FIS-PRG-02 editar progreso con revisión válida | passed | Pendiente |
| FIS-PRG-03 dolor fuera de rango -1 rechazado | failed | Pendiente |
| FIS-PRG-04 dolor fuera de rango 11 rechazado | failed | Pendiente |
| FIS-PRG-05 duplicado de progreso rechazado por consulta | passed | Pendiente |
| FIS-PRG-06 revisión obsoleta/concurrencia rechazada | passed | Pendiente |
| FIS-REC-01 crear receta/indicación válida | passed | Pendiente |
| FIS-REC-02 receta inválida rechazada | passed | Pendiente |
| FIS-REC-03 historial clínico/consulta finalizada visible y sin edición peligrosa | passed | Pendiente |
| FIS-REC-04 receta sobre consulta ajena denegada | passed | Pendiente |
| FIS-SEC-UI ruta denegada /panel/administrador | failed | Pendiente |
| FIS-SEC-UI ruta denegada /panel/recepcionista | passed | Pendiente |
| FIS-SEC-UI ruta denegada /panel/paciente | passed | Pendiente |
| FIS-SEC-UI ruta denegada /usuarios | failed | Pendiente |
| FIS-SEC-UI ruta denegada /reportes | passed | Pendiente |
| FIS-SEC-UI ruta denegada /mis-progreso | failed | Pendiente |
| FIS-SEC-UI ruta denegada /mis-calificaciones | passed | Pendiente |
| FIS-SEC-UI ruta denegada /mis-indicaciones | passed | Pendiente |
| FIS-SEC-UI ruta denegada /servicios/nuevo | passed | Pendiente |
| FIS-SEC-UI ruta denegada /pacientes/nuevo | passed | Pendiente |
| FIS-SEC-01 API rechaza dashboard de otro rol/usuario no permitido | passed | Pendiente |
| FIS-SEC-02 permiso API GET usuarios/ | passed | Pendiente |
| FIS-SEC-02 permiso API GET reportes/resumen/ | passed | Pendiente |
| FIS-SEC-02 permiso API POST usuarios/ | passed | Pendiente |
| FIS-SEC-03 CSRF real rechaza escritura sin token | passed | Pendiente |
| FIS-SEC-04 no acceso a consulta ajena | passed | Pendiente |
| FIS-SEC-05 privacidad: respuestas no exponen sentinel clínico ajeno | passed | Pendiente |
| FIS-TRT-01 crear tratamiento válido | passed | Pendiente |
| FIS-TRT-02 editar tratamiento con revisión válida | passed | Pendiente |
| FIS-TRT-03 activar/desactivar tratamiento | passed | Pendiente |
| FIS-TRT-04 tratamiento inválido rechazado sin mutación | passed | Pendiente |
| FIS-TRT-05 tratamiento sobre consulta ajena denegado | passed | Pendiente |

## Procedimiento en el equipo de Kevin

1. Respaldo de los archivos QA y evidencias fuera del repositorio. Verificar `git status --short` y `git fetch origin main`; actualizar por fast-forward únicamente después de confirmar que no se pisan archivos locales. Si origin/main avanzó más allá de la referencia coordinada, no forzar ni afirmar que es 01b2159; acordar referencia o usar un checkout aislado. No ejecutar stash, reset, clean, commit ni push.
2. Aplicar el parche solo a la copia que corresponde a la entrega original; si no aplica, no forzar. Conservar cambios posteriores locales.
3. Usar el entorno virtual activo de Python y `npm ci --prefix frontend` si la versión de Playwright instalada no coincide con el lock. Confirmar que los puertos 8017/5187 y el PostgreSQL QA 55435 están disponibles; no parar servicios ajenos. El runner comprueba la configuración antes de preparar la DB QA. La base dev fisio_citas:55434 no se usa.
4. Desde la raíz del repositorio (PowerShell):

```powershell
$env:QA_PYTHON = (Get-Command python).Source
$env:QA_FISIO_EXPECTED_COMMIT = "01b2159"
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\Temp\opencode" | Out-Null
node --test frontend/e2e/fisioterapeuta/infra-checks.qa.mjs
node frontend/e2e/fisioterapeuta/run.mjs clinical
node frontend/e2e/fisioterapeuta/run.mjs progress
node frontend/e2e/fisioterapeuta/run.mjs notifications
node frontend/e2e/fisioterapeuta/run.mjs security
node frontend/e2e/fisioterapeuta/run.mjs interface
```

El dictamen global de una corrida parcial es NO APROBADO por diseño. Revisar el resumen por módulo, incluyendo errores de infraestructura y auditoría, antes de la corrida completa.

```powershell
node frontend/e2e/fisioterapeuta/run.mjs
 git rev-parse HEAD
 git status --short
```

5. Generar informe y matriz definitivos solo a partir del JSON de la campaña completa, con su hash real y fecha; comparar 50/61 contra el resultado nuevo. Conservar auditoría y evidencia originales. Empaquetar código, documentación y únicamente evidencia exportada/saneada de la nueva campaña si pasó la auditoría. Nunca incluir TEMP privado, base, credenciales, cookies ni trazas crudas.

## Dictamen de esta preparación

Regresión pendiente de ejecución. No se acredita aprobación del rol ni se han ejecutado operaciones sobre la base original de Kevin.

## Cierre definitivo - 2026-12-08

- Regresion completa: 61/61.
- Infraestructura: 6/6.
- Auditoria: aprobada.
- React: 190/190.
- PostgreSQL QA independiente.
- Dictamen definitivo: APROBADO.

Este documento conserva el historial de la regresion.
Consultar REPORTE_QA_FISIOTERAPEUTA.md para el cierre.
