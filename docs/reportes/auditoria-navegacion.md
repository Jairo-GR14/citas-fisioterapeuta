# Auditoría de navegación — Fisio-Citas Django

**Responsable:** 07-navegacion. **Fecha:** 2026-12-04. **Modalidad:** inspección estática, no implementación ni aprobación funcional.

## 1. Alcance, fuentes y bloqueos

Se leyeron íntegros `AGENTS.md` y `agents/frontend/07-navegacion.md`. Por asignación expresa, este informe se entrega únicamente en `docs/reportes/auditoria-navegacion.md`, no en el nombre genérico del perfil. No se modificaron código, templates, configuración, dependencias ni bases de datos. No se leyeron `.env` ni datos privados; no se ejecutaron Django, servidor, tests o consultas a BD.

Fuentes consumidas:

- `docs/brief.md` completo: requisitos en planificación, **no autorización**.
- `docs/formularios-por-definir.md` completo: faltan tablas completas y aprobación.
- `docs/inventario-templates.md` completo: inventario existente reutilizado, no sustituido.
- `docs/coordinacion/ESTADO_INICIAL.md`: frontend activo Django Templates.
- `config/urls.py`, los 13 `urls.py` incluidos y sus vistas/auxiliares de navegación; decorador en `usuarios/decorators.py`.
- Plantillas activas: barrido estático de nombres `{% url %}`, herencias y enlaces `#` de los 81 HTML; lectura contextual de dashboards, detalle/mis citas, detalle de consulta, historial de paciente y componentes base.
- `docs/referencias/templates_originales/`: comparación binaria de los 81 HTML contra los activos; **0 diferencias** al inspeccionar. La equivalencia no prueba ejecución.

**Referencia recuperada:** existe `docs/referencias/Actividad_03_Presentada.pdf`; el nombre `Actividad_03_Caso_de_estudio_PRESENTADO.pdf` que cita el encabezado del brief no es el archivo presente. No se rehízo la auditoría del PDF: las diferencias de negocio de este informe se contrastan contra el brief, no contra una nueva lectura integral del PDF.

**Decisión posterior del usuario — «Mocks primero»:** quedan autorizadas la carpeta independiente `frontend/`, su base técnica, estructura y componentes compartidos, sin formularios de negocio ni integración. Ya no existe un bloqueo global para iniciar esa base frontend. La API real continúa pendiente de tecnología, responsable backend y contratos; los formularios de negocio requieren tablas completas y aprobación. Las rutas de negocio propuestas en este informe siguen sin aprobarse. Esta actualización es solo documental: no implementa router, guardas, componentes ni API. Arquitectura e integración API tienen auditorías paralelas de sus propietarios y no se editan en esta entrega.

## 2. Cobertura del inventario real

| Fuente | Cobertura estática |
|---|---|
| Raíz | `config/urls.py`: `/` redirige al selector de rol; `/admin/` monta Django Admin, separado del panel de negocio |
| Módulos | 13 URLconfs; **78 rutas nombradas**, sin contar `inicio` ni las rutas internas de Django Admin |
| HTML activos | **81**, mismo conjunto de referencia original; clasificación reutilizada en `docs/inventario-templates.md` |
| Referencias de navegación | Ningún nombre literal `{% url 'namespace:nombre' %}` sin correspondencia en los URLconfs inspeccionados |
| Permisos | Lectura de decoradores, helpers de rol y filtros de propiedad; no prueba dinámica de autorización |
| Formularios | Solo revisión contextual de flujos; no inventario exhaustivo campo/validación, delegado a arquitectura/formularios |
| QA visual/ejecución | No realizada: sin navegador, tamaños móviles, back/forward, correo, 403/404/500 ni fixtures |

No confundir «nombre literal resuelto» con «enlace correcto»: no se ejecutó `reverse`, no se validaron todos los argumentos ni todas las ramas, no se certifica ausencia de rutas rotas en runtime.

### Convenciones para las tablas

