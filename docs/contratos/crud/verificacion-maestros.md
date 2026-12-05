# Verificación independiente — módulos maestros

Fecha: 2026-12-04. Propietario: 06-crud. **Fase previa documental; no autoriza implementación.**

**Actualización posterior autorizada:** la verificación inferior conserva evidencia histórica. Prevalecen la enmienda vigente de `docs/coordinacion/contrato-modulos-maestros.md` y las decisiones expresas al final del plan maestros: A sin clínica, R profesionales solo lectura activa sin contacto de gestión, altas con cuatro validadores y claves descartadas/sin nuevo login/envío, email profesional254, detalle de servicio y jornadas activas de referencia aprobados. B2/B3 y contrato/rutas ya no bloquean la implementación autorizada; clínica A sigue deliberadamente bloqueada. Arquitectura complementó la inspección de framework local y publicó los esquemas finales. La entrega funcional se registra en `docs/reportes/06-maestros.md`.

## 1. Alcance y fuentes

Encargo: Pacientes, Fisioterapeutas y Servicios con lista, búsqueda, detalle, alta, edición y estados mock para los cuatro roles. Conservar permisos documentados no significa resolver contradicciones de política mediante el código anterior.

Leídos completos: `AGENTS.md`, `agents/frontend/06-crud.md`, `docs/brief.md`, `docs/contratos/crud/plan-modulos.md`, `docs/coordinacion/contrato-fase-funcional.md`, `docs/coordinacion/plan-modulos-maestros.md`, `docs/formularios-por-definir.md`, ambos contratos UI; `forms.py`, `models.py`, `views.py`, `urls.py` de los tres módulos, `usuarios/models.py` y `usuarios/decorators.py`. Leída la sección `AUTH_PASSWORD_VALIDATORS` de `config/settings.py:116–129`, sin leer `.env`.

Inspeccionadas las 17 referencias HTML de `pacientes/` (7), `fisioterapeutas/` (7), `precios/` (3), incluyendo bases y horarios como contexto, no como ampliación. Comparación SHA256 de esas 17 referencias contra `templates/`: **17 idénticas**. No se renderizaron ni ejecutaron vistas. Esta entrega contrasta brief/código, no vuelve a certificar la extracción del PDF descrita en el plan anterior.

Convenciones: H = hecho estático observado; PEND = decisión/contrato pendiente; UX = adaptación propuesta. A/R/F/P = ADMINISTRADOR/RECEPCIONISTA/FISIOTERAPEUTA/PACIENTE. Las rutas React y nombres de componentes no están aprobados aquí: se describen pantallas, no endpoints nuevos.

**Fuente única futura:** Arquitectura publica tablas finales, esquemas, DTO y servicios en `docs/coordinacion/contrato-modulos-maestros.md`. Estas tablas son evidencia independiente, no contratos ejecutables paralelos. El contrato funcional anterior solo tiene login/dashboard y **no ofrece operaciones CRUD**.

## 2. Template → pantalla candidata → enlaces y datos

Todos los paths HTML siguientes son relativos a `docs/referencias/templates_originales/`.

