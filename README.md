# JGR APP - Fisio-Citas

## Estado de entrega — 8 de diciembre de 2026

Fisio-Citas es una aplicación web de gestión de citas y seguimiento de fisioterapia. El frontend React/Vite utiliza la API de Django mediante sesión y CSRF; PostgreSQL 16 es el motor objetivo. La versión integrada incluye cuatro roles (administrador, recepcionista, fisioterapeuta y paciente), usuarios, expedientes, profesionales, servicios/precios, horarios, agenda, citas, consultas, valoraciones, tratamientos, progreso, recetas, notificaciones, calificaciones, reportes y gestión de cuenta propia.

**Entrega local demostrable.** La regresión de la versión funcional `de46862` se cerró con 1,174/1,174 casos aprobados (697 Django/PostgreSQL, 200 React, 80 administrador, 89 recepción, 61 fisioterapeuta, 46 paciente y un escenario integral de diez etapas). El commit `44bdd2b` publica el cierre de QA y la suite del paciente. El total corresponde a las ejecuciones del plan, no a una certificación de seguridad ni a 1,174 requisitos independientes.

Comprobaciones manuales observadas en Docker: acceso a `/login`, inicio de sesión administrativo, panel con datos Django, listado de pacientes, apertura de reportes detallados, consulta del perfil propio, contacto prioritario sin canales configurados y flujo de recuperación con correo local, acceso posterior como paciente y rechazo del enlace reutilizado. Pendientes de confirmación manual específica: guardar y recargar los cambios del perfil, consultar los cinco tipos de reportes y completar un nuevo registro público de paciente. No se consideran fallos detectados ni pruebas manuales aprobadas sin evidencia.

El entorno de entrega utiliza HTTP en `127.0.0.1:8088` y una base de despliegue separada. No introducir datos clínicos reales. El correo se captura localmente; SMTP real, canales de contacto de la clínica, TLS, configuración de exposición pública y revisión de controles contra abuso quedan fuera del despliegue local validado. Los importes finales registrados no representan cobros reales ni contabilidad.

Los ajustes de presentación posteriores a la regresión se limitan a nombre visible, títulos y textos informativos; no cambian la API, permisos, estados clínicos ni modelo de datos. Su validación se registra por separado del resultado histórico de QA.

### Arranque de la entrega local (Windows PowerShell)

Requisitos: Docker Desktop iniciado y el archivo de variables local creado según la guía de despliegue. Desde la raíz del repositorio:

```powershell
$envFile = "$env:LOCALAPPDATA\FisioCitas-deploy-local.env"
docker compose --env-file $envFile -f compose.deploy.yml up -d --build
docker compose --env-file $envFile -f compose.deploy.yml ps
```

Abrir <http://127.0.0.1:8088/login>. En instalaciones nuevas seguir la guía para crear las claves y el primer administrador. No regenerar las claves de un despliegue existente sin planificar la rotación. No usar `down -v` para detener el sistema, pues elimina volúmenes.

- [Guía de despliegue local](docs/despliegue/LOCAL.md)
- [Recuperación de contraseña y contacto prioritario](docs/despliegue/RECUPERACION_LOCAL.md)
- [Reporte final de QA](docs/qa/REPORTE_QA_FINAL.md)
- [Coordinación y entrega](docs/coordinacion/reporte-final.md)

Los apartados históricos siguientes se conservan como referencia del desarrollo; prevalece este estado de entrega cuando describan etapas anteriores.

---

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
