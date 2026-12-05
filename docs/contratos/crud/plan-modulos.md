# Plan de módulos posteriores — inventario CRUD, no implementación

Fecha: 2026-12-04. Propietario: **06-crud**. Estado: **propuesta para aprobación**.

## 1. Límite de esta entrega

El encargo actual es login **mock** de cuatro roles, dashboards, sidebar y guards, a cargo de sus propietarios. CRUD entrega únicamente este documento y `docs/reportes/06-fase-funcional.md`. **No se implementa ningún listado, formulario ni operación de negocio.** La autorización de sesión simulada no autoriza pacientes, servicios ni atención clínica.

Este inventario no es un contrato ejecutable, esquema de dominio, mapa de rutas aprobado ni API publicada. No modifica `docs/formularios-por-definir.md`, los contratos del Arquitecto, Django, templates, BD ni migraciones. Mantener el sistema visual teal/stone aprobado; los colores históricos de los HTML no son una solicitud de cambio.

## 2. Fuentes y cómo interpretar la evidencia

- `AGENTS.md`, `agents/frontend/06-crud.md` y `docs/brief.md`, leídos completos.
- PDF presente: **`docs/referencias/Actividad_03_Presentada.pdf`**, 23 páginas. Lectura del contenido extraído completo: pacientes/citas/motivos en pp. 4–6; roles y privacidad en pp. 7–12; seguimiento, indicaciones, evaluación y estados en pp. 12–16; tecnologías y responsabilidades en pp. 16–20. El nombre largo del PDF citado en el brief no corresponde al archivo presente.
- Las **81** referencias de `docs/referencias/templates_originales/**/*.html`, recorridas leyendo su contenido completo para inspección estática de campos, enlaces y flujos; lectura contextual de registro de paciente y registro de servicio. No se renderizaron en navegador. Inventario nominal contrastable con `docs/inventario-templates.md`.
- Formularios y vistas Django, inspección de código **sin importar Django ni consultar BD**. Fuentes específicas indicadas en la matriz; `pacientes/forms.py`, `pacientes/models.py`, `pacientes/views.py`, `precios/forms.py`, `precios/models.py`, `precios/views.py` leídos completos para las tablas detalladas.
- Auditorías **existentes** leídas completas: `docs/reportes/auditoria-arquitectura.md`, `auditoria-navegacion.md`, `auditoria-integracion-api.md`. Son informes nuevos de inspección y sus actualizaciones, no recuperación de auditorías antiguas ausentes. Sus pruebas históricas no se reejecutaron aquí.
- Documentación auxiliar: `docs/formularios-por-definir.md`, `docs/inventario-templates.md`, `docs/coordinacion/contrato-frontend.md`. Este último describe la etapa técnica anterior; la ampliación funcional actual procede del encargo del Orquestador, no se reescribe aquí.

Convenciones:

- **H:** hecho observado en código/template; **B:** objetivo de brief/PDF; **UX:** propuesta de experiencia pendiente de aprobación; **PEND:** vacío o decisión pendiente, nunca validación inventada.
- A = `ADMINISTRADOR`; R = `RECEPCIONISTA`; F = `FISIOTERAPEUTA`; P = `PACIENTE`. Superusuario no es un quinto rol.
- Los templates de las tablas son relativos a `docs/referencias/templates_originales/`. Los nombres separados por comas mantienen el prefijo de la fila; todos terminan en `.html`.
- «Rol/propiedad» describe comportamiento anterior, **no aprueba automáticamente la política futura**. Los guards de interfaz no sustituyen autorización servidor por rol y recurso.
- Todos los criterios de prueba siguientes son **propuestos y NO ejecutados**.

## 3. Matriz módulo → template → rol/propiedad → campos → dependencias → prueba

Propietario de futuras pantallas de gestión: 06-crud, solo después de asignación y aprobación. Arquitectura publica esquemas/casos de uso; UI aporta componentes; Autenticación publica sesión; Navegación integra sin cambiar reglas; QA ejecuta pruebas; Integrador consume API confirmada. No se asigna implementación backend al equipo frontend.

