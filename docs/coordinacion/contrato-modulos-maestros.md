# Contrato propuesto — maestros mock v1

Fecha: 2026-12-04. Propietario: **02-arquitecto**. **Contrato técnico aprobado por Orquestación con decisiones expresas del usuario incorporadas abajo.** Implementación autorizada únicamente en territorios del plan maestros. Sin alterar exports previos de sesión/dashboard; no API, HTTP, nuevas dependencias, Django, BD ni templates.

## ENMIENDA VIGENTE APROBADA — precede a las propuestas históricas inferiores

Las secciones inferiores conservan evidencia H/propuestas iniciales; cualquier «pendiente/B/P/no implementado» previo se interpreta según esta enmienda, no como bloqueo vigente general.

1. **Clínica A permanece bloqueada**: no recibe antecedentes en detalle ni formularios; payload de antecedentes A → POLICY_REQUIRED. R jamás recibe/escribe clínica → FORBIDDEN. Lectura de antecedentes F relacionado y P propio se conserva; nunca escritura clínica en este módulo.
2. **R profesional solo lectura**: lista/detalle de profesionales **triple activos**, DTO público igual P, sin email/teléfono/username. R NO crea/edita/activa/desactiva; solo A gestiona. A ve todos y contacto; F/P solo triple activos y F contacto únicamente propio. Esto **cambia deliberadamente** la política respecto de GESTION=(A,R) Django; backend original intacto, futura API deberá implementar esta decisión explícita, no copiar permisos anteriores.
3. Altas P/F permitidas según roles anteriores (pacientes A/R; profesionales solo A), con réplica verificable de **cuatro validadores Django**, datos/lógica estáticos sin dependencias. Claves se descartan tras validar, no generan nuevo login ni envío. Aviso obligatorio: **«Alta simulada: no crea un acceso nuevo ni envía credenciales. No uses contraseñas reales.»**
4. **Email profesional máximo definitivo254**, aprobado para alinear User. Se conserva evidencia del form heredado320, no se usa como validación final.
5. Detalle de servicio solo presenta campos existentes; DTOs/rutas/exports propuestos aprobados, dinero en centavos, duración opcional60/conservar. Store único en memoria conserva mutaciones entre logout/logins hasta recarga; no persistencia web ni nuevas credenciales.
6. **Nuevo método aprobado** `services.getPhysiotherapistSchedule({id})` → `{items:[{id,dia_semana,hora_inicio,hora_fin,activo:true}],mode:'mock',referenceDate:'2026-12-04'}`. `dia_semana` entero1(lunes)–7(domingo), horas HH:mm locales. Solo jornadas activas orden día/inicio; R/F/P exigen profesional triple activo, A puede consultar jornadas activas de cualquier profesional visible. Cero gestión de horarios para ningún rol en esta fase.
7. Horarios verificados contra `fisioterapeutas/horarios_views.py:144–172`, `models.py:46–83`, HTML original horario/form_horario (ya leídos). Django A/R ve todas las jornadas y puede gestionarlas; **fase nueva solo lectura de activas**. Etiqueta obligatoria **«Jornadas de referencia; no indica turnos reservables. La disponibilidad de citas está fuera de alcance.»** No calcular slots, ocupación, solapamientos ni prometer disponibilidad: el texto histórico «bloques60» no se traslada como motor de reservas.
8. Ruta nueva `/fisioterapeutas/:id/horarios`; export CRUD `PhysiotherapistSchedulePage` bajo `features/masters/**`. Método de puerto `PhysiotherapistRepository.getSchedule(id)` retorna jornadas internas activas; los casos de uso filtran profesional/rol. Las páginas usan servicios y esquemas, nunca fixtures.
9. Exports/schema definitivos: los nombres enumerados en §6 se conservan; validadores reciben `input`, opcional `{today=REFERENCE_DATE}` para fecha; retornan `{valid,values,errors}`. Create P/F incluyen credenciales limpias transitorias solo para validación, no salida de servicios/repos. `validateServiceInput(input,{isEdit=false}={})`: `values.precioBaseCents` entero, `values.duracion_minutos=null|entero`, restantes campos igual tabla. Formularios públicos no contienen antecedentes. `PATIENT_CREATE_SCHEMA/PATIENT_EDIT_SCHEMA` variantes generales A/R, F/P no editan.
10. `getPhysiotherapist` para A devuelve también username necesario en cabecera de edición; F propio solo email/teléfono, sin username adicional. PatientDetail contiene solo datos generales salvo antecedentes F/P autorizados. `fecha_registro` profesional string ISO de timestamp ficticio, no dato editable. El nuevo puerto de horarios y tablas son lectura, no nuevo formulario.
11. Matriz final: pacientes lista A/R/F relacionado, detalle A/R/F relacionado/P propio; alta/editar A/R; baja A. Profesionales gestión A, lectura R/F/P activos; estado A. Servicios escritura A, lectura activos R/F/P. Cualquier escritura por rol ajeno → FORBIDDEN incluso payload válido; identidad/actividad se resuelven del store.

### Firmas estables para CRUD/UI — aviso de integración

