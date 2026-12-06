# Integración CRUD de usuarios con API Django de Juan

Modo **api** (`VITE_AUTH_MODE=api`), proxy existente `/api` y sesión Django comprobada.

## Alcance

- Listado de máximo **100** usuarios (`GET /api/v1/usuarios/`); filtro local sobre esa página parcial, no búsqueda global.
- Alta con contraseña inicial validada por Django (`POST /api/v1/usuarios/`). La contraseña no se devuelve ni se persiste en estado tras éxito.
- Detalle (`GET /api/v1/usuarios/<id>/`) y edición (`PATCH /api/v1/usuarios/<id>/`). Solo envía campos modificados.
- Activación y desactivación con confirmación expresa (`PATCH /api/v1/usuarios/<id>/estado/`). No elimina cuentas.
- Solicitudes mutables obtienen un CSRF fresco desde `GET /api/v1/auth/csrf/`; todas utilizan `credentials: same-origin`.
- La ruta y el menú de usuarios se habilitan exclusivamente en modo API para ADMINISTRADOR; el servidor también valida el rol.
- No modifica la interfaz ni los datos mock al ejecutar en modo demo.

## Límites y reglas del backend

Django impide editar/desactivar superusuarios, la auto-desactivación y el cambio del propio rol. Impide convertir roles clínicos directamente y desactivar cuentas con citas pendientes o futuras. El frontend muestra errores 400/401/403/409 del backend sin simular éxito.

El DTO actual no expone `is_superuser`, de modo que el frontend no puede distinguir todos los superusuarios antes de intentar editar: Django bloquea la operación. Los datos de pacientes clínicos no aparecen aquí. **No probar con datos sensibles reales.**

La API todavía no proporciona paginación, búsqueda global ni eliminación permanente. El resto de módulos (citas, pacientes completos, expediente, servicios y clínica) permanece pendiente en modo API.

## Validación

Ejecutar `node --test`, `npm run build` y probar con Django real. No considerar cerrada la integración hasta comprobar la ejecución manual en navegador y los permisos en el backend.
