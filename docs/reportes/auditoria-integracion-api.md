# Auditoría de integración API — Django existente

**Fecha:** 4 de diciembre de 2026.  
**Responsable:** 09-integrador-api, por encargo del Orquestador.  
**Tipo:** inspección estática; no implementación ni validación HTTP en ejecución.

## 1. Alcance y dictamen

Se leyeron íntegros `AGENTS.md`, `agents/frontend/09-integrador-api.md` y `docs/brief.md`. El encargo de este agente autoriza únicamente este informe. Durante la ejecución, el usuario aprobó «Mocks primero»: crear `frontend/` independiente, con estructura y componentes compartidos, sin formularios ni integración real. Esta autorización acotada no permite modificar Django ni exponer una API.

**Confirmado en código:** existe una aplicación Django de páginas HTML, formularios y sesiones, con **dos endpoints auxiliares JSON de citas**. Esto **no constituye una API REST completa** para sustituir el frontend de todos los módulos.

**Bloqueo de integración API real:** siguen pendientes la tecnología de exposición, el responsable backend y los contratos aprobados; no hay agente backend asignado por la plantilla. Este agente tampoco ha recibido traspaso de infraestructura HTTP. La base React con mocks sí está autorizada dentro del alcance indicado, sin formularios ni conexión real.

No se crearon endpoints, cliente HTTP, React, migraciones ni dependencias. No se modificaron Django, templates o bases de datos. No se leyeron `.env`, bases de datos ni fixtures privados. El único archivo escrito por esta auditoría es este informe.

## 2. Inventario confirmado de superficies HTTP

Las rutas siguientes proceden de `config/urls.py` y de los `urls.py` indicados. Son rutas del servidor, no rutas React ni promesas de endpoints nuevos. Métodos descritos como GET/POST son ramas observadas, no necesariamente restricciones mediante decoradores.

### 2.1 Autenticación y páginas HTML principales

| Ruta real | Operación observada | Respuesta y acceso | Evidencia |
| --- | --- | --- | --- |
| `/` | Redirección | 302 hacia redirección por rol | `config/urls.py:15–22` |
| `/usuarios/login/` | GET formulario; POST `username`, `password` mediante `request.POST` | HTML; éxito 302 a redirección por rol; fallo mensaje y HTML, no error JSON | `usuarios/views.py:65–112` |
| `/usuarios/logout/` | Cierre de sesión sin restricción explícita de método | Redirección a login; también alcanzable por GET en el código actual | `usuarios/views.py:119–125` |
| `/usuarios/registro/` | GET/POST de registro de paciente | HTML/302; rol PACIENTE asignado en servidor, no elegido libremente por cliente | `usuarios/views.py:217–477` |
| `/usuarios/redirigir/` | Selección de dashboard por sesión/rol | Redirecciones; no devuelve identidad JSON | `usuarios/views.py:132–210` |
| `/usuarios/perfil/`, `/usuarios/perfil/editar/`, `/usuarios/cambiar-contrasena/` | Consulta; edición GET/POST; cambio GET/POST | HTML/302; sesión y perfil autorizado | `usuarios/views.py:484–685` |
| `/usuarios/recuperar-contrasena/`, `/usuarios/recuperar-contrasena/enviado/`, `/usuarios/restablecer-contrasena/<uidb64>/<token>/`, `/usuarios/restablecer-contrasena/completo/` | Flujo de vistas Django de recuperación | Templates y redirecciones, no recuperación JSON | `usuarios/urls.py:73–110` |
| `/usuarios/dashboard/{administrador,recepcionista,fisioterapeuta,paciente}/` | Páginas diferenciadas por rol | HTML con contexto; no métricas JSON | `usuarios/urls.py:118–140`, `usuarios/views.py:720–931` |
| `/citas/`, `/citas/mis-citas/`, `/citas/<cita_id>/` | Consulta | HTML; filtrado por rol/propiedad | `citas/views.py:206–271,388–424` |
| `/citas/agendar/`, `/citas/<cita_id>/editar/`, `/citas/<cita_id>/cancelar/` | GET formulario y POST de operación | HTML/302; validaciones de formulario/estado; no cuerpo JSON de escritura | `citas/views.py:278–381,448–729` |
| `/citas/confirmar/` | GET lista; POST `cita_id` | HTML/302; solo gestión | `citas/views.py:736–827` |
| `/citas/horarios/`, `/citas/emergencia/` | Consulta | HTML; no reserva ni servicio de emergencias por API | `citas/disponibilidad_views.py:180–296`, `citas/views.py:834–850` |
| `/admin/` | Administración Django | Interfaz administrativa, no API para SPA | `config/urls.py:27–30` |