- `patients.js`: exports `PATIENT_CREATE_SCHEMA`, `PATIENT_EDIT_SCHEMA`, `PATIENT_INITIAL_VALUES` (todos campos alta como `''`), `validatePatientCreate(input,options?)`, `validatePatientEdit(input,options?)`. Mode se elige por **validador separado**: `mode==='create' ? validatePatientCreate : validatePatientEdit`.
- `physiotherapists.js`: equivalentes `PHYSIOTHERAPIST_CREATE_SCHEMA`, `PHYSIOTHERAPIST_EDIT_SCHEMA`, `PHYSIOTHERAPIST_INITIAL_VALUES`, `validatePhysiotherapistCreate/Edit(input,options?)`.
- `services.js`: `SERVICE_SCHEMA`, `SERVICE_INITIAL_VALUES={nombre:'',descripcion:'',precio_base:'',duracion_minutos:'',activo:true}`, `validateServiceInput(input,options?)`. Usa misma validación en ambos modos: duración vacía devuelve null; el repositorio decide alta60/ediciónconservar. `{isEdit}` aceptable como opción pero no modifica regla de campo.
- Editar inicializa desde DTO exclusivamente keys del esquema EDIT; opcionales null→`''`; servicio `precioBaseCents`→decimal exacto con dos dígitos para input `precio_base`, no reenviar DTO entero. No incluir `id`, displayName, activo de P/F o username en payload edit.
- Todos devuelven `{valid,values,errors}`. UI puede leer errors para mostrar; `services.create/update({data})` reciben **valores crudos del formulario** y vuelven a validar. En servicios `values` ya contiene `precioBaseCents` (no `precio_base`); NO reenviarlo como input de formulario a services. No incluir claves extra ni clínica.
- Metadatos schema controles `text,email,password,date,number,textarea,checkbox` (email/password son inputs nativos); name/label/control/required/min/max/pattern/rule/placeholder/helperText/errorMessages. Ningún schema visual de formulario general contiene clínica.

Las preguntas/B2/B3/B4/BR de §8 quedan **resueltas** por estas decisiones. B1 es una capacidad deliberadamente bloqueada, no freno a maestros generales. Se implementará y se publicará evidencia nueva, sin atribuir aprobación a tests todavía no ejecutados.

## 1. Evidencia y precedencia

- Instrucciones AGENTS/perfil02 y brief completos; plan `docs/contratos/crud/plan-modulos.md` completo; contratos/planes técnico y funcional, reporte final y auditorías de arquitectura/navegación/API.
- Leídos completos `pacientes/{forms,models,views,urls}.py`, `fisioterapeutas/{forms,models,views,urls}.py`, `precios/{forms,models,views,urls}.py`, `usuarios/models.py`, `usuarios/decorators.py`. Configuración **solo** bloque `config/settings.py:116–141`, sin consultar entorno efectivo.
- Leídos los **17 HTML** originales de pacientes (7), fisioterapeutas (7), precios (3). Comparación SHA256 contra `templates/`: **17 idénticos, 0 diferencias**. No renderizados. Horarios/historial se inspeccionan como referencias, no se incorporan como módulos de escritura.
- Defaults contrastados leyendo archivos instalados de Django, sin importarlo: `forms/fields.py` CharField y EmailField; `contrib/auth/password_validation.py` completo y `contrib/auth/validators.py`; User y normalización del username. Esto verifica código local, no certifica versión/despliegue remoto.
- Se inspeccionaron DI, puertos, casos de uso, fixtures, repositorios y dominio dashboard actuales de `frontend/src/`. El PDF no se releyó en esta entrega: la trazabilidad de negocio se consume del brief/plan; no se atribuyen nuevas reglas al PDF.

**H** = hecho fuente; **P** = propuesta de contrato frontend pendiente de revisión; **B** = decisión esencial pendiente. `—` = no aplica o no declarado, **no** un valor a inventar. Tablas con exactamente nueve columnas. Los máximos no declarados serán `null` en metadatos, no 255/500 por comodidad.

El usuario pide conservar permisos documentados: se preserva íntegra la evidencia de gestión R de profesionales observada, **sin concederla ni retirarla unilateralmente**. La instrucción complementaria y `plan-modulos-maestros.md:45–48` mantienen su ratificación pendiente (**BR**). La exigencia **expresa** de política clínica administrativa del brief sigue sin resolverse: preservar referencia H no equivale a autorizar exposición clínica nueva.

Contraste final: se leyó íntegro `docs/contratos/crud/verificacion-maestros.md`, sin modificarlo. Coincide en campos, búsquedas y estados; sus B1–B5 son IDs de esa verificación, no los IDs locales de §8. Su ausencia inicial de fuente de paquete queda complementada aquí por lectura directa de `.venv/Lib/site-packages`, que sí existe: mínimos/defaults y máximo heredado comprobados estáticamente. Esto no demuestra equivalencia JS. Los planes de esta fase fijan `frontend/src/features/masters/**` como territorio futuro CRUD, no tres territorios independientes.

## 2. Tablas completas de campos

### 2.1 Paciente: alta y edición, datos compartidos

Fuente H: `pacientes/forms.py:16–120`, modelos Paciente/PerfilUsuario/User, vistas `:143–180,278–348`. Textos de etiquetas con tildes son presentación P de etiquetas humanizadas; ningún placeholder/ayuda de campo se declara en el form, salvo aviso global del alta.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| nombre | Nombre | text | Sí | No vacío tras trim | 150 caracteres | Texto, no restringir a letras | — H | — H |
| apellidos | Apellidos | text | Sí | No vacío tras trim | 150 caracteres | Texto; no exigir dos apellidos | — H | — H |
| email | Correo electrónico | email | Sí | No vacío | 254 caracteres | EmailField; trim y minúsculas; único iexact en TODOS User, excluye cuenta editada | — H | — H |
| telefono | Teléfono | text | No | — | 20 caracteres | Trim; sin patrón de diez dígitos | — H | — H |
| fecha_nacimiento | Fecha de nacimiento | date | No | Sin edad/fecha mínima declarada | Hoy local | Fecha válida, ISO YYYY-MM-DD; sin UTC; rechazar futura | — H | — H |
| direccion | Dirección | text | No | — | 255 caracteres | Trim, texto | — H | — H |
| contacto_emergencia | Contacto de emergencia | text | No | — | 150 caracteres | Trim; no dependencia obligatoria con teléfono | — H | — H |
| telefono_emergencia | Teléfono de emergencia | text | No | — | 20 caracteres | Trim; sin patrón telefónico nuevo | — H | — H |
| antecedentes_medicos | Antecedentes médicos | textarea, 4 filas | No; excluido para R | — | Sin máximo declarado | Clínico; H solo A en alta/edición; **B política A** antes de habilitar ese campo, no todo formulario | — H | — H; P «Acceso clínico pendiente de autorización» mientras bloqueado |