| Módulo / cobertura | Template(s) exactos bajo el prefijo | Rol / propiedad observados | Campos o acciones observados | Dependencias / fuente Django | Criterio futuro de prueba |
|---|---|---|---|---|---|
| Pacientes: alta/edición (2) | `pacientes/registrar_paciente`, `editar_paciente` | A/R; antecedentes solo A en código, acceso clínico A pendiente de política | nombre, apellidos, email, telefono, fecha_nacimiento, direccion, contacto_emergencia, telefono_emergencia, antecedentes_medicos; alta añade username/password1/password2 | `pacientes/forms.py:16–189`, `views.py:133–208,261–367`; cuenta + perfil PACIENTE + paciente | Alta coherente de las tres entidades; duplicados rechazados; R no envía ni altera antecedentes; edición no modifica credenciales |
| Pacientes: consulta/estado (4) | `pacientes/lista_pacientes`, `detalle_paciente`, `historial_paciente`, `eliminar_paciente` | Lista A/R/F relacionado; detalle también P propio; historial no R y F limitado a sus citas; desactivar A | buscar; datos generales; historial; confirmación de desactivación, **no borrado** | `pacientes/views.py:65–126,215–253,374–509`; citas y estado de cuenta | P no lista terceros; F no ve historia de otro profesional; bloquear desactivación con citas EN_PROCESO o PROGRAMADA/CONFIRMADA desde hoy; conservar historial |
| Servicios/precios (3) | `precios/lista_precios`, `registrar_precio`, `editar_precio` | Lectura con sesión: A todos, restantes activos; escritura A | buscar; nombre, descripcion, precio_base, duracion_minutos, activo | `precios/forms.py`, `models.py`, `views.py`; catálogo requerido por reserva | Duplicado insensible a mayúsculas rechazado; límites de precio/duración; duración omitida en alta=60 y en edición conserva; no borrar ni alterar duración de citas antiguas |
| Profesionales (4) | `fisioterapeutas/lista_fisioterapeutas`, `detalle_fisioterapeuta`, `registrar_fisioterapeuta`, `editar_fisioterapeuta` | A/R gestionan en código (ratificar R); estado solo A; otros consultan activos | buscar; nombre, apellidos, email, telefono, especialidad, cedula_profesional, descripcion; alta username/password1/password2; cambio de actividad | `fisioterapeutas/forms.py`, `views.py:72–335,382–472`; cuenta/perfil y citas pendientes | Denegar modificación ajena a gestión; duplicados; no desactivar con atención/citas pendientes; no convertir baja en borrado |
| Horarios profesionales (2) | `fisioterapeutas/horario_fisioterapeuta`, `form_horario` | Consulta según profesional visible; A/R crean/editan/activan en código; no autoedición F inferida | dia_semana, hora_inicio, hora_fin, activo | `fisioterapeutas/horarios_forms.py:10–123`, `horarios_views.py`, `urls.py`; profesional activo, jornadas y reservas existentes | Fin posterior a inicio, jornada mínima 60 y múltiplo de 60 según formulario actual; no jornadas activas solapadas; probar citas de duración variable antes de migrar |
| Agenda, reserva, disponibilidad (3) | `citas/agenda`, `agendar_cita`, `horarios_disponibles` | Agenda A/R global, F/P propias; reservar/consultar disponibilidad A/R/P | paciente (servidor fija P propio), fisioterapeuta, servicio, motivo, fecha, hora, observaciones; filtros de disponibilidad | `citas/forms.py`, `views.py`, `urls.py`, **`disponibilidad_views.py` conectado**, `calendario_views.py`; pacientes/profesionales/servicios activos, jornadas | Inicio futuro; sesión completa en jornada; solapamiento real y extremos contiguos; dos consultas obsoletas no pisan selección; disponibilidad no garantiza reserva concurrente |
| Citas: seguimiento/acciones (5) | `citas/mis_citas`, `detalle_cita`, `editar_cita`, `cancelar_cita`, `confirmar_cita` | Mis citas P; detalle A/R o F/P propio; editar/cancelar A/R/P propio; confirmar A/R | Edición: fisioterapeuta, servicio, fecha, hora, motivo, observaciones (**no paciente**); cancelar motivo_cancelacion/observaciones; confirmar cita_id | `citas/forms.py:273–317`, `views.py:389–827`; cinco estados y duración reservada | Solo PROGRAMADA/CONFIRMADA editables/cancelables; cambios relevantes vuelven a PROGRAMADA; confirmar solo PROGRAMADA futura; cancelación conserva registro y motivo |
| Contacto prioritario (1) | `citas/cita_emergencia` | A/R/P | Lectura de contacto; sin formulario de reserva de emergencia | `citas/views.py:835–850`; contexto de clínica vacío según auditoría | No mostrar número inventado ni prometer atención de emergencia; contenido real requiere aprobación |
| Consulta/valoración/cierre (4) | `consultas/iniciar_consulta`, `motivo_consulta`, `detalle_consulta`, `finalizar_consulta` | F asignado y A en código; autorización clínica A pendiente; no R/P | valoracion_inicial, diagnostico, informacion_atencion, observaciones; costo_final al cierre | `consultas/forms.py`, `views.py:22–63,118–567`; cita CONFIRMADA/EN_PROCESO | No iniciar antes de hora; cierre requiere EN_PROCESO + valoración/diagnóstico; costo no negativo, cero permitido; no exponer clínica a R |
| Tratamientos (4) | `tratamientos/registrar_tratamiento`, `editar_tratamiento`, `detalle_tratamiento`, `historial_tratamientos` | F asignado/A observado, sujeto a política clínica | nombre, descripcion, objetivo, fecha_inicio, fecha_fin, activo | `tratamientos/forms.py`, `views.py`; consulta autorizada y condiciones de estado | Validar fechas y acceso por consulta; respetar bloqueo de edición según estado antes de ofrecer acciones |
| Progreso (3) | `progreso/registrar_progreso`, `detalle_progreso`, `progreso_paciente` | Registro/edición/detalle F asignado/A observado; variante P solo propia | movilidad, nivel_dolor, ejercicios_realizados, avances, observaciones, recomendaciones; edición reutiliza registrar_progreso | `progreso/forms.py`, `views.py`; consulta, progreso y propiedad P | ID de otra consulta denegado; separar variante de lectura P; no dar permiso de editar a P; contrato de rango de dolor pendiente de trasladar |
| Recetas/indicaciones (5) | `recetas/registrar_receta`, `editar_receta`, `detalle_receta`, `lista_recetas`, `receta_paciente` | Escritura F asignado/A observado; variante P propia | indicaciones, ejercicios, repeticiones, frecuencia, duracion, recomendaciones, restricciones | `recetas/forms.py`, `views.py`; consulta autorizada | Paciente lee solo indicaciones propias; no abre ruta clínica reservada; respetar condiciones de edición y tratamiento de texto seguro |
| Calificaciones (4) | `calificaciones/calificar_cita`, `detalle_calificacion`, `mis_calificaciones`, `lista_calificaciones` | P califica cita propia FINALIZADA una vez; detalle P dueño/A; agregado A | puntuacion (1–5), comentario opcional | `calificaciones/forms.py:8–66`, `views.py`; cita finalizada y unicidad | Rechazar cita no finalizada, ajena, duplicada o puntuación fuera de 1–5; comentario no obligatorio |
| Notificaciones (2) | `notificaciones/notificaciones`, `detalle_notificacion` | Cada perfil activo ve solo propias | Bandeja/detalle; marcar una/todas leídas; no alta libre | `notificaciones/views.py`; POST para marcado, perfil/propiedad | No marcar ID ajeno; lectura y marcado distinguidos; no inventar envío automático, correo o SMS |
| Reportes (5) | `reportes/reportes`, `reporte_citas`, `reporte_pacientes`, `reporte_fisioterapeutas`, `reporte_ingresos` | A | buscar; citas: estado/fecha_inicio/fecha_fin; ingresos: fechas/tipo_servicio | `reportes/views.py`; citas, pacientes, profesionales e importes finales | Filtros coherentes y fechas inválidas; rotular importes finales sin confundirlos con pagos cobrados; sin exportación/cobros inventados |
| Administración operativa (3) | `administracion/lista_usuarios`, `detalle_usuario`, `editar_usuario` | A | nombre, apellidos, email, rol; cambio de estado | `administracion/views.py`, `urls.py`; sincronización cuenta/perfil/registros por rol, restricciones de citas | Denegar a otros roles; conservar restricciones al cambio de rol/estado; no inferir permiso clínico desde rol A |
| Administración solo referencia visual (4) | `administracion/crear_usuario`, `usuarios`, `roles`, `permisos` | Política futura PEND; no rutas de negocio conectadas en inventario auditado | Alta visual nombre/apellidos/email/username/password/rol; búsqueda buscar; switches visuales de permisos | Brecha B: gestión de cuentas/permisos; `administracion/urls.py` no demuestra estas operaciones | No presentar estas cuatro plantillas como CRUD operativo; aprobar campos/política/contratos antes de habilitar |
| Acceso y perfil (9), **propietario 04**, no CRUD actual | `usuarios/login`, `registro`, `perfil`, `editar_perfil`, `cambiar_contrasena`, `recuperar_contrasena`, `recuperar_contrasena_enviado`, `restablecer_contrasena`, `restablecer_contrasena_completo` | Login/registro/recuperación públicos; perfil propio; autorregistro asigna P | Login username/password; registro usuario/nombre/apellidos/correo/telefono/fecha_nacimiento/password/password2; perfil nombre/apellidos/email/telefono; old_password/new_password1/new_password2; recuperación email; token de restablecimiento | `usuarios/views.py`, `urls.py`, auth Django; no unificar nombres del autorregistro con formulario administrativo sin adaptador | Mock actual inequívoco; recuperación real no simulada como correo enviado; perfil y credenciales futuros requieren tablas/contrato propios |
| Dashboards (4), **propietario 05**, no CRUD | `dashboard/dashboard_admin`, `dashboard_recepcionista`, `dashboard_fisioterapeuta`, `dashboard_paciente` | Uno por cada rol; F/P con recursos propios | Contextos/resúmenes de tareas; sin formulario CRUD | `usuarios/views.py:722–931`; contrato dashboard del propietario | Rol no abre panel ajeno; no transformar enlaces de módulos pendientes en acciones de escritura |
| Infraestructura de presentación (10), **UI/Navegación**, no módulos CRUD | `base/base`, `navbar`, `sidebar`, `footer`; `componentes/boton_volver_panel`; `errores/403`, `404`, `500`; `pacientes/base_pacientes`; `fisioterapeutas/base_fisioterapeutas` | Según sesión/página; errores no constituyen permisos | Herencia/includes, retorno al panel y estados de error | Templates y router/layout futuro de Navegación; bases históricas con enlaces sin destino | No contar bases como entidades; navegación accesible; existencia de HTML de error no prueba handler activo |

