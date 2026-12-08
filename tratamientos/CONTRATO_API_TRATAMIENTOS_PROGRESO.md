# Contrato API — Tratamientos y Progreso

**Responsable:** Kevin
**Proyecto:** Fisio-Citas
**Backend:** Django
**Rama de trabajo:** main
**Commit base verificado:** `c217a5f`
**Estado:** APIs y vistas HTML implementadas; 652 pruebas generales y dos de concurrencia aprobadas en PostgreSQL 16.
**Integración pública:** Rutas registradas bajo `/api/v1/`.
**Integración definitiva con React:** Pendiente de verificación.

---

## 1. Autenticación y permisos

Las APIs utilizan autenticación mediante sesiones Django y protección CSRF.

No utilizan JWT ni implementan un sistema de autenticación independiente.

### Fisioterapeuta

- Debe tener un perfil activo.
- Debe estar activo como fisioterapeuta.
- Debe estar asignado a la cita correspondiente.
- Puede consultar los tratamientos y progresos de sus pacientes asignados.
- Puede registrar y modificar información clínica únicamente cuando la cita está `EN_PROCESO`.
- Puede consultar observaciones clínicas privadas de sus consultas autorizadas.

### Paciente

- Debe tener un perfil activo y un registro de paciente activo.
- Puede consultar exclusivamente sus propios tratamientos y progresos.
- Puede consultar registros de citas finalizadas.
- No puede crear ni modificar tratamientos o progresos.
- No recibe el campo privado `observaciones` de Progreso.

### Administrador y recepcionista

No tienen acceso a las notas clínicas privadas mediante estas APIs.

### Respuestas de autorización

- `401`: usuario no autenticado.
- `403`: usuario autenticado sin permisos.
- `404`: recurso inexistente.
- `409`: conflicto de estado o versión.

---

## 2. API de Tratamientos

### 2.1. Listar tratamientos

**Método:** GET

**Endpoint:**

`/api/v1/consultas/{consulta_id}/tratamientos/`

Devuelve los tratamientos asociados a una consulta autorizada.

**Respuesta 200:**

```json
{
  "items": [
    {
      "id": "1",
      "consulta_id": "5",
      "nombre": "Rehabilitación",
      "descripcion": "Ejercicios terapéuticos",
      "objetivo": "Mejorar movilidad",
      "fecha_inicio": "2026-12-06",
      "fecha_fin": "2026-12-20",
      "activo": true,
      "fecha_creacion": "2026-12-06T12:00:00+00:00",
      "fecha_actualizacion": "2026-12-06T12:00:00+00:00",
      "revision": "2026-12-06T12:00:00+00:00"
    }
  ]
}
```

### 2.2. Crear tratamiento

**Método:** POST

**Endpoint:**

`/api/v1/consultas/{consulta_id}/tratamientos/`

**Campos admitidos:**

- `nombre`: texto obligatorio, máximo 150 caracteres.
- `descripcion`: texto opcional.
- `objetivo`: texto opcional.
- `fecha_inicio`: fecha opcional en formato YYYY-MM-DD.
- `fecha_fin`: fecha opcional en formato YYYY-MM-DD o null.
- `activo`: booleano; por defecto true.

La fecha de finalización no puede ser anterior a la fecha de inicio.

**Respuesta exitosa:** HTTP 201.

Formato: `{"item": {...}}`

La creación no requiere `expectedRevision`.

### 2.3. Consultar tratamiento individual

**Método:** GET

**Endpoint:**

`/api/v1/tratamientos/{tratamiento_id}/`

**Respuesta exitosa:** HTTP 200.

Formato: `{"item": {...}}`

### 2.4. Actualizar tratamiento

**Método:** PATCH

**Endpoint:**

`/api/v1/tratamientos/{tratamiento_id}/`

Permite modificar parcialmente un tratamiento.

**Requisitos:**