La edición no acepta username, password, rol ni activo. R nunca recibe antecedentes en DTO, aunque una UI los ocultase. En edición general se conserva el valor clínico existente sin reenviarlo; en alta general pendiente de política no se inventa antecedente: vacío H. F/P no editan mediante este módulo; perfil propio pertenece a otro flujo.

### 2.2 Credenciales de alta: paciente Y fisioterapeuta

Se añaden a 2.1 o 2.3 respectivamente; **no se muestran en edición/estado**. Fuentes `pacientes/forms.py:123–185`, `fisioterapeutas/forms.py:129–204`; ambos usan CharField normal (strip=True), no UserCreationForm.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| username | Nombre de usuario | text | Sí | No vacío tras trim | 150 caracteres | UnicodeUsernameValidator; letras/números Unicode, `_ . @ + -`; único iexact en todos User; ver normalización §4 | — H | — H |
| password1 | Contraseña | password | Sí | **8 caracteres** tras trim, default Django confirmado | Sin máximo declarado | Trim H de estos forms; similitud/common/numeric §3; prohibir NUL como CharField; no imponer mayúscula/símbolo | — H | H sin ayuda de campo; P «Mínimo 8; no común, solo numérica ni similar a tus datos. Solo demostración; no uses claves reales.» |
| password2 | Confirmar contraseña | password | Sí | No vacío tras trim | Sin máximo declarado | Trim H; coincidencia exacta con password1 limpiada | — H | — H |

Aviso global H paciente: «Entrega la contraseña inicial de forma privada al paciente» (`registrar_paciente.html:68–70`). El alta profesional **no** publica mecanismo de entrega. No se deduce correo/SMS, descarga, copiar clave o activación automática.

### 2.3 Fisioterapeuta: alta y edición, datos compartidos

Fuentes H `fisioterapeutas/forms.py:17–126`, modelos y vistas `:139–171,260–320`. Sin placeholders/ayudas de campo H.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| nombre | Nombre | text | Sí | No vacío tras trim | 150 caracteres | Texto, sin regex alfabética nueva | — H | — H |
| apellidos | Apellidos | text | Sí | No vacío tras trim | 150 caracteres | Texto | — H | — H |
| email | Correo electrónico | email | Sí | No vacío | **254 aprobado** | Trim/lower; EmailField; único iexact global excluyendo cuenta editada; fuente heredada form320 vs User254 documentada | — H | «Correo único de la cuenta» |
| telefono | Teléfono | text | No | — | 20 caracteres | Trim; no patrón adicional | — H | — H |
| especialidad | Especialidad | text | No | — | 150 caracteres | Texto libre, no catálogo obligatorio | — H | — H |
| cedula_profesional | Cédula profesional | text | No | — | 50 caracteres | Trim; si no vacía única iexact entre profesionales, excluye instancia editada; no imponer dígitos ni longitud fija | — H | — H |
| descripcion | Descripción | textarea, 4 filas | No | — | Sin máximo declarado | Trim, texto libre; no notas clínicas nuevas | — H | — H |

El EmailField sin max_length explícito hereda **320** del Django instalado (`forms/fields.py:626–634`), no 254. User.email es EmailField de modelo, default 254. No afirmar paridad ignorando la diferencia. No ejecutar guardado para comprobar qué acepta el motor; decisión §8.

### 2.4 Servicio: alta y edición, incluido estado

Fuentes `precios/forms.py:10–146`, `models.py:9–50`, HTML registrar/editar. No hay formulario/ruta Django de estado separado.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| nombre | Nombre del servicio | text | Sí | No vacío tras trim | 100 caracteres | Único iexact, excluye mismo servicio al editar | Nombre del servicio H | — H |
| descripcion | Descripción | textarea, 4 filas | No | — | Sin máximo declarado | Trim, texto | Describe el servicio H | — H |
| precio_base | Precio base (MXN) | number, step 0.01 | Sí | 0.01 MXN | 999999.99 MXN | Decimal(8,2); hasta 2 decimales; centavos exactos §4; no flotante monetario | 0.00 H, no default válido | P «Precio base estimado, no pago ni costo final» |
| duracion_minutos | Duración de la sesión (minutos) | number, step 1 | **No** en ServicioForm | 15 si informada | 480 | Entero; vacío alta=60, vacío edición=valor vigente; no redondear fracciones | Ej. 45, 60, 90 H | H «Entre 15 y 480 minutos. Si queda vacío, se usan 60 minutos para servicios nuevos.»; P añadir en edición «Vacío conserva la duración actual» |
| activo | Servicio disponible para agendar citas (alta) / Servicio activo (edición) | checkbox | No exige true; booleano requerido en DTO P | — | — | false válido; alta inicial true; modifica catálogo, no elimina | — | H etiqueta de disponibilidad |

Prevalece ServicioForm frente al inventario preliminar `formularios-por-definir.md:26` que marca duración obligatoria. La instrucción actual pide explícitamente omisión=60/conservar; **no queda pendiente decidir obligatoriedad**. Cambiar precio/duración no cambia costos estimados ni duración reservada de citas antiguas. Precio base mínimo 0.01 no se confunde con costo final clínico que admite cero.