**Control de cobertura:** 2+4+3+4+2+3+5+1+4+4+3+5+4+2+5+3+4+9+4+10 = **81**. La última fila contiene **10** archivos (4 base + 1 componente + 3 errores + 2 bases de módulo); se conserva ese desglose para evitar duplicar pacientes/profesionales como pantallas de negocio.

No hay formulario independiente de «motivo de consulta» como catálogo administrativo en estas 81 referencias: `consultas/motivo_consulta.html` corresponde a **valoración clínica**, mientras reserva elige `motivo`. No inventar CRUD de motivos por semejanza del nombre.

## 4. Próximo alcance candidato: pacientes y servicios

**No solicitado para implementación aún.** Propuesta de orden: servicios (menor exposición clínica), después datos generales de pacientes. La aprobación debe enumerar operaciones; «módulo» no autoriza borrar, exportar, paginar ni añadir filtros arbitrarios.

Las tablas siguientes son una **transcripción de referencia**, no una nueva fuente única aprobada. Arquitectura deberá validar y publicar esquemas/normalización/mensajes. `—` = no aplica; `PEND` = sin límite explícito o sin política aprobada. No traducir PEND a un número arbitrario.

### 4.1 Paciente: datos compartidos por alta/edición

Fuente H: `pacientes/forms.py:16–120`; persistencia en `pacientes/models.py` y `usuarios.PerfilUsuario`. Etiquetas sin `label` explícito se humanizan en Django; la capitalización futura es UX. No hay placeholders ni ayudas de campo declarados en este formulario: «sin definir H» no significa que se prohíba añadirlos después de aprobación.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| nombre | Nombre | text | Sí H | No vacío tras limpieza de CharField H; sin mínimo adicional | 150 caracteres H | Texto; no hay regla de «solo letras» declarada | Sin definir H | Sin definir H |
| apellidos | Apellidos | text | Sí H | No vacío tras limpieza H | 150 caracteres H | Texto; no imponer número de apellidos | Sin definir H | Sin definir H |
| email | Correo electrónico | email | Sí H | No vacío H | 254 caracteres H | EmailField; strip + minúsculas; único sin distinguir mayúsculas, excluye usuario actual al editar | Sin definir H | Sin definir H |
| telefono | Telefono (UX: Teléfono) | text H; inputmode tel propuesto UX | No H | PEND | 20 caracteres H | Sin patrón telefónico explícito; no imponer diez dígitos | Sin definir H | Sin definir H |
| fecha_nacimiento | Fecha nacimiento (UX: Fecha de nacimiento) | date | No H | PEND, no edad mínima aprobada | Hoy, fecha local H | `YYYY-MM-DD`; rechazar fecha futura; fecha válida | Sin definir H; date nativo no depende de placeholder | Sin definir H |
| direccion | Direccion (UX: Dirección) | text | No H | PEND | 255 caracteres H | Texto; no catálogo postal ni geolocalización exigidos | Sin definir H | Sin definir H |
| contacto_emergencia | Contacto emergencia (UX: Contacto de emergencia) | text | No H | PEND | 150 caracteres H | No parentesco/obligatoriedad condicional definidos | Sin definir H | Sin definir H |
| telefono_emergencia | Telefono emergencia (UX: Teléfono de emergencia) | text H; inputmode tel propuesto UX | No H | PEND | 20 caracteres H | No patrón ni dependencia obligatoria de contacto_emergencia en formulario | Sin definir H | Sin definir H |
| antecedentes_medicos | Antecedentes medicos (UX: Antecedentes médicos) | textarea, 4 filas H | No H; campo excluido para R | PEND | PEND: TextField sin máximo explícito | Clínico sensible; código incluye solo A al gestionar; política clínica A sin ratificar | Sin definir H | Sin definir H |