### 2.2 Otras familias HTML existentes

Inventario agrupado de rutas, **no contrato exhaustivo de campos/permisos por operación**:

| Familia | Rutas relativas confirmadas | Fuente |
| --- | --- | --- |
| `/administracion/` | `usuarios/`, `usuarios/<usuario_id>/`, `usuarios/<usuario_id>/editar/`, `usuarios/<usuario_id>/estado/` | `administracion/urls.py` |
| `/pacientes/` | raíz, `registrar/`, `<paciente_id>/`, `<paciente_id>/editar/`, `<paciente_id>/historial/`, `<paciente_id>/eliminar/` | `pacientes/urls.py` |
| `/fisioterapeutas/` | raíz, `registrar/`, `<fisioterapeuta_id>/`, `<fisioterapeuta_id>/editar/`, `<fisioterapeuta_id>/horario/`, `<fisioterapeuta_id>/horario/nuevo/`, `horarios/<horario_id>/editar/`, `horarios/<horario_id>/estado/`, `<fisioterapeuta_id>/estado/` | `fisioterapeutas/urls.py` |
| `/precios/` | raíz, `registrar/`, `<servicio_id>/editar/` | `precios/urls.py` |
| `/consultas/` | `iniciar/<cita_id>/`, `<consulta_id>/valoracion/`, `<consulta_id>/`, `<consulta_id>/finalizar/` | `consultas/urls.py` |
| `/tratamientos/` | `consulta/<consulta_id>/nuevo/`, `consulta/<consulta_id>/historial/`, `<tratamiento_id>/`, `<tratamiento_id>/editar/` | `tratamientos/urls.py` |
| `/progreso/` | `consulta/<consulta_id>/registrar/`, `consulta/<consulta_id>/editar/`, `consulta/<consulta_id>/`, `paciente/<consulta_id>/` | `progreso/urls.py` |
| `/recetas/` | `consulta/<consulta_id>/nueva/`, `consulta/<consulta_id>/`, `<receta_id>/`, `<receta_id>/editar/`, `paciente/<receta_id>/` | `recetas/urls.py` |
| `/notificaciones/` | raíz, `<notificacion_id>/`, `<notificacion_id>/leer/`, `leer-todas/` | `notificaciones/urls.py` |
| `/calificaciones/` | `cita/<cita_id>/calificar/`, `<calificacion_id>/`, `mis-calificaciones/`, `administracion/` | `calificaciones/urls.py` |
| `/reportes/` | raíz, `citas/`, `pacientes/`, `fisioterapeutas/`, `ingresos/` | `reportes/urls.py` |

No deducir operaciones API desde un nombre de template: por ejemplo, la existencia de `templates/administracion/crear_usuario.html` no confirma una ruta de creación en `administracion/urls.py`. Los contextos ORM de las vistas tampoco son DTOs publicados.

### 2.3 JSON auxiliar: disponibilidad

**Ruta confirmada:** `/citas/horarios/api/`, resuelta por `citas/urls.py:45–49` a `citas/disponibilidad_views.py:299–432`.