| Template | Pantalla propuesta React | Datos visibles H | Enlaces/acciones H y adaptación |
|---|---|---|---|
| `pacientes/lista_pacientes.html` | Lista de pacientes | Nombre completo o username; username, email, teléfono, activo | Alta si gestión; detalle «Ver expediente»; buscar GET `buscar`; base vuelve a panel |
| `pacientes/detalle_paciente.html` | Detalle general | ID, nombre, username, email, teléfono, nacimiento, activo, dirección, contacto/teléfono emergencia; antecedentes condicionados | Editar A/R; historial A/F/P autorizado; desactivar A si activo; lista A/R/F, panel P; retorno a reporte con `desde=reportes` y `buscar` |
| `pacientes/registrar_paciente.html` | Alta administrativa | Tabla de datos y cuenta inicial | Cancelar → lista; guardar → detalle al éxito; texto de entrega privada de contraseña no define mecanismo |
| `pacientes/editar_paciente.html` | Edición administrativa | Datos compartidos; username solo cabecera, no editable | Cancelar y guardar exitoso → detalle |
| `pacientes/eliminar_paciente.html` | Confirmación de desactivación | Nombre autorizado; aviso conserva citas/expediente y bloquea acceso | Conservar → detalle; confirmar POST → lista si éxito, detalle si bloqueo; adaptar nombre «Desactivar», nunca borrar |
| `pacientes/historial_paciente.html` | Fuera de maestros: historial pendiente | Fecha/hora/estado, servicio, motivo, profesional y, si existe consulta, valoración y diagnóstico | Volver a detalle; **no habilitar enlace funcional a un historial no implementado**, ni copiar clínica al detalle general |
| `fisioterapeutas/lista_fisioterapeutas.html` | Directorio profesional | Nombre o username, especialidad, cédula, activo | Alta A/R observado; ver perfil; ver horario; búsqueda |
| `fisioterapeutas/detalle_fisioterapeuta.html` | Detalle profesional | ID, nombre, especialidad, cédula, activo, fecha registro, descripción; email/teléfono condicionados | Editar gestión; horario; POST estado solo A; directorio o reporte preservando buscar |
| `fisioterapeutas/registrar_fisioterapeuta.html` | Alta profesional | Datos compartidos + cuenta inicial | Cancelar → directorio; éxito → detalle |
| `fisioterapeutas/editar_fisioterapeuta.html` | Edición profesional | Siete datos compartidos; username en cabecera no editable | Cancelar y éxito → detalle |
| `precios/lista_precios.html` | Lista de servicios | Nombre, descripción, activo, precio MXN dos decimales; **no muestra duración H** | Alta/editar solo A; buscar; panel. No enlace de detalle histórico |
| `precios/registrar_precio.html` | Alta servicio | Cinco campos; ayuda duración y aviso de reserva consecutiva | Cancelar/volver y éxito → lista; panel |
| `precios/editar_precio.html` | Edición servicio | Cinco campos; aviso de no cambiar fecha/hora de citas existentes | Cancelar/volver y éxito → lista; panel |
| Sin template ni vista de detalle de servicio | Detalle de servicio solicitado ahora, nueva adaptación UX | Candidato: los cinco campos ya verificados; sin datos adicionales inventados | Arquitectura/Navegación deben publicar acceso, DTO y ruta; no afirmar equivalencia con una vista existente |
| `pacientes/base_pacientes.html`, `fisioterapeutas/base_fisioterapeutas.html` | Reusar layout vigente, no pantallas | Marca, mensajes y retorno al panel/reporte | No introducir CDN Tailwind ni azules históricos; conservar teal/stone aprobado |
| `fisioterapeutas/horario_fisioterapeuta.html`, `form_horario.html` | Fuera de maestros: horarios pendientes | Día/inicio/fin/activo; formularios y acciones de jornada | Enlaces históricos existen, pero no autorizan gestión de horarios ahora; `urls.py:35–56` conecta `horarios_views`, no helper homónimo en `views.py` |

Reportes, historial, agenda y horarios siguen fuera de este encargo. Sus enlaces deben identificarse como pendientes sin href falso o eliminarse de la variante maestros según contrato de Navegación. No reutilizar `desde=reportes` para conceder acceso. El retorno debe ir a una pantalla accesible del rol.

## 3. Permisos y visibilidad contrastados