- Fisioterapeuta activo y asignado.
- Cita en estado `EN_PROCESO`.
- Enviar al menos un campo clínico modificable.
- Proporcionar obligatoriamente `expectedRevision`.

**Ejemplo de solicitud:**

```json
{
  "nombre": "Tratamiento actualizado",
  "expectedRevision": "2026-12-06T12:00:00+00:00"
}
```

**Respuesta exitosa:** HTTP 200.

Si la versión recibida ya no coincide con la almacenada, la API devuelve HTTP 409 y no guarda la actualización.

---

## 3. API de Progreso

### 3.1. Consultar progreso

**Método:** GET

**Endpoint:**

`/api/v1/consultas/{consulta_id}/progreso/`

**Respuesta exitosa:** HTTP 200.

Formato: `{"item": {...}}`

**Campos del registro:**

- `id`
- `consulta_id`
- `movilidad`
- `nivel_dolor`
- `ejercicios_realizados`
- `avances`
- `observaciones`
- `recomendaciones`
- `fecha_registro`
- `fecha_actualizacion`
- `revision`

El campo `observaciones` se incluye únicamente en las respuestas clínicas del fisioterapeuta autorizado.

Para un paciente autorizado, ese campo se excluye del JSON.

### 3.2. Registrar progreso

**Método:** POST

**Endpoint:**

`/api/v1/consultas/{consulta_id}/progreso/`

**Campos admitidos:**

- `movilidad`: texto opcional.
- `nivel_dolor`: entero entre 0 y 10, o null.
- `ejercicios_realizados`: texto opcional.
- `avances`: texto opcional.
- `observaciones`: texto opcional.
- `recomendaciones`: texto opcional.

**Respuesta exitosa:** HTTP 201.

Una consulta únicamente puede tener un registro de progreso.

Si ya existe, la API devuelve HTTP 409.

La creación no requiere `expectedRevision`.

### 3.3. Actualizar progreso

**Método:** PATCH

**Endpoint:**

`/api/v1/consultas/{consulta_id}/progreso/`

Permite actualizar parcialmente un registro existente.

**Requisitos:**

- Fisioterapeuta activo y asignado.
- Cita `EN_PROCESO`.
- Proporcionar al menos un campo modificable.
- Incluir `expectedRevision`.

**Ejemplo:**

```json
{
  "nivel_dolor": 3,
  "avances": "Mejora en la movilidad",
  "expectedRevision": "2026-12-06T12:00:00+00:00"
}
```

**Respuesta exitosa:** HTTP 200.

Una revisión obsoleta devuelve HTTP 409.

---

## 4. Historial clínico del paciente

### 4.1. Consultar historial propio

**Método:** GET

**Endpoint:**

`/api/v1/pacientes/me/seguimiento/`

**Implementación:**

- `progreso/historial_api.py`
- `progreso/api_urls.py`

La API identifica al paciente mediante la sesión autenticada.

No recibe un `paciente_id` proporcionado por el cliente.

Consulta los tratamientos y progresos asociados exclusivamente a ese paciente mediante Django ORM.

**Respuesta exitosa:** HTTP 200.

```json
{
  "items": [
    {
      "id": "1",
      "consulta_id": "5",
      "fecha": "2026-12-06",
      "movilidad": "Mejoría en la movilidad",
      "nivel_dolor": 3,
      "ejercicios_realizados": "Ejercicios de rehabilitación",
      "avances": "Mejora progresiva",
      "recomendaciones": "Continuar ejercicios"
    }
  ],
  "treatments": [
    {
      "id": "2",
      "consulta_id": "5",
      "nombre": "Terapia de movilidad",
      "descripcion": "Ejercicios terapéuticos",
      "objetivo": "Recuperar movilidad",
      "fecha_inicio": "2026-12-06",
      "fecha_fin": null,
      "activo": true
    }
  ]
}
```

La fecha del historial corresponde a la fecha de la cita.

**Reglas de privacidad:**