- Uso observado: consulta GET; la vista lee `request.GET`, sin decorador de restricción GET. No hay body JSON.
- Sesión obligatoria (`login_required`). Roles: ADMINISTRADOR, RECEPCIONISTA y PACIENTE, mediante `exigir_rol(..., ROLES_AGENDAR)`. FISIOTERAPEUTA no está autorizado a esta consulta.
- Query: `servicio`, `fisioterapeuta`, `fecha`, todos requeridos; IDs positivos ASCII decimales de hasta 18 caracteres; fecha procesada con `parse_date`, no pasada.
- 200: objeto con `ok: true`, `servicio` y `fisioterapeuta` como nombres, `fecha` ISO, `duracion_minutos`, `horarios: [{hora, hora_fin, disponible}]`, `hay_disponibles`. Horas `HH:MM`.
- 400 JSON: `ok: false`, `error` textual para parámetros/fecha inválidos o pasada.
- 404 JSON: `ok: false`, `error` para servicio no activo/no encontrado o fisioterapeuta no disponible.
- Sesión ausente: redirección a login, **no 401 JSON**. Rol/perfil no autorizado: `PermissionDenied`, normalmente respuesta HTML 403.
- El cálculo excluye citas canceladas, considera duración y solapamientos, jornada y pasado; mantiene inicios cada 60 minutos (`construir_horarios_disponibles`, líneas 45–177).
- Es una fotografía de disponibilidad, no bloqueo/reserva de cupo. La escritura debe volver a validar en servidor.

Consumidor existente: `templates/citas/agendar_cita.html:578–615`, con `fetch` de consulta y cabecera `X-Requested-With`. Esta cabecera no sustituye sesión, permisos ni CSRF. Ya descarta respuestas de consultas anteriores.

### 2.4 JSON auxiliar: calendario

**Ruta confirmada:** `/citas/calendario/eventos/`, `citas/urls.py:33–37`, `citas/calendario_views.py:21–146`.

- Uso observado: GET con `start`, `end`; sin body ni restricción GET explícita.
- Procesa los primeros diez caracteres con `parse_date`; exige fechas válidas, `end > start`, intervalo máximo de 62 días. Inicio inclusivo y fin exclusivo.
- 200: array de eventos con `id` string, `title`, `start`, `end`, `url`, colores y `extendedProps` (`estado`, `paciente`, `fisioterapeuta`, `servicio`, `duracion_minutos`).
- `start`/`end` se serializan como fecha-hora local de clínica, a minutos y **sin offset**; no tratarlos automáticamente como UTC. Configuración: `America/Mexico_City`, `USE_TZ=True` en `config/settings.py:135–141`.
- `extendedProps.estado` usa la etiqueta de presentación, no un contrato de enum canónico. `url` apunta al detalle HTML Django.
- 400 JSON: `{error: texto}`; no usa el mismo envoltorio que disponibilidad.
- `login_required` y `obtener_citas_permitidas`: administración/recepción ven todas las citas; fisioterapeuta/paciente solo propias. Los fallos de autorización no tienen envoltorio JSON uniforme. La validación de intervalo precede al filtrado autorizado.

Consumidor existente: `templates/citas/agenda.html:363–370`, mediante la fuente de eventos de FullCalendar.

## 3. Sesión, cookies y CSRF

**Confirmado:**

- `config/settings.py:34–65` habilita auth, sessions, messages y middleware de sesión, CSRF y autenticación. `usuarios/views.py` utiliza `authenticate`, `login`, `logout`; no entrega tokens de acceso.
- Login recibe datos de formulario, no `application/json`. Un cliente que envíe JSON no satisface `request.POST` automáticamente.
- Los formularios activos incluyen `{% csrf_token %}`: ejemplos `templates/usuarios/login.html:73`, `templates/citas/agendar_cita.html:88`, `templates/citas/cancelar_cita.html:118`.
- La consulta GET JSON funciona en el origen Django con cookies del navegador; no necesita body de CSRF para una lectura segura. No se observó `csrf_exempt` en la búsqueda de Python.
- No hay ajustes explícitos de cookies, CORS o `CSRF_TRUSTED_ORIGINS` en el archivo de settings inspeccionado. No se inspeccionó configuración efectiva del entorno.

