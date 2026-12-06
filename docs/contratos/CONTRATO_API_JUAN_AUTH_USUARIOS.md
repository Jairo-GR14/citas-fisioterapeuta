# Contrato API v1 — Juan / Autenticación y usuarios

**Estado:** propuesta implementada sobre una copia del proyecto original; aún **no verificada en la máquina del equipo**. Requiere revisión del integrador API y autorización antes de fusionar a `main`.

## Fuente y límites

Se conservan los modelos `usuarios.PerfilUsuario`, `auth.User`, `pacientes.Paciente` y `fisioterapeutas.Fisioterapeuta`, junto con las vistas HTML y los templates originales. La API no gestiona el expediente clínico, citas, servicios, tratamientos ni progreso: esos contratos corresponden a Salazar y Kevin. Todos los permisos de esta API se verifican en Django.

### Base URL y sesión

`/api/v1/` detrás del mismo origen para React y Django, usando proxy de desarrollo de Vite `/api` → `http://127.0.0.1:8000`. En producción se requiere un proxy inverso equivalente o política de origen seguro expresamente revisada.

- Autenticación: **cookie de sesión HttpOnly** gestionada por Django; no tokens ficticios ni `localStorage`.
- CSRF: primero `GET /api/v1/auth/csrf/`; usar `csrfToken` como cabecera `X-CSRFToken` en los siguientes `POST` y `PATCH`. Tras login y cambio de contraseña, actualizar el token con el devuelto en la respuesta.
- `fetch`: utilizar `credentials: 'same-origin'` bajo el proxy local; contenido `application/json` en solicitudes con cuerpo.
- Errores: `{"error":{"code":"UNAUTHENTICATED|INVALID_CREDENTIALS|FORBIDDEN|VALIDATION_ERROR|CONFLICT|NOT_FOUND|BAD_REQUEST|METHOD_NOT_ALLOWED","message":"..."}}`.

### Rutas de identidad

| Método | Ruta | Autorización | Respuesta / descripción |
|---|---|---|---|
| GET | `auth/csrf/` | Pública | `{ "csrfToken": "..." }`, crea cookie CSRF |
| POST | `auth/login/` | Pública | `{"username":"...","password":"..."}` → `{ "user": {...}, "csrfToken": "..." }`; error genérico 401 |
| POST | `auth/logout/` | Cualquier sesión | `{ "ok": true }` y cierra sesión |
| GET | `auth/me/` | Sesión activa | `{ "user": {...} }`; 401 sin sesión, 403 si perfil inactivo |
| POST | `auth/change-password/` | Sesión activa | `{ "current_password": "...", "new_password": "..." }` → `{ "ok": true, "csrfToken": "..." }` |

**Proyección `user`:** `id` (número), `username`, `first_name`, `last_name`, `displayName`, `email`, `role` y `rol` (mayúsculas: ADMINISTRADOR/RECEPCIONISTA/FISIOTERAPEUTA/PACIENTE), `patientId`, `physiotherapistId`, `telefono`, `activo`. No incluye contraseñas, antecedentes clínicos ni datos médicos. El adaptador React del agente 09 debe transformar identificadores y manejar un modo `api`, no hacer pasar esta sesión por `mock`.

### Gestión de usuarios (solo Administrador activo)

| Método | Ruta | Solicitud / resultado |
|---|---|---|
| GET | `usuarios/` | `{ "items": [user, ...], "limit":100 }`; versión básica limitada a 100 registros |
| POST | `usuarios/` | `username`, `password`, `first_name`, `last_name`, `email`, `telefono` opcional, `rol` → 201 y `{ "user": {...} }` |
| GET | `usuarios/<id>/` | `{ "user": {...} }` |
| PATCH | `usuarios/<id>/` | Solo `first_name`, `last_name`, `email`, `telefono`, `rol` → `{ "user": {...} }` |
| PATCH | `usuarios/<id>/estado/` | `{ "activo": true|false }` → `{ "user": {...} }` |

**Reglas implementadas:** valida correo ≤254, nombre de usuario y contraseña con validadores Django; no acepta campos inesperados, contraseñas en edición general ni elevación de `is_staff`/`is_superuser`. No permite editar/desactivar superusuarios, desactivar la cuenta propia, convertir directamente roles clínicos, cambiar el rol propio ni desactivar cuentas con citas activas o futuras. Sincroniza `is_active`, perfil y registro clínico relacionado (solo bandera de actividad). Crea automáticamente `Paciente` o `Fisioterapeuta` al crear cuentas de esos roles, sin alterar la información clínica. Registra auditoría administrativa.

### Recuperación de contraseña

El proyecto **ya contiene** las vistas HTML de Django en `/usuarios/recuperar-contrasena/` y el proceso de restablecimiento por token. Se reutilizan; **no se añadió un endpoint API adicional**. El backend de correo existente usa consola en desarrollo: para producción se necesita SMTP real, límites de intentos, HTTPS y pruebas de entrega antes de habilitarlo públicamente.

## Pruebas y límites antes de comercializar

Ejecutar `python manage.py check`, `python manage.py test usuarios.test_api` y `python manage.py test`. Esta entrega **no está verificada con Django ejecutándose en el entorno de construcción del parche**; verificarla en el equipo local. Falta probar navegador, persistencia PostgreSQL, integración React, límites de intentos en login/recuperación, paginación/búsqueda real, configuración segura de cookies/HTTPS, CORS/CSRF de despliegue y revisión de diferencias de permisos con Django heredado. No introducir expedientes reales hasta superar estas comprobaciones.

**Integración:** Jairo y el agente 09 deben acordar cómo mapear `user.role`, `user.patientId`, `user.physiotherapistId` y los errores JSON, además de coordinar el mismo origen `/api` mediante proxy de Vite. Salazar y Kevin **no deben duplicar autenticación ni permisos**, sino consumir `request.user` y verificar la identidad/rol en el servidor.