- **A:** Administrador; **R:** Recepcionista; **F:** Fisioterapeuta; **P:** Paciente.
- Los prefijos de módulo se suman al sufijo mostrado; `:id` representa el convertidor entero Django con el nombre exacto del URLconf.
- «Propio» implica filtro de recurso en servidor, no solo menú oculto.
- Las acciones de estado y JSON **no son páginas independientes**. Los nombres Django exactos se conservan en cada URLconf citado.
- Un superusuario no es un quinto rol de negocio. Existen excepciones privilegiadas en helpers/decoradores; no deben trasladarse automáticamente a una nueva política.

## 3. Inventario real de rutas, pantallas y acciones

### 3.1 Acceso, sesión y dashboards — `/usuarios/` (15)

Fuente: `usuarios/urls.py`, `usuarios/views.py`.

| Sufijo real | Función/pantalla | Acceso observado |
|---|---|---|
| `login/` | Login | Público; si ya tiene sesión, selector por rol |
| `logout/` | Cierre de sesión y vuelta a login | Vista sin decorador ni restricción POST |
| `redirigir/` | Selector de dashboard | Sesión; verifica actividad/perfil/rol, cierra sesión si inválido |
| `registro/` | Autorregistro y creación de paciente | Público; no permite escoger otro rol; sesión existente redirige |
| `perfil/` | Perfil propio | Sesión + cuenta/perfil autorizados |
| `perfil/editar/` | Editar nombre, apellidos, correo, teléfono propios | Igual; no asignación de roles |
| `cambiar-contrasena/` | Cambiar contraseña conservando sesión | Igual |
| `recuperar-contrasena/` | Solicitud de recuperación | Vistas de auth Django |
| `recuperar-contrasena/enviado/` | Confirmación de solicitud | Vistas de auth Django |
| `restablecer-contrasena/<uidb64>/<token>/` | Restablecimiento con token | Vistas de auth Django; no autenticación frontend inventada |
| `restablecer-contrasena/completo/` | Fin del restablecimiento | Vistas de auth Django |
| `dashboard/administrador/` | Dashboard A | Decorador A |
| `dashboard/recepcionista/` | Dashboard R | Decorador R |
| `dashboard/fisioterapeuta/` | Dashboard F | Decorador F; citas propias |
| `dashboard/paciente/` | Dashboard P | Decorador P; citas propias |

La raíz `/` usa `RedirectView` no permanente hacia `usuarios:redireccion_por_rol`; este último requiere login. El login exitoso siempre va al selector, no se observó restauración de `next` en `iniciar_sesion`.

### 3.2 Gestión y catálogos

| Prefijo (número) / fuente | Sufijos reales | Pantallas/funciones y permisos |
|---|---|---|
| `/administracion/` (4), `administracion/urls.py`, `views.py` | `usuarios/`; `usuarios/:usuario_id/`; `usuarios/:usuario_id/editar/`; `usuarios/:usuario_id/estado/` | A: lista/búsqueda, detalle, edición de cuenta/rol y cambio de estado. Estado exige POST. No ruta de alta administrativa, roles ni permisos independientes |
| `/pacientes/` (6), `pacientes/urls.py`, `views.py` | raíz; `registrar/`; `:paciente_id/`; `:paciente_id/editar/`; `:paciente_id/historial/`; `:paciente_id/eliminar/` | Lista A/R y F con pacientes relacionados a sus citas. Registro/edición A/R; R sin edición de antecedentes. Detalle A/R, F relacionado o P propio. Historial A, F relacionado filtrado además a sus citas, P propio; R denegado. `eliminar` es confirmación/desactivación solo A, no borrado |
| `/fisioterapeutas/` (9), `fisioterapeutas/urls.py`, `views.py`, `horarios_views.py` | raíz; `registrar/`; `:fisioterapeuta_id/`; `:fisioterapeuta_id/editar/`; `:fisioterapeuta_id/estado/`; `:fisioterapeuta_id/horario/`; `:fisioterapeuta_id/horario/nuevo/`; `horarios/:horario_id/editar/`; `horarios/:horario_id/estado/` | Lista/detalle/horario con sesión: A/R ven todos; otros ven profesionales y horarios activos. Alta/edición de profesional **A/R**. Estado de profesional solo A y POST. Alta/edición/estado de horario **A/R**; estado POST |
| `/precios/` (3), `precios/urls.py`, `views.py` | raíz; `registrar/`; `:servicio_id/editar/` | Lista/búsqueda con sesión; A ve todos, restantes solo servicios activos. Registrar/editar solo A. Actividad del servicio se gestiona dentro del formulario, no mediante ruta de borrado |