| Recurso/operación | A H | R H | F H | P H | Fuente / condición |
|---|---|---|---|---|---|
| Pacientes lista/buscar | Todos | Todos | Relación mediante cualquier cita asignada, sin filtro de estado/actividad | Denegado | `pacientes/views.py:65–126`; F usa distinct |
| Paciente detalle general | Todos | Todos, sin clínica | Solo relacionados | Solo propio | `views.py:215–253`; ajeno filtrado → 404; no devolver todo y ocultar UI |
| Paciente alta/editar generales | Sí | Sí | No | No | `views.py:133–208,261–367`; P no recibe edición administrativa |
| Antecedentes paciente | Lectura/escritura H **política PEND** | Campo excluido y actualización impedida | Lectura de relacionado, no edición aquí | Lectura propia | `forms.py:79–91`, `views.py:246–248,342–346`; brief exige política clínica expresa |
| Historial | Sí H **política PEND** | No | Solo sus citas del paciente relacionado | Propio | `views.py:374–418`; incluye valoración/diagnóstico; fuera de maestros |
| Desactivar paciente | Sí | No | No | No | `views.py:425–509`; no reactivación en URLs de pacientes |
| Profesionales lista/detalle | Todos | Todos H **ratificación PEND** | Solo triple activo, incluso al consultar su propio perfil | Solo triple activo | `fisioterapeutas/views.py:72–124,206–238`; triple = profesional/perfil/cuenta |
| Contacto profesional | Sí | Sí H **ratificación PEND** | Solo si es su propio perfil visible | No | `views.py:216–236`; no contacto en lista |
| Profesional alta/editar | Sí | Sí H **ratificación PEND** | No, ni propio | No | `views.py:26–29,131–199,245–340`; brief no confirma gestión R |
| Activar/desactivar profesional | Sí | No | No | No | `views.py:380–472`; POST; no borrado |
| Servicios lista/buscar | Todos | Solo activos | Solo activos | Solo activos | `precios/views.py:66–104` |
| Servicios alta/editar/activo | Sí | No | No | No | `views.py:111–195`, `usuarios/decorators.py`; estado mediante edición, sin endpoint de toggle |

Todas las vistas exigen sesión y cuenta/perfil activos. El superusuario activo se trata como A, no como quinto rol; perfil inactivo también bloquea superusuario. Un mock no debe inventar bypass de permisos. Servicios usa redirect al panel para rol no permitido en altas/ediciones, mientras pacientes/profesionales lanzan PermissionDenied; contrato React debe unificar presentación de acceso denegado sin atribuir ese redirect a una API JSON.

## 4. Tablas de campos (nueve columnas)

`Sin declarar` no significa un límite arbitrario ni aprobación de texto nuevo. Etiquetas sin label explícito humanizadas; tildes propuestas UX. Campos CharField convencionales se limpian por Django: Arquitectura debe fijar semántica JS exacta, en especial claves; no copiar indiscriminadamente normalización de login.

### 4.1 Paciente — alta y edición, evidencia `pacientes/forms.py:16–120`

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| nombre | Nombre | text | Sí | No vacío | 150 | Texto; no solo letras | Sin declarar | Sin declarar |
| apellidos | Apellidos | text | Sí | No vacío | 150 | Sin número obligatorio de apellidos | Sin declarar | Sin declarar |
| email | Correo electrónico | email | Sí | No vacío | 254 | strip/lower; email válido; único iexact, excluye propio al editar | Sin declarar | Sin declarar |
| telefono | Teléfono UX | text | No | Sin declarar | 20 | Sin patrón de diez dígitos | Sin declarar | Sin declarar |
| fecha_nacimiento | Fecha de nacimiento UX | date | No | Sin declarar | Hoy local | Fecha válida, widget YYYY-MM-DD; no edad mínima | Sin declarar | Sin declarar |
| direccion | Dirección UX | text | No | Sin declarar | 255 | Texto | Sin declarar | Sin declarar |
| contacto_emergencia | Contacto de emergencia UX | text | No | Sin declarar | 150 | No dependencia obligatoria entre contactos declarada | Sin declarar | Sin declarar |
| telefono_emergencia | Teléfono de emergencia UX | text | No | Sin declarar | 20 | Sin patrón explícito | Sin declarar | Sin declarar |
| antecedentes_medicos | Antecedentes médicos UX | textarea 4 filas | No; excluido R | Sin declarar | Sin declarar | TextField; A escritura observada, **bloqueada por política** | Sin declarar | Sin declarar |

### 4.2 Profesional — alta y edición, evidencia `fisioterapeutas/forms.py:17–126`