- El paciente únicamente puede consultar sus propios registros.
- El historial no incluye `observaciones`.
- Los fisioterapeutas no pueden utilizar este endpoint exclusivo de pacientes.
- Los pacientes con perfil inactivo no pueden acceder.
- Los pacientes sin registros reciben listas vacías.

El historial no expone un mecanismo para consultar los expedientes de otro paciente mediante un ID arbitrario.

---

## 5. Control de concurrencia

Se implementó un mecanismo de concurrencia optimista utilizando el campo persistente `fecha_actualizacion`.

### Funcionamiento

1. Django entrega una propiedad `revision` basada en `fecha_actualizacion`.
2. El cliente conserva esa versión.
3. Al modificar un tratamiento o progreso, envía `expectedRevision`.
4. Django compara la versión recibida con la del registro.
5. La actualización se realiza mediante un `UPDATE` condicionado por la fecha de actualización original.
6. Si el registro cambió, la operación es rechazada con HTTP 409.

**Formato de revisión:**

Cadena ISO 8601 con zona horaria.

Ejemplo:

`2026-12-06T12:00:00+00:00`

No es un contador entero ni una revisión simulada.

### Implementación

- `tratamientos/api_views.py`
- `progreso/api_views.py`

Se utiliza `QuerySet.update()` con una condición sobre `fecha_actualizacion`.

La nueva fecha se establece explícitamente y se incrementa, como mínimo, un microsegundo respecto de la anterior.

### Estado de verificación

**Comprobado:**

- Rechazo de revisiones obsoletas en Tratamientos y Progreso (HTTP 409).
- Protección frente a la sobrescritura de datos en los casos automatizados.
- Dos pruebas de escrituras paralelas reales con conexiones independientes en PostgreSQL 16 (`tratamientos/test_concurrencia.py` y `progreso/test_concurrencia.py`): ambas aprobadas.
- Protección de las vistas HTML de edición mediante revisiones y comprobaciones de permisos, cubierta por las pruebas ejecutadas.
- Suite general PostgreSQL: **652 pruebas aprobadas, 0 fallidas y 0 omitidas**.

**Alcance:** estos resultados verifican los escenarios cubiertos por las pruebas; no garantizan por sí solos la ausencia de todas las condiciones de carrera. La integración React-Django continúa pendiente de comprobación por el equipo.

---

## 6. Reglas de negocio definitivas

Aprobadas por Jairo para la integración backend:

- Solo el fisioterapeuta activo y asignado puede escribir.
- Las escrituras clínicas ordinarias requieren una cita `EN_PROCESO`.
- Las consultas finalizadas se conservan para lectura autorizada.
- El paciente únicamente puede consultar registros propios.
- Administradores y recepcionistas no deben acceder a las notas clínicas privadas.
- Una consulta puede tener varios tratamientos.
- Una consulta puede tener un único progreso.
- Las actualizaciones PATCH requieren `expectedRevision`.
- Las modificaciones desactualizadas deben rechazarse.
- Los registros se conservan en los modelos Django existentes.

---

## 7. Formato de errores

Las APIs utilizan respuestas JSON con un objeto `error`.

**Ejemplo:**

```json
{
  "error": {
    "code": "CONFLICT",
    "message": "El progreso fue modificado. Actualiza la pantalla."
  }
}
```

**Estados HTTP:**

| Código | Significado |
|---|---|
| 200 | Consulta o actualización exitosa |
| 201 | Registro creado |
| 400 | Datos inválidos o revisión obligatoria ausente |
| 401 | Autenticación requerida |
| 403 | Acceso denegado |
| 404 | Registro inexistente |
| 405 | Método no permitido |
| 409 | Conflicto de estado, registro duplicado o revisión obsoleta |

Los errores de validación de formularios pueden incluir un objeto `fields` con los errores específicos.

---

## 8. Compatibilidad con React

Jairo autorizó que React se adapte al contrato real del backend Django.

### Diferencias que debe contemplar el adaptador HTTP