La edición no permite cambiar username/contraseña/rol/activo en este formulario. F consulta pacientes relacionados pero **no** recibe automáticamente permiso de editar este formulario. P actualiza contacto por `usuarios/editar_perfil`, no por concederle acceso al formulario administrativo de pacientes.

### 4.2 Paciente: campos exclusivos del alta administrativa

Fuente H: `pacientes/forms.py:123–185`, `views.py:143–180`, `config/settings.py:AUTH_PASSWORD_VALIDATORS`. Estos campos se añaden a 4.1; no constituyen autorregistro público. El servidor fija rol PACIENTE y crea cuenta/perfil/paciente en transacción.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| username | Nombre de usuario | text | Sí H | No vacío H; mínimo adicional PEND | 150 caracteres H | UnicodeUsernameValidator; recorte; único `iexact`; no sustituir por regex ASCII | Sin definir H | Sin definir H |
| password1 | Contraseña | password | Sí H | `validate_password` de Django; longitud efectiva/configuración futura a confirmar con Arquitectura/Autenticación | PEND; formulario no declara máximo | Validadores configurados: similitud con datos, longitud mínima, contraseña común y solo numérica; no inventar complejidad mayúscula/símbolo | Sin definir H | No ayuda de campo H; plantilla indica entrega inicial privada |
| password2 | Confirmar contraseña | password | Sí H | No vacío H | PEND | Debe coincidir con password1 | Sin definir H | No ayuda de campo H |