Esta tabla faltaba en el plan anterior. **Email no declara max_length en este formulario**, a diferencia de pacientes: no trasladar 254 sin contrastar contrato/modelo Django User.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| nombre | Nombre | text | Sí | No vacío | 150 | Texto; no regex solo letras | Sin declarar | Sin declarar |
| apellidos | Apellidos | text | Sí | No vacío | 150 | Texto | Sin declarar | Sin declarar |
| email | Correo electrónico | email | Sí | No vacío | No explícito aquí; límite efectivo PEND contraste framework/modelo | strip/lower; único User.email iexact, excluye usuario actual | Sin declarar | Sin declarar |
| telefono | Teléfono UX | text | No | Sin declarar | 20 | PerfilUsuario.telefono; sin patrón | Sin declarar | Sin declarar |
| especialidad | Especialidad | text | No | Sin declarar | 150 | Texto libre, no select/catálogo | Sin declarar | Sin declarar |
| cedula_profesional | Cédula profesional | text | No | Sin declarar | 50 | strip; si no vacía única iexact, excluye profesional actual; sin regla solo dígitos | Sin declarar | Sin declarar |
| descripcion | Descripción UX | textarea 4 filas | No | Sin declarar | Sin declarar | TextField sin máximo; texto, no HTML confiable | Sin declarar | Sin declarar |

La cédula NO tiene unique en `fisioterapeutas/models.py:16–19`: su unicidad se impone en formulario, no prueba protección de concurrencia DB. Los formularios de edición no incluyen username, claves, rol, activo, fecha de registro ni IDs.

### 4.3 Cuenta inicial — exclusiva de alta paciente/profesional

Fuentes: `pacientes/forms.py:123–185`, `fisioterapeutas/forms.py:129–204`. Alta fija rol PACIENTE/FISIOTERAPEUTA y crea User → PerfilUsuario → entidad en transacción; no selector de rol.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| username | Nombre de usuario | text | Sí | No vacío | 150 | UnicodeUsernameValidator; strip; único User.username iexact | Sin declarar | Sin declarar |
| password1 | Contraseña | password | Sí | Validadores Django configurados; valor numérico no declarado en settings | Sin declarar | Coincidencia y validate_password con User temporal de nombre/apellidos/email/username; política mock PEND | Sin declarar | Pacientes: texto global entrega privada; profesionales sin ayuda |
| password2 | Confirmar contraseña | password | Sí | No vacío | Sin declarar | Igual password1; error en password2 si difiere | Sin declarar | Sin declarar |

**Precisión de credenciales:** settings declara UserAttributeSimilarityValidator, MinimumLengthValidator, CommonPasswordValidator y NumericPasswordValidator sin OPTIONS. No se verificó código de paquete instalado (búsqueda de `**/django/contrib/auth/password_validation.py`: ninguno en repositorio), ni se ejecutó validate_password. No convertir esto en una prueba de mínimo efectivo, corpus de contraseñas comunes o equivalencia de algoritmo JS. El modelo User es importado de Django: su código/límites/validadores no están presentes en los modelos locales. Las clases de alta usan `forms.CharField` para claves, sin `strip=False` explícito; el login anterior preserva contraseña literal. **Arquitectura/Autenticación deben resolver y publicar esta diferencia antes del alta mock.**

No inventar mayúsculas, símbolo, caducidad, cambio obligatorio o envío por correo. El texto histórico de entrega privada no aprueba política de credenciales. No retornar password1/password2 en DTO, snapshots, errores, logs ni listas; no persistir claves ni datos clínicos en almacenamiento del navegador. Decidir también si las altas crean sesiones demo utilizables y qué ocurre al recargar/logout: el contrato anterior solo conoce cuatro cuentas públicas y memoria.