Fuentes concretas de alcance: `pacientes/views.py:65-88,215-253,374-418,425-509`; `fisioterapeutas/views.py:26-29,72-87,131-135,380-391`; `fisioterapeutas/horarios_views.py:144-181,253-256,336-340`; `precios/views.py:66-104,111,154`.

La desactivación de pacientes/profesionales conserva historial y se bloquea ante citas en proceso o futuras pendientes según las vistas. Las vistas administrativas también protegen determinadas modificaciones de cuenta/rol y registran actividad (`administracion/views.py`); no convertir estas acciones en borrado durante modernización.

### 3.3 Agenda y reserva — `/citas/` (11)

Fuente: `citas/urls.py`; hay auxiliares **realmente conectados** en `calendario_views.py` y `disponibilidad_views.py`.

| Sufijo real | Función | Acceso observado |
|---|---|---|
| raíz | Agenda/calendario | A/R global; F propias; P propias |
| `agendar/` | Nueva reserva | A/R/P; P fijado a paciente propio activo |
| `mis-citas/` | Histórico y próxima cita | P propio |
| `calendario/eventos/` | Alimentación JSON de calendario | Mismo filtro de visibilidad que agenda; intervalo válido hasta 62 días |
| `horarios/` | Consulta independiente de disponibilidad | A/R/P |
| `horarios/api/` | JSON auxiliar de disponibilidad para reserva | A/R/P; no es API REST integral de negocio |
| `confirmar/` | Lista y acción de confirmación | A/R; POST con `cita_id`; solo PROGRAMADA futura |
| `emergencia/` | Contacto prioritario | A/R/P; contexto `clinica` vacío, datos pendientes |
| `:cita_id/` | Detalle | A/R global; F/P propios |
| `:cita_id/editar/` | Editar/reprogramar | A/R/P propio; PROGRAMADA o CONFIRMADA |
| `:cita_id/cancelar/` | Confirmación de cancelación con motivo | A/R/P propio; PROGRAMADA o CONFIRMADA; conserva registro |

Reglas que afectan el recorrido y deben preservarse:

- `citas/views.py:30-39,117-182`: F no puede agendar/editar/cancelar mediante estas vistas; P no reserva por terceros.
- `citas/views.py:473-531`: cambiar profesional, fecha, hora o servicio devuelve la cita a PROGRAMADA; cambiar servicio recalcula estimado.
- `citas/views.py:630-675`: cancelación exige motivo válido y guarda texto, no elimina cita.
- `citas/views.py:774-803`: no confirmar una cita ya no programada ni pasada.
- `citas/views.py:395-423`: acceso a consulta desde detalle reservado a A/F; inicio solo confirmada, sin consulta existente y llegada su hora.
- `citas/disponibilidad_views.py:45-170`: disponibilidad considera duración del servicio y citas existentes; inicios conservados cada 60 minutos. La UI debe mostrar inicio/fin y errores de disponibilidad, no suplantar validación del servidor.
- Existe otra `horarios_disponibles` en `citas/views.py`, pero `urls.py` conecta **la del auxiliar**. También `fisioterapeutas/views.py` contiene una vista de horario que no es la conectada: la ruta usa `horarios_views`. No contar funciones no conectadas como pantallas adicionales.

### 3.4 Atención clínica y seguimiento

