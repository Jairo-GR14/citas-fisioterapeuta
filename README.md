# JGR APP - Fisio-Citas

Sistema web para la gestion de citas y servicios de fisioterapia.

## Tecnologias

- Frontend: React 19 y Vite 8.
- Backend: Python y Django 6.1.2.
- Base de datos: PostgreSQL 16.
- API JSON versionada: /api/v1/.
- Autenticacion: sesiones Django y proteccion CSRF.
- Despliegue local: Docker Compose, Nginx y Gunicorn.
- Pruebas de navegador: Playwright.

## Integrantes

| Integrante | Responsabilidad principal |
| --- | --- |
| Jairo | Frontend React, integracion y coordinacion |
| Juan | Servicios, precios, recetas e indicaciones |
| Salazar | Consultas y valoraciones |
| Kevin | Tratamientos y progreso |

## Roles

- Administrador.
- Recepcionista.
- Fisioterapeuta.
- Paciente.

## Funcionalidades

- Autenticacion y gestion de usuarios.
- Pacientes y expedientes.
- Fisioterapeutas y horarios.
- Servicios y precios.
- Reserva, agenda y gestion de citas.
- Consultas y valoraciones.
- Tratamientos y seguimiento clinico.
- Recetas e indicaciones.
- Notificaciones y calificaciones.
- Paneles por rol y reportes administrativos.

Los permisos y las reglas de negocio son
validados por Django.

## Despliegue local recomendado

Consultar primero docs/despliegue/LOCAL.md.

Requisitos:

- Docker Desktop.
- Docker Compose.
- Git.
- Archivo de variables de entorno independiente.

En PowerShell, desde la raiz del proyecto:

    $envFile = Join-Path $env:LOCALAPPDATA "FisioCitas-deploy-local.env"

    docker compose --env-file $envFile -f compose.deploy.yml up -d --build --wait

Acceso:

http://127.0.0.1:8088/login

Crear un administrador inicial:

    docker compose --env-file $envFile -f compose.deploy.yml exec backend python manage.py createsuperuser

Detener los servicios sin eliminar datos:

    docker compose --env-file $envFile -f compose.deploy.yml stop

## Desarrollo

Backend:

    python -m pip install -r requirements.txt
    python manage.py migrate
    python manage.py runserver

Frontend, desde otra terminal:

    cd frontend
    npm ci
    npm run dev

Consultar la configuracion de .env.example.

Los iniciadores originales de Windows y los
templates Django se conservan como alternativa
de desarrollo e historial del proyecto.

## Pruebas

Backend:

    python manage.py test

Frontend:

    npm --prefix frontend test
    npm --prefix frontend run build

Consultar los manuales de cada suite E2E
en docs/qa/ antes de ejecutarla.

## Resultados verificados

| Suite | Aprobadas |
| --- | --- |
| Django sobre PostgreSQL | 676/676 |
| React | 190/190 |
| QA administrador | 80/80 |
| QA recepcionista | 89/89 |
| QA fisioterapeuta | 61/61 |
| QA paciente historico | 37/37 |
| QA integral | 1/1, diez etapas |

Los resultados corresponden a distintas
campanas y versiones del proyecto.

La automatizacion definitiva del paciente
permanece pendiente de integracion.

## Documentacion

- docs/brief.md
- docs/contratos/
- docs/coordinacion/reporte-final.md
- docs/qa/
- docs/despliegue/LOCAL.md
- AGENTS.md
- agents/frontend/

## Seguridad y limitaciones

No publicar archivos .env, credenciales,
bases de datos reales ni evidencias sensibles.

El despliegue actual esta limitado a localhost.
La exposicion publica requiere HTTPS, cookies
seguras, correo real y una revision de seguridad.

El alcance validado no implica cobertura
exhaustiva de todos los escenarios posibles.