**Consecuencias y pendientes:**

1. El mecanismo inferido de Django es sesión mediante cookie (nombres habituales por defecto `sessionid`/`csrftoken`); no se verificaron cookies reales, atributos, vencimiento ni cabeceras de producción.
2. No tratar un 302 seguido de HTML de login como éxito JSON. La autorización actual mezcla redirecciones, HTML 403/404 y errores JSON particulares.
3. Una SPA independiente necesita acordar obtención/renovación de CSRF e identidad/sesión. No existe aquí un contrato JSON de identidad, bootstrap CSRF, login/logout o expiración; no inventar sus URLs.
4. Propuesta futura: sesión HttpOnly y CSRF de Django, nunca copiar sesión a almacenamiento web ni registrar credenciales. Para mutaciones asíncronas, acordar envío del token CSRF y cookies; no deshabilitar protección para facilitar integración.
5. El logout actual muta sesión por GET sin restricción explícita (`usuarios/views.py:119`). Es un riesgo a corregir por propietario backend con aprobación y regresión; no se corrigió durante la auditoría.
6. Un frontend en otro puerto es otro origen aunque comparta host: no asumir que compartir cookies habilita CORS o elimina comprobaciones de origen CSRF.

## 4. Autorización de cuatro roles

Valores confirmados en `usuarios/models.py:7–11`: **ADMINISTRADOR, RECEPCIONISTA, FISIOTERAPEUTA, PACIENTE**. No reducir a ADMIN/USER.

| Rol | Evidencia confirmada de alcance | Precaución contractual |
| --- | --- | --- |
| Administrador | Todas las citas, confirmación y gestión; dashboard propio; reportes con `rol_requerido(["ADMINISTRADOR"])` | El código también admite acceso clínico en `consultas/views.py:50–52`; el brief exige política clínica expresa, no asumir aprobación automática |
| Recepcionista | Todas las citas; agenda/confirmación; gestión de pacientes mediante `GESTION` en `pacientes/views.py` | No trasladar datos clínicos completos a una respuesta por reutilizar un modelo; registro de paciente excluye antecedentes para este rol (`pacientes/views.py:143–147`) |
| Fisioterapeuta | Citas propias; pacientes vinculados por citas (`pacientes_visibles`); acceso clínico condicionado al profesional asignado (`consultas/views.py:54–59`) | No está en `ROLES_AGENDAR`; permisos de escritura clínica no equivalen a gestionar cuentas o cualquier paciente |
| Paciente | Citas propias; paciente de reserva fijado en servidor (`configurar_paciente`, `agendar_cita`); edición/cancelación propia con restricciones de estado | No hay permiso general de listado de pacientes; `incluir_propio` es explícito. No exponer historias ajenas por IDs recibidos |

`usuarios/decorators.py:13–98` exige cuenta/perfil activos y permite superusuario activo incluso sin perfil; un perfil desactivado se bloquea antes del bypass. El rol denegado provoca redirección, no necesariamente 403.

`citas/views.py:54–146` vuelve a comprobar cuenta/perfil y filtra por propietario; `detalle_cita` busca sobre ese conjunto y puede devolver 404 para IDs ajenos. `editar_cita` y `cancelar_cita` repiten permisos y bloquean estados distintos de PROGRAMADA/CONFIRMADA. Confirmar requiere gestión y cita futura PROGRAMADA.

No todas las funciones auxiliares son idénticas: `consultas/views.py:22–63` comprueba superusuario antes de perfil activo, aunque sus vistas también usan el decorador de rol. No reutilizar auxiliares aislados como nueva autorización API sin revisar el flujo completo.