| Prefijo (número) / fuente | Sufijos reales | Pantallas/acciones y permisos |
|---|---|---|
| `/consultas/` (4), `consultas/urls.py`, `views.py` | `iniciar/:cita_id/`; `:consulta_id/valoracion/`; `:consulta_id/`; `:consulta_id/finalizar/` | Inicio, valoración/diagnóstico, detalle y cierre. A o F asignado a la cita; no R/P en estas rutas |
| `/tratamientos/` (4), `tratamientos/urls.py`, `views.py` | `consulta/:consulta_id/nuevo/`; `consulta/:consulta_id/historial/`; `:tratamiento_id/`; `:tratamiento_id/editar/` | Registro, historial por consulta, detalle y edición. A/F asignado mediante `obtener_consulta`/`verificar_acceso` |
| `/progreso/` (4), `progreso/urls.py`, `views.py` | `consulta/:consulta_id/registrar/`; `consulta/:consulta_id/editar/`; `consulta/:consulta_id/`; `paciente/:consulta_id/` | Registro, edición y detalle A/F asignado; lectura P del progreso de su propia consulta en variante paciente |
| `/recetas/` (5), `recetas/urls.py`, `views.py` | `consulta/:consulta_id/nueva/`; `consulta/:consulta_id/`; `:receta_id/`; `:receta_id/editar/`; `paciente/:receta_id/` | Registro, lista por consulta, detalle y edición A/F asignado; lectura P de receta propia en variante paciente |

`consultas/views.py:22-63,70-90` autoriza A o F asignado; `tratamientos/views.py:16-35` y `recetas/views.py:16-34` reutilizan ese acceso. Las variantes P filtran propiedad en la consulta: `progreso/views.py:192-205`, `recetas/views.py:216-231`.

El inicio exige CONFIRMADA y no adelantarse a la fecha/hora (`consultas/views.py:118-138`); cierre requiere EN_PROCESO, valoración y diagnóstico completos, y formulario de costo final; vuelve a detalle o a valoración según resultado (`consultas/views.py:386-560`). Los formularios de tratamiento/progreso/receta comprueban estado de atención en sus vistas. No presentar edición como libre después de finalizar: preservar condiciones exactas al elaborar contratos, no solo la lista de rutas.

### 3.5 Comunicación, evaluación y reportes

| Prefijo (número) / fuente | Sufijos reales | Pantallas/acciones y permisos |
|---|---|---|
| `/notificaciones/` (4), `notificaciones/urls.py`, `views.py` | raíz; `:notificacion_id/`; `:notificacion_id/leer/`; `leer-todas/` | Bandeja propia, detalle propio, marcar una/todas leídas por POST. Requiere cuenta y perfil activos; incluso superusuario necesita perfil aquí |
| `/calificaciones/` (4), `calificaciones/urls.py`, `views.py` | `cita/:cita_id/calificar/`; `:calificacion_id/`; `mis-calificaciones/`; `administracion/` | P califica cita propia FINALIZADA; contempla calificación previa, no nueva duplicada. Detalle A o P dueño; listado propio P; listado agregado A |
| `/reportes/` (5), `reportes/urls.py`, `views.py` | raíz; `citas/`; `pacientes/`; `fisioterapeutas/`; `ingresos/` | Portada y cuatro informes A, filtros según vista. Importes finales registrados **no equivalen a pagos cobrados**; no inventar módulo de cobros/exportación |

Los HTML de errores `templates/errores/{403,404,500}.html` existen, pero no se observaron `handler403/404/500` enlazándolos en los archivos Python inspeccionados de `config/` y `usuarios/`. Tener plantilla no demuestra manejo efectivo de error.

## 4. Recorridos reales por rol y descubribilidad

| Rol | Entrada real y recorridos enlazados observados | Funciones existentes de acceso menos visible |
|---|---|---|
| A | `dashboard_admin.html`: perfil, usuarios, logout, pacientes, profesionales, agenda, precios, reportes; detalle desde últimas citas | Calificaciones administrativas solo se referencian desde su detalle; no acceso desde dashboard A. Notificaciones tampoco desde ese dashboard |
| R | `dashboard_recepcionista.html`: perfil, logout, agendar, agenda, registrar/listar pacientes y detalles de citas | Puede gestionar profesionales/horarios por URL aunque dashboard no lo destaca; confirmar también existe como pantalla y acción desde detalle |
| F | `dashboard_fisioterapeuta.html`: perfil, notificaciones, logout, agenda, pacientes; «Seguimientos» y «Tratamientos» abren agenda | Agenda → detalle de cita → consulta → valoración, tratamientos, progreso, recetas, cierre; no hay índice global separado de seguimiento/tratamientos |
| P | `dashboard_paciente.html`: perfil, agendar, notificaciones, logout, próximas citas, mis calificaciones; tarjetas «Mi progreso» y «Mis indicaciones» abren `mis-citas` | Vistas de progreso/receta P existen pero no tienen enlace `{% url %}` entrante en los 81 HTML. Historial propio existe por ID, pero no queda enlazado desde dashboard/mis citas |