La frase histórica «Entrega la contraseña inicial de forma privada al paciente» aparece en `pacientes/registrar_paciente.html:68–70`. **No aprueba** correo, mensajería, exposición en lista ni registro de la clave; mecanismo de activación/entrega y conservación de credenciales pendiente de decisión con backend/Autenticación.

### 4.3 Servicios: alta/edición

Fuentes H: `precios/forms.py:10–146`, `precios/models.py:9–50`; etiquetas y ayuda visible en `precios/registrar_precio.html` y `editar_precio.html`.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| nombre | Nombre del servicio | text | Sí H | No vacío tras strip H | 100 caracteres H | Único sin distinguir mayúsculas en formulario; excluir instancia actual | Nombre del servicio H | Sin ayuda de campo explícita H |
| descripcion | Descripción | textarea, 4 filas H | No H | PEND | PEND, TextField sin máximo explícito | Texto opcional | Describe el servicio H | Sin ayuda de campo explícita H |
| precio_base | Precio base (MXN) | number H | Sí H | 0.01 H | 999999.99 H, derivado decimal(8,2) | Decimal exacto, hasta dos decimales; step 0.01; no usar float para dinero | 0.00 H (ejemplo no es valor válido mínimo) | Contexto de precio en MXN H; UX propone «Importe estimado antes de valoración» |
| duracion_minutos | Duración de la sesión (minutos) | number, step 1 H | **No en ServicioForm H**, aunque modelo requiere valor persistido | 15 si se informa H | 480 H | Entero; vacío en alta usa 60; vacío en edición conserva duración existente | Ej. 45, 60, 90 H | «Entre 15 y 480 minutos. Si queda vacío, se usan 60 minutos para servicios nuevos.» H |
| activo | Servicio disponible para agendar citas | checkbox | No exige marcarse H; false permitido | — | — | Booleano; modelo default true y alta inicial true; no equivale a eliminar | — | Etiqueta explica disponibilidad H |

