# QA integral de Fisio-Citas — pendiente de ejecución real

Referencia objetivo inicial: `041d3e4`. Esta entrega reutiliza copias independientes del runner, consolidador y política de saneamiento del fisioterapeuta. No sustituye ni modifica las suites por rol. No hay resultados E2E hasta ejecutar localmente.

## Entorno y guardas

- PostgreSQL 16 Alpine: `127.0.0.1:55436`, DB `fisio_citas_qa_integral`, usuario `fisio_qa_integral`, contenedor `jgr-fisio-postgres-qa-integral`, volumen `jgr-fisio-postgres-qa-integral-data`.
- Django 8019, Vite 5189, Playwright Edge 1440×900. No ejecutar simultáneamente dos campañas integrales. Los puertos deben estar libres.
- El preparador verifica nombres, montajes de todos los contenedores, puerto e identidad SQL antes de migrar y vaciar **solo la base QA integral**. No iniciar ni modificar el contenedor original ni el del fisioterapeuta. Si hay un volumen huérfano, se bloquea; no borrar ni forzar.
- Cuentas de administrador, recepción y dos pacientes ficticios, y motivo de consulta sembrados. Profesional, servicio, jornada, cita, consulta, valoración, tratamiento, progreso, receta y calificación se crean por UI real. Contraseñas aleatorias por módulo, secretos y registros crudos privados en TEMP. Evidencias saneadas y auditoría final obligatoria.

## Ejecución desde la raíz (PowerShell)

```powershell
$env:QA_PYTHON = (Get-Command python).Source
$env:QA_INT_EXPECTED_COMMIT = '041d3e4'
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\Temp\opencode" | Out-Null
node --test frontend/e2e/integral/infra-checks.qa.mjs
node frontend/e2e/integral/run.mjs
```

Si HEAD cambió, revisar los cambios y acordar la referencia antes de sustituir el hash. No lanzar el runner si la infraestructura no pasa. Los reportes están en `docs/qa/evidencias/integral-v1/<campaignId>/index.html` y `resumen.json`; el registro privado permanece fuera del repo. Revisar `docs/qa/MATRIZ_QA_INTEGRAL.md`. Los pasos se ven en el reporte Playwright del módulo flow. Una ejecución parcial o fallo no implica aprobación; corregir causas y repetir el flujo entero en una base QA limpia. No subir evidencias crudas ni archivos de secretos.

## Inventario obligatorio

INT-01 es un solo escenario encadenado con diez etapas obligatorias (no diez casos independientes):

1. Admin registra profesional, servicio de $450.25 y horario.
2. Paciente reserva desde UI, se conserva ID y precio estimado.
3. Recepción confirma desde UI la misma cita.
4. Intervención temporal de fixture: mueve únicamente la fecha de esa cita ficticia confirmada al mismo día de semana anterior; verifica estado e identidad y registra `time-transition.json`. Es necesaria porque una cita futura no se puede iniciar. No prueba el transcurso real del tiempo, ni es una operación del usuario. No se cambia el reloj del equipo ni se simula una respuesta API.
5. Fisio inicia la atención y guarda valoración.
6. Fisio registra tratamiento, progreso y receta.
7. Fisio finaliza con costo $500.75.
8. Paciente consulta su seguimiento/receta sin notas privadas, califica y verifica persistencia y rechazo de duplicado.
9. Otro paciente no ve ni puede calificar la cita ajena.
10. Admin verifica dashboard y reportes, costo final agregado y una calificación, sin notas privadas.

Un resultado aprobado será 1/1 escenario completo, no 10/10 E2E adicionales. El reporte de cada etapa permite localizar fallos. El alcance no incluye despliegue, validación global Django en PostgreSQL, tiempo real de espera, rendimiento ni toda la cobertura de las suites individuales.

## Estado de preparación

Código preparado a partir de las copias del repositorio y QA entregadas en el chat. Sintaxis revisada; no se ejecutó el flujo real en el entorno de preparación. La primera corrida local puede revelar diferencias de selectores, contratos o infraestructura; no se rebajan expectativas para conseguir aprobación.