Las notificaciones se filtran por perfil propio; marcar una/todas requiere POST y devuelve redirección (`notificaciones/views.py:13–126`). Esto tampoco es API JSON. Estas comprobaciones demuestran controles existentes, **no certifican exhaustivamente la seguridad de todas las rutas**.

## 5. Contratos disponibles y vacíos

### Confirmados por inspección, no contratos versionados aprobados

- Rutas, parámetros y respuestas auxiliares descritos arriba.
- Valores de roles, controles de propiedad y ciclo de citas observados.
- Formularios Django y modelos como referencia de reglas: `citas/forms.py`, `citas/models.py`, `precios/models.py`, `usuarios/views.py`.
- Consumidores de templates que demuestran uso de los dos endpoints.

### Ausentes o pendientes de aprobación

- En el momento del inventario no existía `docs/contratos/`; la búsqueda de nombres `contrato`, `openapi` y `swagger` no encontró archivos. No se identificó contrato API versionado. Los contratos frontend que se publiquen después para la base con mocks serán nuevos y posteriores a esta inspección: no contradicen este hallazgo temporal ni confirman una API real.
- No se identificó registro de una API REST general en `config/urls.py`. `requirements.txt` y `INSTALLED_APPS` no declaran Django REST Framework ni paquete CORS. Esto no obliga a instalarlos: la tecnología de exposición es decisión pendiente.
- Faltan contratos JSON de identidad/sesión, CRUD de entidades, operaciones clínicas, métricas, reportes, notificaciones y calificaciones; una página HTML no los proporciona.
- Al realizar el inventario faltaban interfaces de repositorios/casos de uso/DTOs/DI y contrato del agente de autenticación para el frontend futuro; los nuevos contratos frontend deberán distinguir mocks de integración real.
- Faltan formato de error homogéneo, errores por campo, paginación/filtros, política de conflictos/concurrencia, versionado y compatibilidad.
- Se debe fijar precisión monetaria, IDs, nulabilidad, fechas, horas locales y enum canónico; los JSON auxiliares no resuelven estos contratos para todo el dominio.
- Pendientes: separación entre permisos administrativos/clínicos, política de cancelación, minimización de datos, caché privada y ausencia de datos clínicos en logs.

## 6. Estrategia propuesta: coexistencia con `frontend/` independiente

**Estado actualizado por el Orquestador:** la carpeta `frontend/` independiente y la base con mocks (estructura y componentes compartidos, sin formularios ni integración real) ya están autorizadas. La publicación, el origen y la integración descritos a continuación siguen siendo propuestas pendientes; no se afirma que estén implementados.

### Alternativa recomendada para decidir

Mantener Django/templates operativos e intactos y alojar la base React/Vite con mocks en `frontend/`, según la autorización recibida. Carpeta independiente no implica necesariamente origen público distinto; la publicación y su configuración aún deben decidirse.

- Preferir publicación bajo el mismo origen con un prefijo de interfaz acordado, sin capturar rutas Django ni `/admin/`. El prefijo y el mecanismo de servicio/proxy aún deben aprobarse; no se proponen URLs API como si existieran.
- Mantener los flujos no migrados mediante navegación de documento a las rutas HTML actuales. No obtener HTML por `fetch` para raspar datos ni convertir templates en una falsa API.
- Migrar por capacidades, con reversión a las páginas originales; no reemplazar simultáneamente autorización, agenda y clínica.
- En desarrollo, acordar proxy hacia Django si procede, sin instalar dependencias ni cambiar configuración en esta auditoría.
- Si el usuario exige orígenes separados, el backend deberá definir CORS limitado a orígenes concretos, credenciales, CSRF de orígenes confiables y cookies/HTTPS compatibles. No usar CORS universal con credenciales ni resolverlo con `csrf_exempt`. También debe aprobarse cualquier nueva dependencia.

### Secuencia segura y propietarios

