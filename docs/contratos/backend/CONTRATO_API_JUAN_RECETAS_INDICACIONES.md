# Fisio-Citas — API de Recetas e Indicaciones (Juan)

Base: `main@1b45b28` (API de Consultas de Salazar). Diseño aprobado por Jairo con ajustes; implementación local pendiente de pruebas, montaje público e integración React. No se cambian modelos, migraciones ni otros módulos.

## Recursos y permisos

Prefijo `/api/v1/recetas/`, barras finales obligatorias. Se monta mediante `path("api/v1/recetas/", include("recetas.api_urls")),` previa coordinación. Las pruebas iniciales usan un URLconf aislado.

| Método y ruta relativa | Fisioterapeuta asignado | Paciente propietario | Éxito |
|---|---|---|---|
| GET `consulta/{consultaId}/` | Sí | No | 200, `items` |
| POST `consulta/{consultaId}/` | Sí, en proceso | No | 201, `item` |
| GET `{id}/` | Sí | Sí | 200, `item` |
| PATCH `{id}/` | Sí, en proceso | No | 200, `item` |
| GET `me/` | No | Sí | 200, `items` |

Administrador, recepcionista y superusuario (también si posee perfil clínico) no pueden acceder a esta API. Requiere cuenta activa y perfil habilitado, con rol tomado del servidor. Los recursos ajenos y los inexistentes tienen el mismo 404 para los roles autorizados. La relación de propiedad se obtiene de `Consulta.cita` y de los perfiles relacionados, nunca de un ID suministrado en el cuerpo. Un paciente consulta sus propias recetas en `me/` o por ID, sin notas, diagnóstico, antecedentes, identidad de otros pacientes ni datos administrativos. Las recetas históricas permanecen consultables. No hay DELETE.

Sesión Django por cookie, `credentials: 'same-origin'`, protección CSRF en POST/PATCH con `X-CSRFToken` obtenido en `/api/v1/auth/csrf/` y renovado tras login. El middleware puede devolver HTML 403 antes de la vista. Respuestas de recetas sin caché (`Cache-Control: no-store`). No almacenar información clínica en caché persistente del navegador.

## DTO y solicitudes

Ejemplo individual de datos ficticios (200 o 201):

```json
{"item":{"id":"17","consultaId":"12","appointmentId":"24","indicaciones":"Texto ficticio","ejercicios":"","repeticiones":"","frecuencia":"","duracion":"","recomendaciones":"","restricciones":"","fecha_creacion":"2026-12-07T06:00:00.000000+00:00","fecha_actualizacion":"2026-12-07T06:00:00.000000+00:00"}}
```

Los tres identificadores son cadenas en JSON. Los listados contienen `{"items":[...]}` con el mismo DTO; vacíos `{"items":[]}`. Listado por consulta ordenado por ID descendente, `me/` por fecha de creación e ID descendentes. Sin paginación inicial. No se exponen notas de consulta.

POST `consulta/12/`:

```json
{"indicaciones":"Texto ficticio","ejercicios":"Texto ficticio adicional","frecuencia":"Texto ficticio"}
```

`indicaciones` es texto obligatorio no vacío tras recortar espacios. Los otros seis campos son cadenas opcionales, por defecto vacías; `repeticiones`, `frecuencia` y `duracion` admiten hasta 100 caracteres. Se reutiliza `RecetaForm`. No se aceptan tipos JSON distintos de cadena, nulos, caracteres NUL ni texto Unicode no válido. Máximo de cuerpo JSON: 16 KiB, como otras APIs del proyecto. Se rechazan campos desconocidos, duplicados de claves, IDs, fechas y campos del mock que no correspondan al modelo.

PATCH `17/` (usar el token EXACTO de la última lectura, no el valor ilustrativo):

```json
{"fecha_actualizacion":"2026-12-07T06:00:00.000000+00:00","frecuencia":"Nuevo texto ficticio","ejercicios":""}
```

`fecha_actualizacion` es el token de versión opaco, obligatorio en PATCH, no escribible directamente. Conservar la cadena exacta; no convertir a `Date`, no truncar microsegundos, no normalizar zona horaria. Enviar al menos un campo editable. Campo omitido conserva su valor; cadena vacía limpia campos opcionales. `indicaciones` no se puede vaciar. Si alguna validación falla no se escribe ningún campo. Tras éxito sustituir el DTO local por `item`, incluido el nuevo token. Un token desactualizado devuelve 409; mostrar conflicto, volver a leer y permitir al profesional revisar los cambios antes de reintentar; no sobrescribir automáticamente.

## Errores