Evidencias de descubribilidad:

1. `templates/dashboard/dashboard_paciente.html:350-364` **declara** que progreso/indicaciones se integrarán después; no confundir estas tarjetas con seguimiento conectado.
2. No referencias `{% url 'progreso:progreso_paciente' ... %}` ni `{% url 'recetas:receta_paciente' ... %}` en el barrido completo. Acceder manualmente por ID no es un recorrido usable.
3. `calificaciones:registrar_calificacion` solo aparece como acción en `templates/calificaciones/calificar_cita.html`; no se encontró enlace de inicio desde cita finalizada en los templates. `mis_calificaciones` lista lo existente, no sustituye el acceso para evaluar una nueva sesión.
4. `templates/pacientes/historial_paciente.html:68-88` muestra valoración/diagnóstico, pero no enlaza consulta, progreso ni recetas. `templates/citas/detalle_cita.html` solo recibe `consulta_existente` para A/F; P no puede completar el recorrido por esa ruta clínica.
5. `templates/componentes/boton_volver_panel.html` sí centraliza vuelta al selector por rol. Gran parte de las páginas tienen estructura autónoma; pacientes y profesionales usan sus propias bases.
6. `templates/base/navbar.html` y `sidebar.html` contienen enlaces `#`; el sidebar no se incluye en `base/base.html`. No describirlos como menú global funcional de toda la aplicación: la base común tampoco es la herencia general de los dashboards.
7. Hay `href="#"` en `administracion/crear_usuario.html`, `roles.html`, `usuarios.html`; estos y `administracion/permisos.html` no están conectados por los URLconfs a vistas que los rendericen. Los formularios visuales no prueban funciones administrativas operativas.

No se certifica accesibilidad/mobile por las clases responsive. Hay enlaces con `aria-label` y navegación semántica en puntos concretos, pero foco, teclado, lectura de estado activo y equivalencia de menú móvil necesitan QA.

## 5. Permisos: diferencias entre menú, servidor y brief

### Comportamiento observado

- `usuarios/decorators.py:13-98` redirige al login si anónimo; rechaza cuenta/perfil inactivo; superusuario activo pasa; perfil ausente normal vuelve al login; rol no permitido vuelve al selector con mensaje. No todo rechazo es un HTTP 403.
- Helpers de citas, pacientes, profesionales y precios lanzan `PermissionDenied` en varias situaciones; recursos fuera del queryset autorizado pueden producir 404. No homogeneizar estos resultados sin contrato.
- `consultas/views.py:33-34` contiene excepción de superusuario antes del chequeo de perfil dentro del helper; las vistas clínicas conectadas también usan el decorador exterior que comprueba perfil activo. Esta inspección no es certificación global de seguridad.
- P tiene propiedad real en citas, progreso, recetas, historial y calificaciones; F tiene asignación real en citas, pacientes e historia limitada a sus citas. Una futura guarda solo por rol sería insuficiente.

### Contraste con `docs/brief.md`