| Backend Django | Contrato mock React |
|---|---|
| `consulta_id` | `consultationId` |
| Identidad obtenida de sesión | `patientId` en algunos DTO |
| `fecha_registro` | Campos de fecha del mock |
| `revision` ISO 8601 | Revisión numérica del mock |
| `expectedRevision` ISO 8601 | Versión numérica del mock |
| `items` y `treatments` | Colecciones del historial |

El adaptador debe respetar la revisión real entregada por Django.

No debe convertir arbitrariamente fechas ISO en contadores ni fabricar versiones.

Las reglas de validación del frontend deben coordinarse con las restricciones reales de los modelos Django.

**Estado de integración React-Django para estas APIs:** pendiente de verificación final.

---

## 9. Archivos de Kevin

### Tratamientos

- `tratamientos/api_views.py`
- `tratamientos/api_urls.py`
- `tratamientos/seguridad_html.py`
- `tratamientos/views.py`
- `tratamientos/tests.py`
- `tratamientos/test_api.py`
- `tratamientos/test_concurrencia.py`
- `tratamientos/CONTRATO_API_TRATAMIENTOS_PROGRESO.md`
- `templates/tratamientos/editar_tratamiento.html`

### Progreso

- `progreso/api_views.py`
- `progreso/api_urls.py`
- `progreso/historial_api.py`
- `progreso/views.py`
- `progreso/tests.py`
- `progreso/test_api.py`
- `progreso/test_concurrencia.py`
- `templates/progreso/registrar_progreso.html`
- `templates/progreso/progreso_paciente.html`

### Archivo compartido (cambio autorizado)

- `config/urls.py`: únicamente las dos inclusiones `/api/v1/` para `tratamientos.api_urls` y `progreso.api_urls`.

Se preservaron las rutas de los demás integrantes. No se modificaron modelos ni se agregaron migraciones de Tratamientos o Progreso.

---

## 10. Evidencias de pruebas

### SQLite: suite general previa a las pruebas paralelas nuevas

- Comando: `python manage.py test --verbosity 1`.
- 650 pruebas descubiertas: **649 aprobadas, 1 omitida, 0 fallidas**.
- La prueba omitida está en `recetas/test_api.py`, método `test_cierre_concurrente_postgresql`, reservado para PostgreSQL. No se modificó ese módulo.

### PostgreSQL 16: comprobaciones realizadas

| Alcance | Comando | Resultado |
|---|---|---|
| Tratamientos y Progreso | `python manage.py test tratamientos progreso --verbosity 1` | **96/96 aprobadas**, 15.032 s |
| Tratamientos, Progreso, Consultas y Citas | `python manage.py test tratamientos progreso consultas citas --verbosity 1` | **198/198 aprobadas**, 34.822 s |
| Suite completa anterior a las nuevas pruebas de concurrencia | `python manage.py test --verbosity 1` | **650/650 aprobadas**, 131.655 s |
| Concurrencia real de Kevin (2 casos) | `python manage.py test tratamientos.test_concurrencia progreso.test_concurrencia --verbosity 2` | **2/2 aprobadas**, 1.814 s |
| Suite completa con las pruebas nuevas | `python manage.py test --verbosity 1` | **652/652 aprobadas**, 4428.015 s, 0 omitidas |

Las dos pruebas nuevas utilizan `TransactionTestCase`, `ThreadPoolExecutor`, barrera de sincronización y conexiones Django independientes. En cada caso se comprueba una actualización aceptada (HTTP 200), otra rechazada por revisión obsoleta (HTTP 409), y la persistencia de los datos del ganador. Su resultado cubre el escenario probado; no constituye garantía absoluta contra todas las carreras posibles.

**Observación de rendimiento pendiente:** la suite de 652 pruebas tardó 4428.015 s (aprox. 73 min 48 s), muy por encima de los 131.655 s observados con 650 pruebas. Todas aprobaron, pero debemos investigar la diferencia sin asumir todavía su causa.

### Otras verificaciones

