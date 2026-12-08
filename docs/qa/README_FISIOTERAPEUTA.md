# QA automatizado del fisioterapeuta

## Requisitos

- Docker Desktop en funcionamiento.
- Entorno virtual Python activo.
- Dependencias Django y React instaladas.
- Playwright instalado.
- Puertos QA disponibles.

## Configuracion PowerShell

$env:QA_PYTHON = (Get-Command python).Source
$env:QA_FISIO_EXPECTED_COMMIT = (git rev-parse --short HEAD)

## Infraestructura

node --test frontend/e2e/fisioterapeuta/infra-checks.qa.mjs

## Ejecucion completa

node frontend/e2e/fisioterapeuta/run.mjs

## Ejecucion por modulo

node frontend/e2e/fisioterapeuta/run.mjs clinical

Modulos disponibles:

- auth
- agenda
- clinical
- treatments
- progress
- recipes
- finalization
- notifications
- security
- interface

## Seguridad

Utilizar exclusivamente PostgreSQL QA independiente.
No utilizar bases de datos reales.
No publicar credenciales ni evidencias generadas.

## Resultado definitivo

61/61 pruebas aprobadas sobre el commit base b89e044.