| Necesidad del brief | Realidad estática / decisión pendiente |
|---|---|
| Cuatro roles, acceso y dashboard propio | Presentes; no reducir a ADMIN/USER |
| A: alta de cuentas, roles/permisos y gestión de recepcionistas | Edición de rol/cuenta y estado presentes; no alta A/R independiente ni pantalla operativa de permisos granulares. Alta de P/F existe por módulos/autorregistro. Django Admin es otro acceso, no prueba cumplimiento de la UI de negocio |
| R limitado a recepción | No edita antecedentes ni consulta historial clínico; **también registra/edita profesionales y gestiona horarios** por `GESTION=(A,R)`. Esto excede la enumeración mínima de R y necesita ratificación, no eliminación silenciosa |
| Administración clínica requiere autorización/política expresa | Código permite A en consultas, valoración, tratamiento, progreso, receta e historia. No afirmar que el brief autoriza acceso clínico irrestricto. Mantener trazabilidad y pedir decisión |
| P consulta progreso/indicaciones y evalúa después de finalizar | Existen vistas y filtros, pero recorrido incompleto como documentado en §4. Falta conectar de forma aprobada y obtener IDs autorizados |
| Profesionales y disponibilidad | Pantallas y JSON auxiliares presentes; F no edita horarios propios por estas vistas. No añadir permiso de autoedición por intuición |
| Confirmar, reprogramar, cancelar, conservar cancelaciones | Presentes con estados y filtros; confirmar solo A/R; no inventar plazo de cancelación no aprobado |
| Duración y solapamiento | Disponibilidad activa considera duración; no reinterpretar todos los turnos como una hora. `fisioterapeutas/horarios_views.py:21-54` todavía comprueba cobertura de cita con bloques de una hora: discrepancia estática a revisar con propietario de reglas, no corregida aquí |
| Contacto prioritario y notificaciones | Contacto renderiza contexto vacío; envío/canales/recordatorios automáticos no certificados. Bandeja y marcado sí inventariados |
| Reportes de ingresos | Son importes finales de citas; no pagos acreditados |
| Errores y navegación coherente | Plantillas de error presentes sin conexión demostrada; layouts fragmentados y enlaces visuales sin destino en bases/plantillas no conectadas |
| React/API | Hoy son vistas HTML/formularios Django con dos auxiliares JSON de citas, no frontend React ni API REST completa |

## 6. Propuesta de navegación de negocio React — NO APROBADA / NO IMPLEMENTADA

Objetivo de planificación: preservar **cada capacidad inventariada**, incluyendo acciones sin página propia, sin perpetuar accesos clínicos discutidos ni inventar pantallas operativas. Las rutas siguientes son **rutas de UI candidatas**, no endpoints API, contratos publicados ni autorización para desarrollar navegación de negocio. La aprobación posterior «Mocks primero» sí autoriza la base técnica independiente en `frontend/`, estructura y componentes compartidos; no aprueba este mapa, formularios de negocio ni integración.

### 6.1 Layout y menú candidato

- Público: acceso, registro P, recuperación/restablecimiento y sus confirmaciones.
- Autenticado: cabecera con rol, perfil, notificaciones propias y cierre; menú accesible equivalente móvil/escritorio; vuelta al panel y breadcrumbs con padres concretos.
- A: panel, usuarios, pacientes, profesionales/horarios, agenda/confirmaciones, servicios/precios, reportes y calificaciones.
- R: panel, pacientes, agenda/confirmaciones y consulta de servicios. Profesionales/horarios conservados como capacidad existente **pendiente de ratificar**.
- F: panel, agenda propia, pacientes asignados, acceso contextual a consulta/seguimiento/tratamientos/recetas. Consulta de profesionales/horarios y servicios activos debe seguir disponible aunque no sea menú primario.
- P: panel, reservar/disponibilidad, mis citas, expediente/historial propio, progreso e indicaciones por consulta, calificaciones, contacto prioritario; catálogo profesional/servicios activos.

No crear cuatro implementaciones del mismo detalle. Páginas compartidas con capacidades y recursos autorizados; variantes clínicas/paciente explícitas donde la exposición de información cambia.

### 6.2 Mapa candidato con cobertura de funciones existentes