### 2.5 Estados: todos los campos de operación

Fuentes H `pacientes/views.py:425–509`, HTML eliminar; `fisioterapeutas/views.py:380–472`, HTML detalle; servicios en 2.4. Los originales envían POST + CSRF, **sin campos de negocio ocultos** para P/F. CSRF es transporte Django, no campo React mock. ID procede de ruta/recurso; no es seleccionable.

| Campo | Etiqueta | Control | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible |
|---|---|---|---|---|---|---|---|---|
| pacienteId | Paciente | Contexto solo lectura | Sí P | ID existente | — | String opaco; A; acción fija desactivar, no booleano editable ni reactivar | — | H «No se eliminarán sus citas ni su expediente clínico…» |
| fisioterapeutaId | Fisioterapeuta | Contexto solo lectura | Sí P | ID existente | — | String opaco; A; toggle H; contrato P expresa destino para evitar doble inversión | — | H «La desactivación mantiene el historial, pero bloquea el acceso y las nuevas reservas.» |
| activo (solo comando profesional P) | Activar / Desactivar | Acción explícita, no campo del formulario de datos | Sí P | — | — | Booleano destino; reactivar H; bajar solo sin citas bloqueantes; no repetir toggle automático | — | P «Confirma el cambio de estado» |
| activo (servicio) | Servicio activo | checkbox de 2.4 | Booleano P; false permitido | — | — | Solo A mediante guardar servicio; **no inventar endpoint ni bloqueo por citas** | — | Como 2.4 |

No motivo obligatorio de baja, contraseñas de confirmación, plazo, firma, ni permiso de borrado. Diálogo/confirmación UX P no añade un nuevo dato persistido. Usuario/perfil/paciente o profesional se actualizan atómicamente: los tres activos=false al bajar; profesional reactiva los tres=true. Paciente **no** ofrece reactivación inferida.

Bloqueo idéntico de baja P/F: **cualquier EN_PROCESO sin filtro de fecha**, O PROGRAMADA/CONFIRMADA con **fecha >= hoy**, incluso una cita de hoy cuya hora ya pasó. No usar el helper dashboard «futura desde hora actual» para esta regla. CANCELADA/FINALIZADA no bloquean; pendientes de fecha anterior no bloquean por esa rama. El repositorio reevalúa al confirmar, no basta deshabilitar botón desde la lista.

## 3. Contraseñas: defaults confirmados y límite de paridad

`AUTH_PASSWORD_VALIDATORS` no contiene OPTIONS. Por lectura de Django local:

1. UserAttributeSimilarityValidator: atributos username/first_name/last_name/email; lower, partes por `re.split(r"\W+", valor)` y valor completo; `SequenceMatcher.quick_ratio() >= 0.7`, con atajo de razón de longitudes (`password_validation.py:133–213`). **No** es «incluye el nombre» ni simple porcentaje Levenshtein.
2. MinimumLengthValidator default **8** (`:99–130`).
3. CommonPasswordValidator usa lista distribuida `common-passwords.txt.gz` (documentada por Django como 20 000); compara `password.lower().strip()` (`:224–261`). No se inspeccionan contraseñas de usuarios. Un conjunto de cinco ejemplos no equivale a esa lista.
4. NumericPasswordValidator aplica Python `str.isdigit()`, no solo `[0-9]` ASCII (`:264–280`).

`validate_password` acumula fallos en orden configurado. P de UI: presentar primer mensaje por campo en ese orden, conservar códigos para pruebas; coincidencia antes de validadores como ambos forms. Los dos forms **recortan** contraseña por CharField default; el login existente conserva password literal y **no cambia**. No trasladar min8 al login.

**B alta completa de cuentas P/F:** falta aprobar cómo replicar con fidelidad common/similarity/Unicode en JS sin nuevas dependencias, o autorizar explícitamente una simulación reducida visible como tal. Propuesta para revisión: port puro verificable de la lógica de similitud/isdigit y recurso estático derivado de la lista distribuida de Django con procedencia/licencia, sin importarlo/ejecutarlo en runtime ni HTTP. **No autorizado ni creado aquí**; la lectura de código no garantiza paridad. No sustituir por reglas arbitrarias ni declarar «validación Django» si no se reproduce.

**B entrega/activación:** el mock actual solo autentica cuatro cuentas públicas fijas. Un alta ficticia no puede prometer que crea una cuenta utilizable en Django ni que envía credenciales. Recomendación P a aprobar: alta crea registro/cuenta/perfil ficticios, valida entrada pero descarta claves; nuevas cuentas **no** se incorporan al login demo, aviso explícito «Registro simulado sin acceso nuevo ni envío». Si se desea login de altas/entrega real, requiere otro contrato con Autenticación/backend. Nunca almacenar claves introducidas, ni en memoria de catálogo, logs, errores, DTOs o Web Storage.

Estos B afectan **guardar alta con cuenta**, no listado, detalle general, edición general, estados ni servicios.

## 4. Normalización, representación y errores

Propuesta P de esquema único, sin React ni dependencias:

