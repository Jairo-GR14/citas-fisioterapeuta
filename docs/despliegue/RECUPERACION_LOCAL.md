# Recuperación y contacto prioritario (entorno local)

- POST `/api/v1/auth/recovery/`: correo; respuesta genérica para cuentas disponibles, desconocidas o inactivas. Solo se envía si hay una cuenta activa inequívoca.
- POST `/api/v1/auth/recovery/confirm/`: uid, token, new_password, confirm. Token Django de 30 minutos, invalidado al cambiar la contraseña, validadores Django y bloqueo de fila en PostgreSQL. Ambas operaciones requieren CSRF y sesión anónima.
- GET `/api/v1/contacto-prioritario/`: phone/email públicos, vacíos si no se configuran. No contiene información personal de pacientes.

## Demostración local con datos ficticios

Reconstruir Docker con el archivo de entorno local existente. El correo se guarda en `/app/local-mail`, no se envía a Internet. No hay una ruta HTTP a esa carpeta; solo el operador de Docker puede consultarla. La carpeta no persiste al recrear el contenedor.

1. Registrar una cuenta ficticia con un correo `example.invalid` y cerrar sesión.
2. En `/recuperar-contrasena`, solicitar recuperación para ese correo.
3. Desde PowerShell, leer únicamente el enlace más reciente de la bandeja local:

```powershell
$envFile = Join-Path $env:LOCALAPPDATA "FisioCitas-deploy-local.env"
docker compose --env-file $envFile -f compose.deploy.yml exec -T backend python -c "from pathlib import Path; from email import policy; from email.parser import BytesParser; import re; f=max(Path('/app/local-mail').glob('*.log'),key=lambda x:x.stat().st_mtime); m=BytesParser(policy=policy.default).parsebytes(f.read_bytes()); print(re.search(r'http://127[.]0[.]0[.]1:8088/restablecer-contrasena#[^\s]+',m.get_content()).group())"
```

Abrir el enlace en el navegador, establecer una contraseña nueva, comprobar acceso y rechazo del enlace usado. No compartir el enlace ni capturas que lo contengan. Eliminar los mensajes de prueba al terminar:

```powershell
docker compose --env-file $envFile -f compose.deploy.yml exec -T backend python -c "from pathlib import Path; [p.unlink() for p in Path('/app/local-mail').glob('*.log')]"
```

## Contacto

Opcionalmente añadir `DEPLOY_CLINIC_PHONE` (7 a 15 dígitos, prefijo + opcional) y `DEPLOY_CLINIC_EMAIL` al archivo de entorno externo. Usar exclusivamente los canales autorizados de la clínica. Recrear el backend con `docker compose ... up -d --wait`. Sin configuración, la interfaz lo informa y no inventa datos.

## Límites

El correo de desarrollo es de captura; no acredita SMTP real. El perfil de desarrollo Vite usa su backend de consola existente. El enlace contiene una credencial temporal en el fragmento, no en una ruta de servidor. El límite de 60 segundos por correo usa caché local y no es distribuido; la respuesta uniforme no elimina diferencias de tiempo. Para publicación real se requieren correo SMTP, origen HTTPS fijo, límites distribuidos por origen/cuenta y revisión de seguridad. No utilizar expedientes ni correos reales durante la demostración.