| Familia de rutas UI candidatas | Cobertura que debe conservar del inventario |
|---|---|
| `/acceso`, `/registro`, `/recuperar`, `/recuperar/enviado`, `/restablecer/:uid/:token`, `/restablecer/completo` | Las seis pantallas públicas auth; token inválido y finalización sin revelar cuenta |
| `/` → `/panel/:rol` | Selector, cuatro dashboards y manejo de sesión/perfil/rol inválido |
| `/perfil`, `/perfil/editar`, `/perfil/contrasena` | Perfil propio, edición y cambio de contraseña; cierre como acción de sesión, no página GET destructiva |
| `/gestion/usuarios`, `/gestion/usuarios/:id`, `/gestion/usuarios/:id/editar` | Lista/búsqueda, detalle, edición de datos/rol; acción POST de actividad contextual, con restricciones del servidor |
| `/pacientes`, `/pacientes/nuevo`, `/pacientes/:id`, `/pacientes/:id/editar`, `/pacientes/:id/historial`, `/pacientes/:id/desactivar` | Seis rutas actuales y desactivación no destructiva. Entrada P «Mi expediente» resuelve identidad propia sin pedir ID manual |
| `/profesionales`, `/profesionales/nuevo`, `/profesionales/:id`, `/profesionales/:id/editar` | Directorio/búsqueda, alta, detalle, edición; acción contextual activar/desactivar |
| `/profesionales/:id/horarios`, `/profesionales/:id/horarios/nuevo`, `/horarios/:id/editar` | Consulta, registro y edición de jornadas; activar/desactivar como acción; validar efecto en citas existentes |
| `/servicios`, `/servicios/nuevo`, `/servicios/:id/editar` | Catálogo/búsqueda, precio, duración y actividad; conservar lectura de activos según rol |
| `/agenda`, `/citas/nueva`, `/mis-citas`, `/disponibilidad`, `/citas/confirmaciones`, `/contacto-prioritario` | Agenda/calendario, reserva, histórico, disponibilidad independiente y confirmaciones. Calendario y slots siguen siendo datos, no páginas JSON |
| `/citas/:id`, `/citas/:id/editar`, `/citas/:id/cancelar` | Detalle, edición/reprogramación y motivo de cancelación; acciones condicionadas por estado/propiedad; reconfirmación cuando corresponda |
| `/citas/:id/iniciar`, `/consultas/:id`, `/consultas/:id/valoracion`, `/consultas/:id/finalizar` | Inicio, detalle, valoración/diagnóstico y cierre con costo final |
| `/consultas/:id/tratamientos`, `/consultas/:id/tratamientos/nuevo`, `/tratamientos/:id`, `/tratamientos/:id/editar` | Historial por consulta, registro, detalle y edición |
| `/consultas/:id/progreso`, `/consultas/:id/progreso/nuevo`, `/consultas/:id/progreso/editar`, `/mi-progreso/:consultaId` | Detalle clínico, registro/edición y variante propia P; índice/entrada P pendiente de contrato que devuelva consultas autorizadas |
| `/consultas/:id/recetas`, `/consultas/:id/recetas/nueva`, `/recetas/:id`, `/recetas/:id/editar`, `/mis-indicaciones/:recetaId` | Lista, registro, detalle, edición y lectura propia P; entrada P no debe abrir la consulta clínica reservada |
| `/notificaciones`, `/notificaciones/:id` | Bandeja/detalle propios; acciones marcar una/todas leídas, no enlaces GET de mutación |
| `/citas/:id/calificar`, `/mis-calificaciones`, `/calificaciones/:id`, `/gestion/calificaciones` | Evaluación de cita propia finalizada, detalle autorizado y dos listados; incorporar entrada desde cita finalizada si se aprueba |
| `/reportes`, `/reportes/citas`, `/reportes/pacientes`, `/reportes/profesionales`, `/reportes/importes-finales` | Portada, cuatro reportes y filtros. Alias «ingresos» podría conservarse sin llamar pagos al importe |
| `/acceso-denegado`, ruta desconocida y error recuperable | Estados de interfaz propuestos; no afirmar integración actual de los tres HTML de errores |

**Fuera de equivalencia operativa:** alta administrativa general, permisos granulares y gestión específica de recepcionistas carecen de rutas de negocio conectadas en este inventario. Reservarlas como brechas del brief, no como funcionalidades implementadas ni eliminar sus referencias visuales. Su diseño/ruta exige requisitos y formularios aprobados. `/admin/` Django permanece separado; migrarlo íntegro no está autorizado ni cubierto por los nueve agentes frontend.

### 6.3 Contratos necesarios antes de fijar router