- Orden: normalizar → obligatorio → tipo → rango/longitud → formato → negocio; un primer error por campo. Validar tipos sin convertir objetos a string accidentalmente.
- Todos textos de estos forms trim (incluidas contraseñas de alta H); opcionales de texto se representan `''`, nunca `"null"`; fecha opcional `null`, duración vacía `null` en entrada para resolver según alta/edición. No convertir `''` numérico a 0.
- Fechas civiles ISO estrictas, calendario válido, comparación contra fecha local de clínica. Mock usa **REFERENCE_DATE='2026-12-04'** ya publicado y lo muestra como fecha ficticia, no reloj real. API futura debe fijar fecha autorizada/zonas en servidor.
- Email lower/trim antes de unicidad global. Username mantiene caja, trim y UnicodeUsernameValidator; Django create_user además normaliza NFKC. Repositorio debe evitar colisión canónica al persistir (y comparar iexact); no reducir a ASCII ni eliminar acentos. El original verifica iexact antes de NFKC: documentar ese borde, no prometer equivalencia Unicode sin pruebas. Edición no toca username.
- Comparación de duplicados incluye inactivos. Email/username usan **todas cuentas** (también cuatro demos), no solo la lista visible del rol; cédula solo profesionales y solo no vacía; nombre solo servicios. Excluir ID propietario en edición. No inventar unicidad de nombre de persona/teléfono. Revalidar al commit para dos envíos concurrentes.
- Dinero: entrada `precio_base` string decimal no agrupada (punto, sin moneda), rechazar fracción >2/negativo/NaN/infinito; convertir por división de partes y relleno de centavos, **no parseFloat()*100/Math.round**. Dominio `precioBaseCents` entero seguro [1,99999999]; DTO interno igual. Mostrar Intl MXN sin perder exactitud. Precio textual de salida de adaptador futuro puede ser decimal canónico, no endpoint publicado. Gramática UI decimal simple es P explícita, no afirmar cobertura de notación exponencial de Decimal Django.
- Duración informada entero [15,480], sin múltiplo 60 exigido: 45/90 válidos; null alta60, null edición conserva **duración del registro al commit**, no reset a60. No mutar citas.
- Sin máximos de texto clínico/descripciones ni patrón de teléfono no declarados. **No son bloqueos por sí mismos:** preservar ausencia de restricción, texto seguro renderizado como texto, no HTML.
- AppError existente `{code,message,fieldErrors}` se conserva. Nuevos códigos P: `NOT_FOUND` recurso inexistente/no visible (no filtrar existencia), `CONFLICT` duplicado/citas/estado obsoleto, `POLICY_REQUIRED` operación/campo esencial pendiente. Existing UNAUTHENTICATED/FORBIDDEN/VALIDATION_ERROR/MOCK_ERROR permanecen. Mensajes sin payload, secretos ni clínica.
- Mensajes H reutilizables: «Este correo ya está registrado.», «Este nombre de usuario ya existe.», «Esta cédula ya está registrada.», «Las contraseñas no coinciden.», «La fecha de nacimiento no puede ser futura.», «Ya existe un servicio con ese nombre.», «El precio debe ser mayor que cero.», «No se puede desactivar: tiene citas activas o futuras.». Mensajes P requeridos por esquema: obligatorio, tipo, máximo N, fecha inválida, decimal inválido, duración entera15–480, contraseña corta/común/numérica/similar, recurso no disponible, sesión cambiada, política pendiente. UI no crea reglas/mensajes de validación propios.

## 5. Permisos y propiedad que deben preservarse

Siempre cuenta/perfil activos; superusuario activo se corresponde con A, no quinto rol. Mock resuelve actividad desde catálogo de cuentas, **no** desde role/ID aceptados en payload.

| Operación | A | R | F | P |
|---|---|---|---|---|
| Pacientes listar/buscar | Todos, incluidos inactivos | Igual A, sin clínica | Solo relacionados por **cualquier cita** asignada, distinct; no limitar a FINALIZADA/activos por inferencia | Denegado |
| Paciente detalle general | Todos | Todos sin clínica | Relacionado por cita | Solo patientId de sesión |
| Paciente alta/edición general | Sí; guardar alta sujeto §3 | Sí; guardar alta sujeto §3 | No | No, ni siquiera propio mediante formulario administrativo |
| Paciente antecedentes | H lee/escribe; **B política expresa** | Nunca lectura/escritura | H lectura solo relacionado; no edición de este form | H lectura solo propio, no edición |
| Paciente desactivar | Sí, con bloqueo citas | No | No | No |
| Profesionales listar/detalle | Todos | **Solo triple activos**, decisión usuario; diferencia H | Solo triple activo | Solo triple activo |
| Profesional contacto en detalle | Sí | **No**, decisión usuario; diferencia H | Solo propio (physiotherapistId de sesión) | No |
| Profesional alta/edición general | Sí; validadores y descarte aprobados | **No**, decisión usuario; diferencia H | No autoedición | No |
| Profesional activar/desactivar | Sí; bajar con bloqueo citas | No | No | No |
| Servicios listar/buscar/detalle P | Todos | Solo activos | Solo activos | Solo activos |
| Servicio alta/edición/actividad | Sí | No | No | No |

No se infiere que historial clínico completo esté autorizado por este maestro. El original permite A, F relacionado (solo sus citas), P propio y deniega R; ese flujo queda fuera de implementación actual. Antecedentes F/P tienen fuente explícita en `detalle_paciente`; no ampliar a notas/diagnósticos. Campo A clínico queda pendiente sin bloquear sus datos generales. No enviar clínica para ocultarla con CSS.

## 6. Puertos, DTOs, services y exports propuestos

Todo lo siguiente es **P, no implementado**. Rutas son de UI, **no endpoints**. Nombres únicos se fijan aquí para revisión antes de trabajo paralelo.

### DTOs allowlist