**Diferencia documental explícita:** `docs/formularios-por-definir.md:26` marca duración obligatoria. El formulario actual (`precios/forms.py:81–110`) la hace opcional por compatibilidad. Se registra aquí sin editar el archivo ajeno: **aprobar si la nueva UI conserva omisión/default o exige entrada**. No imponer obligatoriedad nueva ni perder duración de edición por convertir vacío en 60.

Los $400/$350/$500 del PDF p. 6 son referencias del caso, no valores por defecto de todo servicio. El cambio de duración del catálogo no debe reescribir citas antiguas; el costo final de consulta admite cero en su propio formulario, a diferencia del precio base mínimo 0.01. No unificar esas reglas.

### 4.4 Propuestas UX separadas, aún no aprobadas

1. Mantener etiquetas visibles, errores por campo asociados con `aria-describedby`, resumen de error enfocable y estados cargando/vacío/error/guardando/éxito; evitar doble envío. Conservar teal/stone y catálogo UI existente.
2. Paciente: separar «Datos generales» de «Cuenta inicial»; no mostrar antecedentes en variante R, ni descargarlos ocultos en un DTO general. Proponer placeholder de nombre «Nombre del paciente», teléfono «Teléfono de contacto», ayuda «Dato opcional» en campos opcionales. Son textos UX nuevos, **no reglas** ni datos reales.
3. Servicio: mostrar minutos junto al control e información de que cambios del catálogo no alteran duración reservada. Ayuda específica de edición «Si se deja vacío, se conserva la duración actual» propuesta para evitar ambigüedad.
4. Desactivación de paciente: usar «Desactivar», no «Eliminar»; confirmar con el nombre ficticio autorizado y explicar bloqueo de citas/historial conservado. No inventar reactivación como operación ya disponible.
5. Búsqueda futura solo por capacidades existentes documentadas (paciente: nombre/apellidos/usuario/email/teléfono; servicio: nombre/descripción); paginación, debounce, orden seleccionable y filtros extra requieren contrato, no se prometen aquí.

## 5. Vacíos y decisiones que bloquean formularios futuros

