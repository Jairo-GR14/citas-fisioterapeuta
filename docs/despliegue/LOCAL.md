# Despliegue local aislado (ensayo, no produccion publica)

Base de trabajo: 74af611. React compilado en modo API, Nginx, Django con
Gunicorn y PostgreSQL 16. No se modifica el Compose de desarrollo.
Solo Nginx publica un puerto, en 127.0.0.1:8088. La base es nueva y
persiste en el volumen propio de este proyecto Compose. Usar datos ficticios.

## Arranque desde PowerShell

Desde la raiz, crear una sola vez un archivo de secretos fuera del repo:

```powershell
$envFile = Join-Path $env:LOCALAPPDATA 'FisioCitas-deploy-local.env'
if (!(Test-Path $envFile)) {
    $db = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $key = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    [IO.File]::WriteAllLines($envFile, [string[]]@("DEPLOY_DB_PASSWORD=$db", "DEPLOY_DJANGO_KEY=$key"), [Text.UTF8Encoding]::new($false))
}
docker compose --env-file $envFile -f compose.deploy.yml config --quiet
docker compose --env-file $envFile -f compose.deploy.yml up -d --build --wait
docker compose --env-file $envFile -f compose.deploy.yml ps
```

No regenerar el archivo de secretos mientras exista el volumen de la base.
No usar `docker compose config` sin `--quiet` en salidas compartidas.
No incluir el archivo de secretos en Git ni compartirlo.
La primera descarga/compilacion requiere Internet y Docker Desktop activo.

## Comprobaciones

```powershell
docker compose --env-file $envFile -f compose.deploy.yml exec -T backend python manage.py check
docker compose --env-file $envFile -f compose.deploy.yml exec -T backend python manage.py makemigrations --check --dry-run
curl.exe -fsS -o NUL -w '%{http_code}' http://127.0.0.1:8088/login
curl.exe -fsS -o NUL -w '%{http_code}' http://127.0.0.1:8088/api/v1/auth/csrf/
curl.exe -fsS -o NUL -w '%{http_code}' http://127.0.0.1:8088/static/admin/css/base.css
```

Crear un superusuario ficticio de manera interactiva, solo una vez:

```powershell
docker compose --env-file $envFile -f compose.deploy.yml exec backend python manage.py createsuperuser
```

Abrir http://127.0.0.1:8088/login; probar login, recarga, dashboard,
logout y acceso anonimo denegado. En /admin/ se puede dar de alta el
catalogo de motivos de consulta. No usar datos reales.
Las rutas de React se sirven con fallback SPA; /api/ y /admin/ llegan a
Django. No se publican las vistas HTML antiguas del resto de modulos.

Para detener sin borrar volumenes:

```powershell
docker compose --env-file $envFile -f compose.deploy.yml stop
```

## Antes de produccion publica

Este perfil es deliberadamente HTTP local, con DEBUG desactivado pero
cookies sin Secure, sin redireccion HTTPS ni HSTS; el correo se descarta.
No publicar este perfil mediante tuneles, proxy publico ni cambios al bind.
Para produccion: dominio, TLS, perfil HTTPS separado, cookies Secure,
hosts/origenes y proxy de confianza, usuario DB de minimo privilegio,
secretos gestionados, correo real, respaldos/restauracion, tareas de
recordatorios, monitoreo, auditoria de dependencias y check --deploy.
Validar de nuevo login/CSRF, permisos, persistencia y flujo E2E.
El ensayo local no certifica disponibilidad ni seguridad publicas.

## Validacion del despliegue - 8 de diciembre de 2026

- Construccion de imagenes: correcta.
- Contenedores saludables: 3/3.
- Django system check: sin problemas.
- Migraciones pendientes: ninguna.
- React /login: HTTP 200.
- API CSRF: HTTP 200.
- Archivos estaticos Django: HTTP 200.
- Dashboard sin autenticacion: HTTP 401.
- DEBUG: False.
- PostgreSQL independiente: confirmado.
- Validacion manual en navegador: pendiente de confirmacion.

### Limitaciones

El comando check --deploy reporta mail.E001 y
security.W004, W008, W012 y W016.

El entorno es exclusivamente local mediante HTTP.
No se certifica para exposicion publica.

Pendientes para produccion publica:
HTTPS, HSTS, cookies seguras y correo SMTP.

### Dictamen

DESPLIEGUE LOCAL APROBADO.