1. Sesión: identidad, cuatro roles, actividad, perfil ausente, expiración, redirección y política de retorno seguro; Autenticación debe publicar contrato.
2. Capacidades de página/acción y propiedad: acceso clínico A, gestión R de profesionales/horarios, F asignado y P propio; validación definitiva del servidor. No codificar una matriz inferida como política nueva.
3. Interfaces de páginas Dashboard/CRUD y diseño UI: parámetros, carga/vacío/error, mensajes y retorno después de guardar/cancelar; sin modificar su lógica desde Navegación.
4. Acceso a seguimiento P: relación autorizada cita → consulta → progreso/recetas/calificación; hoy existen IDs de ruta pero no recorrido completo.
5. Datos de calendario/disponibilidad y errores de negocio: no inventar URLs de API nuevas a partir de las rutas de UI propuestas.
6. Estrategia de transición Django/React, historial directo y recarga, base path, compatibilidad/redirects de enlaces antiguos, soporte a token de correo y separación de `/admin/`.

## 7. Verificaciones reproducibles, pendientes y entrega

### Ejecutado (solo lectura estática)

- Lectura completa de instrucciones, brief, inventario y pendientes de formularios.
- Lectura de los URLconfs: 15+4+6+9+3+11+4+4+4+5+4+4+5 = **78** rutas nombradas de módulos.
- Script local Python de biblioteca estándar (`ast`, `re`, `pathlib`), sin importar Django: extraer nombres de `path(..., name=...)` de los 13 archivos; contrastarlos con etiquetas `{% url %}` literales de `templates/**/*.html`.
- Recuento `templates/**/*.html` y `docs/referencias/templates_originales/**/*.html`: 81/81; comparación `read_bytes()` de homólogos: 0 diferencias.
- Barrido de `href="#"`, referencias de bases/herencias y ausencia de enlaces a las variantes P de progreso/recetas; lectura contextual de los recorridos descritos.
- Búsqueda de `handler403/404/500` en Python de `config/` y `usuarios/`: sin coincidencias.

Para repetir, limitar búsquedas a esos directorios/archivos, excluyendo `.env`, BD, fixtures privados, `.venv` y `.git`. Los resultados son evidencia de código, no tests aprobados.

### Pendientes a coordinar

| Prioridad | Pendiente | Responsable a asignar/consultar |
|---|---|---|
| Autorizado, fuera de esta entrega documental | «Mocks primero»: base técnica independiente en `frontend/`, estructura y componentes compartidos, sin formularios de negocio ni integración | Orquestador y propietarios técnicos asignados |
| Bloqueo de integración real y negocio, no de la base técnica | Tecnología/responsable/contratos de API real; aprobación de rutas de negocio y tablas completas de formularios; detalles de transición pendientes | Usuario + Orquestador; Arquitecto e Integrador para contratos |
| Alta | Ratificar A sobre datos clínicos y R sobre profesionales/horarios; mantener diferencia con brief explícita | Usuario/negocio + responsable backend + Autenticación |
| Alta | Completar descubribilidad de progreso/indicaciones P y nueva calificación sin abrir rutas clínicas ajenas | Navegación con CRUD/Autenticación, después de contratos |
| Alta | Resolver cobertura de jornadas con duración variable antes de trasladar reglas | Propietario de reglas/backend; Arquitecto registra discrepancia |
| Media | Alta A/R y permisos: decidir alcance real frente a plantillas no conectadas | Orquestador/negocio |
| Media | Contacto clínico real, canales y comportamiento de notificaciones | Negocio/backend; no prometer atención de emergencia |
| Media | Unificar menú/retornos y errores; revisar cierre por método y CSRF con propietario auth | UI/Navegación/Autenticación/backend |
| QA posterior | Navegación directa, back/forward, recarga, IDs ajenos, sesión inactiva/expirada, estados de cita, teclado, móvil y errores | QA con datos ficticios y autorización para ejecutar |

**Cambio entregado:** solo este informe, actualizado con la aprobación posterior «Mocks primero» para la base técnica en `frontend/`, estructura y componentes compartidos. **Contratos consumidos:** instrucciones y requisitos/documentación existentes; no hay contrato frontend de sesión/páginas aprobado consumido. **Contratos publicados:** ninguno; mapa de negocio candidato informativo, no aprobado. **Resultado:** hallazgos estáticos sin cambios; esta entrega no implementa ni verifica la base autorizada. Implementación, compilación y aceptación de navegación **no ejecutadas ni declaradas aprobadas**.