- IDs string opacos, nunca `Number(id)`; `userId`, `profileId`, `patientId`/`physiotherapistId` distintos y relacionados. Altas generan IDs internos; no elegibles por UI.
- `PatientSummary={id,nombre,apellidos,displayName,username,email,telefono,activo}`.
- `PatientDetail` añade `fecha_nacimiento:null|string,direccion,contacto_emergencia,telefono_emergencia`; `antecedentes_medicos` **ausente**, no null, para R/A pendiente; solo presente si política/propiedad autoriza. Sin citas/consultas anidadas.
- `PhysiotherapistSummary={id,nombre,apellidos,displayName,especialidad,cedula_profesional,activo}`; detalle añade `descripcion,fecha_registro`. Contacto `{email,telefono}` solo A/R o F propio; `username` solo gestión en datos de edición, no fuga pública por spread.
- `ServiceDetail={id,nombre,descripcion,precioBaseCents,duracion_minutos,activo}`; listado usa mismo DTO. No tarifas finales, cobros, disponibilidad calculada ni estadísticas inventadas.
- Retorno lectura lista `{items,mode:'mock',referenceDate}`; detalle/mutación `{item,mode:'mock',referenceDate}`. `item` siempre se proyecta por actor; nunca entidad interna completa.
- Entradas de formulario conservan nombres snake_case de tablas. `PatientData`=campos de2.1 excepto antecedentes bloqueados; `PhysiotherapistData`=2.3; `ServiceInput`=2.4 con precio_base string y duracion_minutos string/entero/null. Altas P/F agregan2.2. Editar **reemplaza** datos generales editables, no PATCH arbitrario; ninguna propagación de campos extra/rol/activo/claves.
- Payload no autorizado de antecedentes produce FORBIDDEN para R; A pendiente POLICY_REQUIRED. Campo no permitido/extra general VALIDATION_ERROR. No borrar antecedentes por omisión. Claves solo entrada transitoria; después de revisión de §3.

### Casos de uso en singleton DI existente

Todos async y actor obtenido de SessionRepository; nunca recibir `role`, `actorId` o `patientId propio` como autoridad de UI. `createServices({latency=400,sleep,fixtures})` conserva firma/pruebas aisladas.

| Método nuevo de services | Entrada | Resultado |
|---|---|---|
| listPatients | `{buscar=''}` opcional | lista autorizada PatientSummary |
| getPatient | `{id}` | PatientDetail autorizado |
| createPatient | `{data}` | PatientDetail creado; sujeto §3 |
| updatePatient | `{id,data}` | PatientDetail actualizado |
| deactivatePatient | `{id}` | PatientDetail inactivo; no delete/reactivar |
| listPhysiotherapists | `{buscar=''}` opcional | lista autorizada PhysiotherapistSummary |
| getPhysiotherapist | `{id}` | detalle autorizado |
| createPhysiotherapist | `{data}` | detalle creado; sujeto §3 |
| updatePhysiotherapist | `{id,data}` | detalle actualizado |
| setPhysiotherapistActive | `{id,activo,expectedActive}` | detalle; conflicto si estado vigente difiere del esperado |
| listServices | `{buscar=''}` opcional | lista autorizada ServiceDetail |
| getService | `{id}` | ServiceDetail autorizado; presentación nueva |
| createService | `{data}` | ServiceDetail |
| updateService | `{id,data}` | ServiceDetail (actividad en mismo formulario) |

Errores posibles: todas requieren sesión/rol válido; lecturas NOT_FOUND/FORBIDDEN/MOCK_ERROR; escrituras además VALIDATION_ERROR/CONFLICT/POLICY_REQUIRED según operación. Todos verifican sesión vigente antes/después de espera. Búsqueda trim, icontains sin filtro de acentos nuevo; pacientes nombre/apellidos/username/email/teléfono, profesionales nombre/apellidos/especialidad/cédula, servicios nombre/descripción. Orden H pacientes/profesionales nombre asc + ID, servicios nombre asc; desempate ID P para determinismo. Sin paginación/filtros nuevos.

Puertos internos P en `application/ports/master-repositories.js`:

- `PatientRepository {list(),get(id),create(data),update(id,data),deactivate(id)}`.
- `PhysiotherapistRepository {list(),get(id),create(data),update(id,data),setActive(id,activo,expectedActive)}`.
- `ServiceRepository {list(),get(id),create(data),update(id,data)}`.
- Lecturas/repos trabajan con entidades internas y copias, no con React; casos de uso aplican permisos, filtro por citas y DTO minimizado. Adaptadores mock revalidan unicidad/citas/estado y guardia de sesión **dentro del commit**; una validación previa en UI no basta. Métodos de escritura reciben contexto interno `assertCurrent` como argumento adicional final, nunca suministrado por UI; se ejecuta inmediatamente antes del bloque síncrono de commit sin otro await. Esto permite invalidar mutaciones, no solo ocultar sus respuestas.
- Catálogo de cuentas/perfiles y citas es compartido de infraestructura para atomicidad, sin exponer CRUD de cuentas/citas público. DashboardRepository.getSnapshot sigue devolviendo shape vigente a través de proyección; no dos fuentes independientes.

Exports nuevos P:

- `domain/schemas/patients.js`: `PATIENT_CREATE_SCHEMA`, `PATIENT_EDIT_SCHEMA`, `validatePatientCreate`, `validatePatientEdit`.
- `domain/schemas/physiotherapists.js`: `PHYSIOTHERAPIST_CREATE_SCHEMA`, `PHYSIOTHERAPIST_EDIT_SCHEMA`, `validatePhysiotherapistCreate`, `validatePhysiotherapistEdit`.
- `domain/schemas/services.js`: `SERVICE_SCHEMA`, `validateServiceInput`.
- `domain/schemas/master-status.js`: `PATIENT_DEACTIVATE_SCHEMA`, `PHYSIOTHERAPIST_STATUS_SCHEMA` (contexto/acción, no campos ficticios).
- Reglas exportan name,label,control,required,min,max,pattern,rule,placeholder,helperText,errorMessages y validadores retornan `{valid,values,errors}` como login. Tablas técnicas muestran **todos** campos; variante de clínica no se habilita sin política.
- `application/use-cases/create-master-services.js`: `createMasterUseCases`; composición del createUseCases actual sin romper login/logout/getSession/getDashboard.
- `infrastructure/mock/master-repositories.js`: `createMasterRepositories`; `infrastructure/mock/store.js`: `createMockStore`. Factory actual crea **un** store y lo comparte; sin fixtures propios en páginas.
- Exports existentes `services`, `createServices`, `DEMO_ACCOUNTS`, `MOCK_FIXTURES`, `ROLES`, schemas login y dashboard se conservan. UI importa solo servicios/esquemas, nunca repos/store.