`{"error":{"code":"VALIDATION_ERROR","message":"Revisa los campos indicados.","fieldErrors":{"indicaciones":"..."}}}`. `fieldErrors` opcional, un mensaje por campo. No incluir contenido clínico en los mensajes.

- 400 `BAD_REQUEST`: contenido no JSON, JSON inválido o tamaño excedido.
- 400 `VALIDATION_ERROR`: campos no admitidos, tipos o formulario inválido, token ausente, PATCH sin campos editables.
- 401 `UNAUTHENTICATED`: sin sesión reconocida (una cuenta desactivada puede quedar sin sesión reconocida por Django).
- 403 `FORBIDDEN`: rol/perfil sin permiso; CSRF inválido puede devolver HTML.
- 404 `NOT_FOUND`: objeto inexistente o ajeno.
- 405 `METHOD_NOT_ALLOWED`: método no permitido, cabecera Allow.
- 409 `CONFLICT`: versión obsoleta, consulta fuera de proceso/cerrada, o bloqueo concurrente SQLite que exige releer y reintentar.

## Reglas clínicas y concurrencia

`Receta.consulta` FK (1:N); `Consulta.cita` OneToOne. Crear/editar exclusivamente con cita `EN_PROCESO` y consulta sin `fecha_finalizacion`; no se exige diagnóstico ni valoración previa. La lectura histórica no depende del estado. No se modifican Cita, Consulta, Tratamiento ni Progreso, ni se generan indicaciones automáticamente.

En escrituras API se utiliza `transaction.atomic()`; se reconsulta identidad/propiedad, se bloquea Cita -> Consulta -> Receta (esta última en PATCH), se comprueban estado y versión dentro de la transacción. Se usa además una actualización condicional por versión y estado (CAS), limitada a campos presentes, para evitar pérdidas. La versión aumenta aun si dos operaciones coinciden en el reloj. En SQLite `select_for_update()` no bloquea filas; los conflictos de bloqueo de escritura identificados se devuelven como 409. PostgreSQL requiere ejecutar pruebas de concurrencia con conexiones independientes y cierre real de Salazar. No se afirma garantía global sobre los flujos HTML: las vistas de recetas existentes conservan permisos administrativos y no aplican este protocolo de concurrencia. Coordinar su revisión posterior, así como la eliminación de transiciones clínicas directas en Citas (D6) y la unificación del orden de bloqueo en valoración de Salazar.

## Integración React (Jairo)

En la API de Salazar, POST `/api/v1/consultas/` recibe `citaId` o `appointmentId` y devuelve `item.id` (consultaId) y `item.appointmentId` al iniciar. GET de colección también devuelve ambos IDs, con filtros `estado` y `buscar`; todavía no tiene filtro exacto por citaId. La aplicación puede asociar los IDs en el listado autorizado mientras se coordina un filtro exacto o un campo `consultaId` en el DTO de Cita. No confundir IDs. El montaje público de Consultas está pendiente en 1b45b28. La finalización mediante POST `/api/v1/consultas/{id}/finalizar/` usa bloqueos Cita -> Consulta; la valoración usa un orden diferente y necesita revisión por Salazar.

React debe sustituir el mock por los siete campos reales. `tipo`, `titulo`, `contenido`, `proxima_revision` y `revision` del mock no existen como campos del modelo: no persistirlos ni mapearlos silenciosamente. `fecha_actualizacion` reemplaza el control numérico de versiones del mock. UI administrativa/recepción sin acceso a recetas, fisioterapeuta con controles de edición solo para consulta asignada en proceso, paciente solo lectura de sus propias indicaciones. Propagar `error.fieldErrors`, manejar 409 y CSRF no JSON. No mezclar datos simulados con reales.

## Verificación y entrega

- Base anterior: 24 pruebas originales de recetas y 54 de consultas/tratamientos/progreso comprobadas por Juan en `78903f5`.
- Implementación: 24 métodos de prueba funcionales nuevos y 2 de concurrencia (`recetas.test_api`), incluyendo cierre real de Salazar en PostgreSQL; esta última prueba se omite explícitamente en SQLite. Ejecutar localmente antes de afirmar aprobación.
- `python manage.py check`; `python manage.py test recetas.test_api --verbosity 2`; `python manage.py test recetas consultas tratamientos progreso citas`; `python manage.py makemigrations --check --dry-run`; suite completa tras montaje público.
- Revalidar las pruebas en PostgreSQL de pruebas aislado, con autorización/configuración del equipo. No migrar ni modificar datos reales.
- Pendiente: coordinación de `config/urls.py`, pruebas locales, pruebas PostgreSQL, integración React y publicación. No incluir instaladores antiguos, respaldos ni cambios ajenos.