| Decisión | Hecho / vacío | Responsable de aprobar |
|---|---|---|
| Alcance siguiente | Pacientes/servicios son propuesta; no CRUD autorizado ahora | Usuario + Orquestador |
| Clínica administrativa | Código admite A en antecedentes y módulos clínicos; brief pide política expresa. No ratificar por accidente | Negocio + backend + Autenticación |
| Gestión R de profesionales/horarios | Existe en Django, enumeración del brief más limitada | Usuario/negocio |
| Límites de textos y teléfono | Sin máximos de antecedentes/descripción ni patrón telefónico explícito; no inventar edad mínima | Negocio + Arquitectura |
| Credenciales iniciales | Validadores y entrega requieren contrato actualizado; no persistir ni registrar contraseñas | Autenticación + backend |
| Duración opcional | Contradicción del inventario preliminar frente a ServicioForm; default 60/conservación al editar | Usuario + Arquitectura |
| Horarios | Formulario exige jornadas por horas; auditoría señala cobertura de citas todavía calculada en una hora en helper. Resolver antes de trasladar duración variable | Propietario backend/reglas + Arquitectura |
| Contratos de datos | IDs, DTO minimizado por rol, nulabilidad, fechas locales, decimales exactos, duplicados, conflictos y normalización/mensajes pendientes para CRUD | Arquitectura y backend |
| API real | Dos lecturas JSON de citas no proveen CRUD/sesión REST; rutas HTML no son endpoints nuevos JSON | Usuario designa backend; Integrador solo consume |
| Seguimiento P | Vistas propias existen, descubribilidad incompleta según auditoría; contrato de relación cita/consulta/progreso/receta pendiente | Navegación + Arquitectura + backend |

## 6. Criterios de aceptación posteriores, no resultados

- Aprobar tablas y operaciones por rol/recurso antes de escribir formularios; esquema único publicado por Arquitectura, UI sin `fetch` directo.
- Simular solo datos ficticios y rotular mock; no importar BD/fixtures personales ni usar persistencia clínica local.
- Servicios: probar precio 0/0.01/999999.99/fuera de precisión; duración 14/15/480/481/fracción/vacía; nombre duplicado con mayúsculas; edición sin cambiar nombre; lectura de inactivos según rol.
- Pacientes: probar obligatorios, límites N/N+1, correo duplicado con mayúsculas y exclusión del propio, fecha futura, coincidencia/validadores de contraseña, R sin antecedentes incluso con payload manipulado, F relacionado/no relacionado y P propio/ajeno.
- Desactivación: probar EN_PROCESO, futura PROGRAMADA/CONFIRMADA, sin pendientes y conservación de cuenta/perfil/historial conforme a semántica aprobada. Ninguna baja física.
- Carga/error/vacío/reintento de lectura y doble envío; actualización coherente sin duplicados, retorno de navegación, teclado/foco y contraste/móvil. Compilar no demuestra autorización servidor.
- Preservar suites Django sin alterarlas; pruebas de negocio y concurrencia solo en entorno aislado autorizado por sus propietarios. **Ninguno de estos escenarios se ejecutó en esta entrega documental.**

## 7. Verificación estática reproducible de la cobertura

Desde la raíz, ejecutar únicamente lectura (sin importar Django):

```python
from pathlib import Path
from collections import Counter
root = Path("docs/referencias/templates_originales")
files = sorted(root.rglob("*.html"))
print(len(files))
print(dict(sorted(Counter(p.parent.name for p in files).items())))
for p in files:
    text = p.read_text(encoding="utf-8")
    print(p.relative_to(root), len(text.splitlines()))
```

Resultado observado: 81; administracion 7, base 4, calificaciones 4, citas 9, componentes 1, consultas 4, dashboard 4, errores 3, fisioterapeutas 7, notificaciones 2, pacientes 7, precios 3, progreso 3, recetas 5, reportes 5, tratamientos 4, usuarios 9. Complementar con inspección de `fields`/declaraciones de formularios y `request.POST`/`request.GET`/`render` de las vistas citadas; nombres de template no prueban endpoints operativos.

**Entrega:** planificación verificable; todos los módulos CRUD y tablas propuestos quedan **pendientes de aprobación e implementación**, sin ampliar el alcance funcional actual.
