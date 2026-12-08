# Propuesta de cierre funcional: cuenta propia

Base: e75ab42. Cambios pendientes de validación y aprobación antes de publicar.

## Contrato

- `POST /api/v1/auth/register/`: anónimo, JSON, CSRF obligatorio. Campos:
  `username`, `first_name`, `last_name`, `email`, `telefono`, `password`,
  `password2` (obligatorios), `fecha_nacimiento` (ISO o vacío, opcional).
  El servidor fija PACIENTE; crea User, PerfilUsuario y Paciente en una
  transacción. Respuesta 201 `{ok:true}`, sin iniciar sesión. Una sesión
  existente recibe 409; campos extra y validaciones inválidas reciben 400.
- `GET /api/v1/auth/profile/`: cuenta propia activa, devuelve `{user: ...}`
  con el DTO ya usado por identidad. No admite identificadores externos.
- `PATCH /api/v1/auth/profile/`: cuenta propia activa, JSON + CSRF. Solo
  `first_name`, `last_name`, `email`, `telefono` y `current_password`
  (necesaria si cambia email). No modifica rol, usuario, estado, credenciales
  ni expediente. Respuesta 200 con DTO. Cuenta sin perfil (superusuario)
  no puede registrar teléfono. 401/403 cuando corresponda.
- `POST /api/v1/auth/change-password/`: reutiliza el contrato existente;
  la interfaz exige confirmación de nueva contraseña.

Los endpoints nuevos no permiten caché. La UI usa el transporte de sesión
Django existente, sin tokens ni contraseñas en almacenamiento persistente.
Rutas React: `/registro` pública y `/perfil` protegida, solo modo API.

## Validación

- `python manage.py test usuarios.test_account_api usuarios.test_api`
- `npm --prefix frontend test`
- `npm --prefix frontend run build`
- Navegador desplegado: registro ficticio, login, expediente propio, edición
  de perfil, verificación del correo con contraseña actual, cambio de
  contraseña, recarga y logout. Verificar rechazo sin sesión y rol inyectado.

No requiere migraciones. Las pruebas Django crean una base de prueba separada.
No se añaden credenciales ni expedientes reales. Antes de publicación pública
se requiere control de abuso en registro/login, verificación de correo y una
política de unicidad concurrente coherente con los demás escritores de cuentas.
La recuperación por correo, los reportes detallados, las calificaciones
administrativas y el contacto prioritario no se cierran con este parche.
