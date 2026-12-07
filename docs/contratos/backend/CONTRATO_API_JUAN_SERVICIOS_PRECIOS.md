# Contrato API — Servicios y precios (Juan)

Base de referencia: `92a17cf`. Contrato acordado con Jairo. Implementación local en `precios/`; montaje público pendiente de coordinación en `config/urls.py`. Las pruebas usan un URLconf aislado. No se modifica el catálogo HTML, React, los modelos ni las migraciones.

## Rutas

Prefijo `/api/v1/servicios/`, barra final obligatoria según URLconf.

| Método | Ruta relativa | Resultado |
|---|---|---|
| GET | `/` | 200 `{"items": [...]}` |
| POST | `/` | 201 `{"item": {...}}` |
| GET | `/{id}/` | 200 `{"item": {...}}` |
| PATCH | `/{id}/` | 200 `{"item": {...}}` |
| PATCH | `/{id}/estado/` | 200 `{"item": {...}}` |

`id` es entero positivo en la URL y cadena en JSON. DELETE no está soportado.

## Formato

Ejemplo de alta (JSON, pesos mexicanos):

```json
{"nombre":"Terapia de hombro","descripcion":"Sesión individual","precio_base":"425.50","duracion_minutos":45,"activo":true}
```

Ejemplo de respuesta individual:

```json
{"item":{"id":"18","nombre":"Terapia de hombro","descripcion":"Sesión individual","precioBaseCents":42550,"duracion_minutos":45,"activo":true}}
```

El listado devuelve el mismo DTO dentro de `items`. `GET /api/v1/servicios/?buscar=terapia` busca parcialmente por nombre o descripción, sin distinguir mayúsculas (casefold Unicode); recorta espacios, máximo 120 caracteres; vacío equivale a no filtrar. Orden por nombre y PK; sin paginación ni límite silencioso. La búsqueda aplica primero la visibilidad por rol. Para un catálogo muy grande deberá acordarse paginación; la búsqueda actual recorre el conjunto visible.

`PATCH /api/v1/servicios/18/` con `{"precio_base":"430.05","descripcion":""}` actualiza solo esos campos. `PATCH /api/v1/servicios/18/estado/` con `{"activo":false}` desactiva; con `true` reactiva. Repetir el mismo estado es idempotente. React debe presentar ambas acciones separadas, no simular un guardado atómico con dos solicitudes.

## Validación

- `nombre`: obligatorio al crear; texto recortado de 1–100 caracteres. Duplicados incluyendo inactivos: 409. Se reutiliza `ServicioForm` y una comprobación adicional Unicode para SQLite. La edición excluye el propio ID.
- `descripcion`: texto opcional, default `""`; se recortan espacios. Vacío borra; `null` es inválido.
- `precio_base`: cadena con 1–6 dígitos enteros y hasta 2 decimales, de `0.01` a `999999.99`. Se usa Decimal; salida `precioBaseCents` entero, de solo lectura. No se aceptan números JSON, moneda, coma, exponentes ni redondeo de entradas inválidas.
- `duracion_minutos`: entero 15–480 o cadena de dígitos. Omitido/null/vacío: 60 al crear, conservar al editar. Booleanos y fracciones inválidos.
- `activo`: booleano JSON; default true al crear. En PATCH detalle no permitido; en PATCH estado es la única clave obligatoria.
- PATCH detalle requiere al menos una clave editable; campos omitidos se conservan. Campos desconocidos, de solo lectura y tipos inválidos se rechazan. Si falla validación, no se escribe ningún campo.
- Cuerpo JSON máximo 16 KiB; no admite constantes JSON no estándar.

## Autenticación, permisos y errores

Reutiliza `usuarios.api_views.identidad` y la política de `precios.views.es_administrador`. Sesión Django; cookies same-origin. Obtener token con `GET /api/v1/auth/csrf/`, usar token renovado tras login y `X-CSRFToken` en POST/PATCH. No desactivar CSRF.

| Rol | Lectura | Escritura |
|---|---|---|
| Administrador | Activos e inactivos | Alta, edición, estado |
| Recepcionista | Activos | 403 |
| Fisioterapeuta | Activos | 403 |
| Paciente | Activos | 403 |

Sin sesión 401; perfil no habilitado 403; una cuenta inactiva puede aparecer como anónima por el backend Django. Superusuario activo sin perfil permitido; con perfil desactivado denegado. Escritura valida rol antes de consultar ID. Un servicio inactivo no visible y uno inexistente tienen la misma respuesta 404.

Envoltura de error: `{"error":{"code":"VALIDATION_ERROR","message":"Revisa los campos indicados.","fieldErrors":{"precio_base":"El precio debe ser mayor que cero."}}}` (mensajes ilustrativos, pueden variar). `fieldErrors` opcional. Códigos: 400 BAD_REQUEST (JSON inválido o tipo/tamaño), 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 403 FORBIDDEN, 404 NOT_FOUND, 405 METHOD_NOT_ALLOWED con Allow, 409 CONFLICT para duplicado. El middleware CSRF puede devolver HTML 403, incluso sin sesión. Una URL no reconocida puede producir el 404 normal de Django.

## Integridad y concurrencia

No se escribe en Cita. Cambios de precio/duración/estado preservan `costo_estimado`, `duracion_minutos` y `costo_final` históricos. El nombre relacionado puede cambiar en las representaciones históricas, igual que en Django HTML. `citas/opciones/` mantiene su propio DTO y excluye inactivos.

Las ediciones usan transacción, `select_for_update()` donde el motor lo soporta, y `update_fields` solo para cambios solicitados. SQLite no implementa bloqueo de filas y puede generar conflictos de escritura. La comprobación de nombre no es una restricción de unicidad Unicode en BD: altas simultáneas con variantes de mayúsculas y escrituras por otras vías no están garantizadas. No se introducen migraciones ni se cambia HTML/admin. Concurrencia real pendiente de pruebas en PostgreSQL y SQLite; no se declara aprobada.

## Verificación

```powershell
python manage.py check
python manage.py test precios.test_api
python manage.py test precios
python manage.py test citas.test_api citas.test_disponibilidad_variable
python manage.py makemigrations --check --dry-run
```

Las pruebas nuevas usan `ROOT_URLCONF='precios.test_api'` con rutas de catálogo, token CSRF y citas aisladas. El montaje público requiere, tras coordinación, agregar en `config/urls.py`: `path("api/v1/servicios/", include("precios.api_urls")),` sin reemplazar el archivo. Después verificar el montaje con el URLconf real y ejecutar la suite completa. El ZIP de referencia es parcial y no tiene Django instalado en el entorno de preparación: solo se verificó sintaxis, no se ejecutaron pruebas funcionales.

## Integración React (Jairo)

Adaptar `listServices({buscar})`, `getService({id})`, `createService({data})`, `updateService({id,data})`, agregar `setServiceActive({id,activo})`; consumir `items`/`item`, propagar `error.fieldErrors`, contemplar 403 no JSON. No mezclar registros simulados con sesión real. Mantener `citas/opciones/` sin cambios. React no forma parte de este parche.