### Catálogo único, memoria y respuestas obsoletas

1. Ampliar las cinco filas P/F actuales conservando `patient-1…5`, `physio-1…5` y relación con demos; añadir cinco servicios ficticios. Cuenta/perfil únicos por entidad y cuatro demos en índice global. No importar fixtures clínicos originales ni duplicar catálogos en CRUD/Dashboard.
2. Un store aislado por createServices; singleton para app. Registros sin password; cuentas demos públicas siguen siendo únicas credenciales del contrato vigente hasta decisión §3. No nuevos logins implícitos.
3. Propuesta P: mutaciones **persisten solo en memoria durante la vida de la instancia**, logout elimina sesión y vistas/cachés privadas pero **no resetea catálogo**; al volver con otra demo se aplican permisos a los mismos cambios ficticios. Recarga/factory nueva restablece seed y sesión null. Rotularlo en UX. No local/sessionStorage/cookies ni persistencia clínica.
4. Dashboard lee catálogos vivos del mismo store: alta cambia count al consultar de nuevo, baja conserva registro y por contrato previo count total **no disminuye**. Editar nombre se proyecta desde IDs en lecturas de agenda; citas preservan serviceName/precio estimado/duración reservados, no se recalculan por catálogo. Agenda ficticia compartida sustenta relación F–P y bloqueo de bajas.
5. Escenarios dashboard default/empty/error siguen siendo **proyecciones de prueba**, no mutaciones del store ni vaciado global; CRUD no hereda selector escenario ni datos distintos de fixtures.
6. Generación de sesión incrementa **al invocar** login/logout como ya existe; lectura o mutación pendiente comprueba misma generación/identidad, incluso si vuelve a entrar la misma cuenta (evitar ABA). Si cambió antes del commit: UNAUTHENTICATED y **ninguna escritura**. Si commit ocurrió antes del logout, el cambio ya confirmado permanece en memoria; respuesta tardía no repuebla UI.
7. Commit síncrono tras espera 300–600ms y verificación; dos altas iguales: una gana, otra CONFLICT, sin cuenta/perfil huérfanos. Dos cambios de estado no hacen doble toggle: destino explícito+expectedActive, no reintento automático.
8. UI usa secuencia de petición por búsqueda/ID, invalida al desmontar/cambiar sesión; descarta éxito **y error** antiguo. No cancelar solo render mientras repos escribe tras logout. Deshabilitar doble submit; navegar solo tras éxito vigente. Sin caché global privada fuera del store y sin suscripción nueva obligatoria a DI.

## 7. Rutas React y pantallas propuestas

Rutas protegidas propuestas, pendientes de integración por Navegación, sin modificar sus archivos:

| Familia UI | Permisos / referencia |
|---|---|
| `/pacientes`, `/pacientes/nuevo`, `/pacientes/:id`, `/pacientes/:id/editar`, `/pacientes/:id/desactivar` | Lista A/R/F; alta/edición A/R; detalle A/R/F relacionado/P propio; baja A. P accede desde «Mi expediente» resolviendo session.user.patientId, no lista general |
| `/fisioterapeutas`, `/fisioterapeutas/nuevo`, `/fisioterapeutas/:id`, `/fisioterapeutas/:id/editar` | Directorio/detalle cuatro roles con filtros §5; alta/edición A/R; estado acción contextual solo A |
| `/servicios`, `/servicios/nuevo`, `/servicios/:id`, `/servicios/:id/editar` | Lectura cuatro roles con filtro activos; escribir solo A; estado en formulario |

Se elige nomenclatura `fisioterapeutas`, no el candidato antiguo `/profesionales`; no requiere alias salvo decisión Navegación. Registrar `/nuevo` antes de `/:id`. Anónimo→login; rol denegado→acceso-denegado; ID no visible/no existente→estado no encontrado sin datos. Guardas UI solo UX.

**Servicio no tiene detalle Django propio** (`precios/urls.py` solo lista/registrar/editar). Detalle React solicitado es **presentación de campos existentes** nombre/descripción/precio/duración/activo, derivada de tarjeta/lista y formularios; no incorporar agenda, demanda, cobros, capacidad ni endpoint inventado.

CRUD propondrá exports nombrados `PatientListPage,PatientDetailPage,PatientFormPage,PatientDeactivatePage`, `PhysiotherapistListPage,PhysiotherapistDetailPage,PhysiotherapistFormPage`, `ServiceListPage,ServiceDetailPage,ServiceFormPage` bajo su territorio `features/masters/**`; formularios `mode='create'|'edit'`, id desde params. Orquestador/Navegación ratifican antes de consumir. Los permisos R de gestión profesional en las rutas de esta sección son referencia H **condicionada a BR**, no habilitación aprobada. Mantener teal/stone/Montserrat, controles y estados UI vigentes. No copiar CDN/Tailwind scripts/tags Django.