1. **Usuario + Orquestador:** registrar la autorización «Mocks primero» y limitar la base React a estructura y componentes compartidos, sin formularios ni integración real. Para ampliar ese alcance, resolver contratos funcionales/formularios pendientes; para conectar Django, aprobar exposición API, contratos y responsable backend. La publicación/origen continúa pendiente.
2. **Backend designado:** documentar operaciones existentes y nuevas necesarias, métodos, rutas, permisos por rol/recurso, cuerpos, DTOs, errores y sesión; validar preservación de reglas actuales. Elegir implementación Django nativa u otra opción solo con autorización.
3. **Arquitecto + Autenticación:** acordar repositorios, DI, DTOs y contrato de sesión; separar simulación de acceso real. El Orquestador registra el traspaso exclusivo de infraestructura HTTP al integrador.
4. **Backend + QA:** validar contratos sobre datos ficticios en entorno aislado; nunca importar base original ni ejecutar escrituras contra clínica.
5. **Integrador:** únicamente entonces construir cliente central/adaptadores, con transporte de cookies/CSRF aprobado, validación de respuestas, errores tipados, abortos y descarte de respuestas obsoletas. Las pantallas no deben tener `fetch` directo.
6. **QA:** autorizar migración de una capacidad después de comparar comportamiento con Django, probar cuatro roles/propiedad y documentar reversión. No activar escrituras duplicadas ni reintentos automáticos de reservas sin política de idempotencia.

## 7. Preguntas bloqueantes para el usuario

1. Con `frontend/` independiente ya aprobado, ¿bajo qué origen/prefijo se publicaría y quién aprobará su configuración de despliegue?
2. ¿Cómo quiere exponer la API real: vistas JSON Django nativas o una tecnología adicional expresamente aprobada? ¿Quién será el responsable backend y de sus pruebas?
3. ¿Se conserva sesión por cookies/CSRF? ¿Cuál será el despliegue real y quién aprobará cookies, HTTPS, CORS y expiración?
4. ¿Qué módulo se migra primero y cuáles permanecen como páginas Django durante la transición?
5. ¿Qué acceso clínico se autoriza al administrador y qué campos precisos puede recibir cada rol? Debe resolverse la diferencia entre facultades del código y política del brief.
6. ¿Quién aprueba los contratos versionados, tablas de formularios pendientes, manejo de conflictos y criterios de aceptación antes de implementar?

## 8. Verificaciones, evidencia y pendientes de QA

**Realizado aquí:** lecturas de código/documentación y búsquedas de rutas, `JsonResponse`, CSRF y contratos. Son reproducibles inspeccionando los archivos citados; no se levantó servidor, no se enviaron solicitudes, no se instalaron paquetes ni se ejecutaron tests.

**Evidencia histórica únicamente:** `docs/qa/validacion-local.md:5–20` registra en Linux `manage.py check` sin problemas, **483 tests OK**, migración sobre SQLite nueva y una comprobación HTTP de login. **No se reejecutó nada de ello en esta auditoría** ni constituye aceptación de una API real o de la nueva base React con mocks.

**Pruebas futuras propuestas, no ejecutadas:** respuestas y Content-Type de ambos JSON; intervalos y parámetros inválidos; sesión ausente/expirada; cuatro roles y perfiles inactivos; IDs ajenos; CSRF faltante/incorrecto en mutaciones; conflicto de reservas concurrentes y duración; reprogramación/confirmación/cancelación; formatos monetarios y temporales; restricción de orígenes; ausencia de filtraciones clínicas en errores/logs; regreso seguro a HTML. Ejecutarlas solo con autorización, responsable y datos ficticios aislados.

**Entrega:** contrato consumido = código Django y brief como evidencia; contrato publicado = este inventario estático y propuestas explícitas, no API aprobada. Estado final: documentación completada; base React con mocks autorizada únicamente para estructura y componentes compartidos, sin formularios ni integración real. La integración API real sigue bloqueada por tecnología, responsable y contratos pendientes. Los contratos frontend posteriores al inventario deberán evaluarse como nueva documentación, no como evidencia de API existente.