### 4.4 Servicio — alta/edición, `precios/forms.py:10–146`, `models.py:9–50`

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| nombre | Nombre del servicio | text | Sí | No vacío | 100 | strip; único iexact excluyendo instancia; modelo unique | Nombre del servicio | Sin ayuda de campo |
| descripcion | Descripción | textarea 4 filas | No | Sin declarar | Sin declarar | Texto opcional | Describe el servicio | Sin ayuda de campo |
| precio_base | Precio base (MXN) | number | Sí | 0.01 | 999999.99 | Decimal(8,2), step .01, no float como representación contractual | 0.00 | Contexto MXN |
| duracion_minutos | Duración de la sesión (minutos) | number step 1 | No en formulario | 15 si informada | 480 | Entero; omisión alta 60, omisión edición conserva | Ej. 45, 60, 90 | Entre 15 y 480 minutos. Si queda vacío, se usan 60 minutos para servicios nuevos. |
| activo | Alta: Servicio disponible para agendar citas; edición: Servicio activo | checkbox | No exige marcado | — | — | Booleano, false válido; inicial alta true | — | Etiqueta de disponibilidad en alta |

La contradicción con `docs/formularios-por-definir.md:26` (duración obligatoria) se resuelve en esta coordinación por instrucción explícita de conservar opcional/default/conservación (`plan-modulos-maestros.md:51–52`); no hace falta inventar otra regla. La duración histórica de la cita se conserva: no reescribir reservas al editar catálogo.

## 5. Búsqueda y estados exactos

- Tres búsquedas usan `buscar`, strip, substring icontains OR; vacío retorna todos los visibles. **Filtrar visibilidad antes de buscar.**
- Pacientes: nombre, apellidos, username, email, teléfono; orden first_name/id ascendente (`views.py:102–122`).
- Profesionales: nombre, apellidos, especialidad, cédula; **no email/teléfono/username**; orden first_name/pk (`views.py:101–120`).
- Servicios: nombre/descripción; orden nombre (`views.py:82–100`). Sin paginación, filtros de estado u orden seleccionable documentados. Debounce o búsqueda compuesta nueva no son reglas heredadas.
- Paciente: desactivación unilateral, sincroniza entidad.activo/perfil.activo/User.is_active false; no borra historial y no tiene reactivar en este módulo.
- Profesional: cambia estado inverso al actual; sincroniza los tres flags. Sí existe reactivar A. Reintentar un toggle ciego podría invertir dos veces: Arquitectura debe definir intención idempotente o control de operación en progreso antes de trasladarlo.
- Ambas bajas bloquean si hay EN_PROCESO de cualquier fecha o PROGRAMADA/CONFIRMADA con **fecha >= hoy local**, incluso una cita ya pasada por hora en el día actual. No sustituirlo por futura fecha/hora del dashboard. FINALIZADA/CANCELADA no bloquean; PROGRAMADA/CONFIRMADA de fecha anterior tampoco según este código.
- Servicio cambia activo mediante formulario, sin baja de cuenta ni restricción por citas pendientes en estas vistas; no añadir bloqueo de profesional/paciente a servicios.

## 6. Errores, éxito y UX por conservar/adaptar

Hechos de formulario: «Este correo ya está registrado.»; «Este nombre de usuario ya existe.»; «Las contraseñas no coinciden.»; profesional «Esta cédula ya está registrada.»; paciente «La fecha de nacimiento no puede ser futura.»; servicio «Ya existe un servicio con ese nombre.» y «El precio debe ser mayor que cero.». Required/tipos/límites y mensajes de validadores provienen del framework; no afirmar haber observado su traducción exacta en ejecución.

Errores no asociados a campo al crear: paciente «No fue posible crear la cuenta. El usuario puede estar duplicado.»; profesional «No se pudo crear la cuenta. Verifica usuario y correo.». No declarar que todo IntegrityError equivale a duplicidad de email. Ediciones no contienen el mismo catch de IntegrityError; un contrato robusto mock debe definir error de escritura/conflicto, no copiar excepción cruda.

Bloqueo de bajas: «No se puede desactivar: tiene citas activas o futuras.». Éxitos H: «Paciente registrado correctamente.», «Datos del paciente actualizados.», «Paciente desactivado sin borrar su historial.», «Fisioterapeuta registrado correctamente.», «Fisioterapeuta actualizado correctamente.», «Fisioterapeuta activado.»/«Fisioterapeuta desactivado sin borrar su historial.», «El servicio se registró correctamente.»/«El servicio se actualizó correctamente.».