Los enlaces H a historial/horarios/reportes no autorizan implementarlos ahora ni abrir backend con datos demo. Si siguen fuera de alcance: mostrar pendiente sin enlace falso. Template eliminar se traduce siempre como **desactivar**, nunca DELETE.

## 8. Registro histórico de decisiones solicitadas (RESUELTAS por enmienda vigente)

| ID | Decisión / responsable | Bloquea exactamente | No bloquea |
|---|---|---|---|
| B1 | Usuario/negocio: política expresa clínica A; no resolver como «admin ve todo» | Leer/escribir antecedentes A; acceso clínico histórico A fuera de alcance | Datos generales A/R, listados, F/P autorizados por propiedad, servicios/estados |
| BR | Usuario/negocio: ratificar gestión profesional R y contacto/inactivos asociados, por diferencia código/brief ya señalada | Alta/edición profesional R y su lectura ampliada de gestión mientras no se ratifique | Gestión profesional A; lectura activa F/P; pacientes y servicios según permisos documentados |
| B2 | Orquestador+Autenticación/usuario: réplica fiel JS de common/similarity/Unicode o simulación reducida aprobada y declarada | Guardar altas con cuenta P/F si se promete conservar validación Django | Edición sin contraseñas, consulta, estados, servicios; tablas ya verificadas |
| B3 | Usuario+Autenticación: aprobar alta mock sin acceso nuevo/entrega o definir nuevo flujo de credenciales | Finalización completa y mensaje de entrega/activación de altas P/F | Preparar campos/general, consultas, ediciones, estados, servicios |
| B4 | Usuario/Orquestador: resolver form correo F320 vs User254; recomendar alinear254 explícitamente, sin afirmar fuente uniforme | Tratar como válidos/guardar correos F de longitud255–320; fijar esquema definitivo de ese máximo | Ediciones/altas con correo<=254 salvo B2/B3; resto de campos/operaciones |
| R1 | Orquestador: revisar y aprobar contrato técnico P (DTO/rutas/exports/memoria/mensajes/puertos) y territorios futuros | Inicio de cualquier implementación por encargo actual exclusivamente documental | Investigación/documentación; no es falta global de reglas de negocio |
| FUT | Usuario designa backend y API real; Integrador sin traspaso HTTP | Conexión real, activación/entrega real, seguridad servidor | Mock aprobado por operaciones suficientemente definidas |

**No nuevos bloqueos:** duración ServicioForm opcional queda resuelta por encargo; ausencia de teléfono regex/máximo de descripción se conserva; falta de detalle Django servicios no impide presentación React solicitada una vez aprobado contrato técnico. Horarios y discrepancia de cobertura de duración quedan fuera del alcance, no bloquean maestros ni estados que solo consultan citas. Gestión profesional R sigue como referencia H pendiente BR, sin inventar una variante reducida para ese rol.

Recomendación de aprobación incremental: servicios completos; pacientes listados/búsqueda/detalles generales, edición general A/R y baja A; profesionales gestión general A/estado A y lectura activa F/P. Dejar antecedentes A, gestión profesional R y guardar altas con cuenta deshabilitados con motivo hasta B1/BR/B2/B3. B4 requiere fijar rango antes del esquema final de correo F; no invalida todo módulo. Variante parcial explícita por ratificar, no restricción nueva impuesta.

### Preguntas mínimas originales — YA RESPONDIDAS, no volver a bloquear

1. **Permisos pendientes:** ¿autoriza A a leer/editar antecedentes médicos en estos maestros y ratifica que R pueda gestionar profesionales, consultar inactivos y ver su contacto como en Django? Si no, indicar la política exacta por campo/operación; no se asume acceso clínico global.
2. **Altas mock:** ¿aprueba replicar fielmente los cuatro validadores Django con lógica/datos estáticos verificables sin nuevas dependencias, descartar claves y no crear acceso nuevo ni enviar credenciales, con aviso visible? Si prefiere validación reducida o cuentas utilizables, debe definir esa alternativa antes de guardar altas.
3. **Correo profesional:** ¿aprobar alinear su máximo a254 del modelo User, documentando la diferencia frente al formulario heredado320?

Orquestación puede aprobar simultáneamente el contrato técnico y la porción segura anterior sin esperar decisiones de API real. Las preguntas no presentan una autorización ya concedida.

## 9. Aceptación posterior propuesta, no ejecutada

- Node tests sin dependencias: cada campo requerido/opcional/límite, Unicode/NUL/trim, duplicados globales/caja/exclusión actual, fecha inválida/futura, precio límites y precisión, duración vacío alta/edición y fracciones.
- Cuatro roles por cada caso de uso, recursos propios/ajenos/inactivos, contacto profesional minimizado, antecedentes no incluidos en DTO R/A pendiente ni alterados por omisión/payload malicioso.
- Bajas: EN_PROCESO pasado/hoy/futuro; PROGRAMADA/CONFIRMADA hoy con hora pasada, mañana, ayer; cancelada/finalizada; atomicidad tres activos; no borrado/reactivación P; reactivación F permitida A.
- Store único con dashboard/IDs, aislamiento factory, logout/recarga, duplicados concurrentes, expectedActive, cambio de sesión mismo usuario, mutación/error/lectura obsoletos; ningún commit tras invalidación.
- QA navegador: carga/vacío/error/reintento, doble envío, cancelar sin guardar, rutas directas, búsquedas rápidas y desmontaje, móvil/teclado/foco/errores asociados. Build y tests ejecutados solo en fase autorizada y registrados por su dueño.

**Estado de la propuesta inicial:** fue publicada antes de código; implementación de capas autorizada posteriormente por enmienda vigente. Estado y pruebas de la implementación actual en `docs/reportes/02-maestros.md`. No confundir esta evidencia histórica con un bloqueo actual.