- `python manage.py check`: sin problemas.
- `python manage.py makemigrations --check --dry-run`: `No changes detected`.
- `python manage.py migrate --check`: sin migraciones pendientes, comprobado previamente.
- `git diff --check`: sin errores en los archivos rastreados modificados.
- El archivo local `.env` está ignorado por `.gitignore`; no debe publicarse.

---

## 11. Base de datos

### SQLite

Suite anterior de 650 pruebas: 649 aprobadas, 1 omitida por requerir PostgreSQL y 0 fallidas. Tras añadir las dos pruebas nuevas, no se ha registrado una nueva ejecución general en SQLite.

### PostgreSQL 16

- Motor verificado: `django.db.backends.postgresql`.
- Base local: `fisio_citas`, puerto local `55434`.
- Contenedor Docker: `jgr-fisio-postgres`, imagen `postgres:16`, estado `healthy` y `pg_isready` aceptando conexiones.
- Controlador de Python: Psycopg 3.3.9.
- Suite general con **652/652 pruebas aprobadas y 0 omitidas**.
- Django creó y eliminó `test_fisio_citas` para las pruebas; la base principal no fue objeto de esas operaciones de prueba.

### Migraciones

No se alteraron los modelos clínicos ni se generaron migraciones nuevas por esta implementación. Las verificaciones de migraciones se realizaron antes de agregar los dos archivos nuevos de pruebas, que no cambian modelos.

---

## 12. Pendientes antes de publicar

1. Investigar la duración anormal de la suite general en PostgreSQL (**4428.015 s** frente a **131.655 s** en la ejecución anterior). No hay fallos funcionales registrados, pero se requiere entender la causa o documentar una explicación fundada.
2. Revisar el contenido y alcance de los **11 archivos nuevos** y los **8 modificados** antes de agregarlos a Git; comprobar que corresponden exclusivamente a Kevin y al cambio compartido autorizado de `config/urls.py`.
3. Realizar las verificaciones finales de formato, estado de Git y rama `main`. Verificar que el remoto no haya recibido cambios incompatibles antes de publicar.
4. Una vez validado todo, realizar `git commit` y a continuación `git push origin main`, incluyendo únicamente archivos autorizados. No publicar cambios parciales ni utilizar comandos destructivos.
5. Confirmar el hash publicado en GitHub.
6. Coordinar con Jairo la integración final del adaptador React a estas APIs; **todavía no se declara verificada**.

**Comprobaciones ya superadas:** APIs clínicas, permisos y privacidad probados, seguridad de vistas HTML, 652 pruebas PostgreSQL, dos escenarios de concurrencia real, migraciones sin cambios y revisión inicial de las rutas compartidas.

---

## 13. Estado de publicación

**Rama:** main.

**Commit base verificado:** `c217a5f`.

Los archivos nuevos y modificaciones de Kevin permanecen en su copia local de trabajo.

La entrega de Tratamientos y Progreso todavía no tiene un commit propio publicado confirmado en esta conversación.

La publicación se realizará únicamente después de completar las verificaciones acordadas con el equipo.

---

## 14. Conclusión

Las APIs de Tratamientos y Progreso y el historial clínico del paciente están implementados con permisos, protección de datos privados y control optimista de versiones mediante `expectedRevision`.

Las vistas HTML de edición fueron reforzadas para rechazar operaciones sin permisos o realizadas sobre revisiones obsoletas. Los cambios conservan los modelos y migraciones existentes.

Se validó funcionalmente la solución en SQLite y PostgreSQL 16. En PostgreSQL se aprobaron **652 de 652 pruebas**, incluidas dos pruebas paralelas reales de concurrencia para Tratamientos y Progreso. Se mantiene como observación la duración inusualmente elevada de la última suite general.

**Responsable:** Kevin
**Estado de entrega:** Backend clínico verificado; revisión de rendimiento, auditoría final de Git y publicación pendientes. La conexión definitiva con React se verificará con Jairo.