Templates presentan vacío, errores de campo/no campo y mensajes. Loading, error de repositorio con reintento, guardando, éxito anunciado, respuesta obsoleta y doble envío son requisitos de adaptación mock, no flujos Django ejecutados aquí. Diferenciar vacío inicial de búsqueda sin resultados; no confundir 403 con recurso no encontrado; tras escritura refrescar lista/detalle sin duplicados.

Reusar `FormField`, `PageState`, `Button`, `Card`, `Badge`, `Alert`, `ConfirmationModal` vigentes, teal/stone, Montserrat, accesibilidad y reduced-motion. FormField actual solo input: textarea/checkbox y restricciones number no están en sus props documentadas; solicitar extensión a UI o contrato de composición, **no modificar UI desde CRUD**. Errores asociados, foco primer error/resumen, confirmación no destructiva, botones disabled en progreso y ninguna clínica escondida en DOM/DTO.

## 7. Bloqueos y porción implementable tras publicación/aprobación

| ID | Decisión pendiente | Afecta/bloquea | No bloquea por sí sola |
|---|---|---|---|
| B1 | Política expresa de acceso clínico A (brief:16) | Antecedentes A en detalle/alta/edición e historial A | Datos generales A/R; no omitir B1 silenciosamente: acordar variante general |
| B2 | Ratificar gestión de profesionales por R y contacto/lectura de inactivos asociado | Alta/edición R y ampliación R a datos de gestión; preservar evidencia sin aprobarla | Gestión A; lectura pública autenticada activa de F/P |
| B3 | Política de cuenta inicial, entrega y validadores mock equivalentes; tratamiento de espacios, email profesional efectivo, login de altas | Altas paciente/profesional, no basta un formulario de contraseña con min8 inventado | Edición de datos sin credenciales; listados/detalles autorizados |
| B4 | Contrato único maestros con DTO mínimos, IDs/nulos, fechas locales, dinero, errores/conflictos y dependencias compartidas | Cualquier código de feature/repositorio hasta publicación y aceptación | Esta verificación documental |
| B5 | Detalle servicio nuevo, semántica de intención de estado y salidas a módulos pendientes | Rutas/servicios no publicados y acciones sin destino; reintento toggle | Especificar con campos existentes, no inventar más negocio |

Servicios lista/búsqueda/alta/edición/estado; pacientes generales lista/búsqueda/detalle/edición/desactivar A; profesionales A y lectura activa F/P son **candidatos verificables**, no implementación autorizada por este informe. Las operaciones afectadas por B1–B3 permanecen bloqueadas hasta decisión del usuario. Tampoco se decide conceder R gestión de profesionales solo porque el usuario pidió conservar permisos documentados. Si se aprueba alcance parcial, registrar expresamente qué variantes quedan deshabilitadas y por qué.

## 8. Verificación y aceptación futura

Ejecutado: lectura estática, búsqueda de fuente Django local y comparación hash de 17 HTML; no pruebas funcionales. Reproducible con `Get-Content`, herramientas read/grep y `Get-FileHash` sobre los paths citados. Sin Django, BD, .env, migraciones, paquetes, API ni código React.

Pendiente QA tras contrato/aprobación: cuatro roles y URL/ID ajenos; DTO sin contacto profesional ajeno ni antecedentes R; duplicados iexact y edición propio; cédula vacía/duplicada; fecha futura; N/N+1; precio 0/.01/999999.99/fuera de precisión; duración 14/15/480/481/fraccionaria/omitida; bajas por EN_PROCESO, cita de hoy antes/después de hora y mañana; reactivar profesional pero no paciente; fallo de escritura preserva valores/estado; doble envío; búsqueda en conjunto autorizado; cambio de sesión durante carga; no regresión dashboard/sesión y consistencia del almacén. **No ejecutadas ni aprobadas.**
