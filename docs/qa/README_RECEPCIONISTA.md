# QA automatizado del recepcionista

## Ejecucion completa

Desde la raiz del repositorio:

npm --prefix frontend run qa:recepcionista

## Ejecucion por modulo

npm --prefix frontend run qa:recepcionista:module -- appointments

Modulos disponibles:

- auth
- dashboard
- patients
- catalog
- agenda
- appointments
- notifications
- security
- interface
- layout

## Infraestructura

- Django y React reales.
- Playwright.
- SQLite QA independiente.
- Datos ficticios.
- Django: puerto 8018.
- React: puerto 5188.

Las evidencias se generan localmente en
docs/qa/evidencias/recepcionista/ y no deben publicarse.

## Resultado definitivo

89 de 89 pruebas aprobadas el 8 de diciembre de 2026.
