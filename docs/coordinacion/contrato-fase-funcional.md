# Contrato frontend — fase funcional mock v1

Publicado antes de código el 2026-12-04 por Arquitectura. Encargo del Orquestador: usuario autoriza login simulado de cuatro roles, cuatro paneles, sidebar y rutas protegidas, responsive, validación y estados. Sustituye las restricciones de sesión/páginas de la fase técnica anterior **solo para este alcance**. Sin formularios de negocio, API, red de datos, Django, BD, migraciones ni cambios en templates. Teal/stone, Montserrat y stack existente conservados.

## Fuentes verificadas

PDF real `docs/referencias/Actividad_03_Presentada.pdf` leído (23 páginas; acceso p.4; roles/propiedad pp.7–11). El nombre del PDF en el encabezado del brief es discrepante. Login original `docs/referencias/templates_originales/usuarios/login.html:85–113`; vista `usuarios/views.py:65–112`: username trim, password literal, mensaje genérico. No hay mínimo de ocho para **iniciar** sesión. Métricas contrastadas con cuatro templates originales dashboard y `usuarios/views.py:692–931`. Nunca copiar datos personales del PDF ni fixtures originales.

## Formulario único: LOGIN

| Campo | Etiqueta | Control/tipo | Obligatorio | Mínimo | Máximo | Formato/regla | Placeholder | Ayuda visible | Errores |
|---|---|---|---|---|---|---|---|---|---|
| username | Usuario | text/string; autocomplete=username | sí | no adicional; no vacío tras trim | 150 caracteres (template) | trim; sensible a mayúsculas; sin regex nueva | Ingresa tu usuario | Usa una cuenta de demostración pública. | required: Ingresa tu usuario.; type: El usuario debe ser texto.; max: Usa como máximo 150 caracteres. |
| password | Contraseña | password/string; autocomplete=current-password | sí | no adicional; cadena no vacía | sin límite nuevo (null) | **no trim**, no composición ni min8 de registro | Ingresa tu contraseña | Contraseña de demostración; no uses credenciales reales. | required: Ingresa tu contraseña.; type: La contraseña debe ser texto. |

Export `LOGIN_SCHEMA` (array congelado, propiedades name,label,control,required,min,max,pattern,rule,placeholder,helperText,errorMessages,autocomplete) y `validateLogin(input)` desde `src/domain/schemas/login.js`. Retorna `{valid,values:{username,password},errors:{[campo]:mensaje}}`; no muta input. Primer error por campo: normalización → required → tipo → longitud. Password de espacios no vacío pasa validación y falla credenciales (preserva Django).

## Sesión pública y errores

Roles exactos de `domain/roles.js`: ADMINISTRADOR, RECEPCIONISTA, FISIOTERAPEUTA, PACIENTE.

`Session = {user:{id,username,displayName,role,patientId,physiotherapistId},mode:'mock'}`. IDs string, referencias no aplicables null. Sin token, password ni datos clínicos. Solo memoria; **recargar página cierra sesión**; no localStorage/sessionStorage/cookies. `getSession` devuelve snapshot o null.

Credenciales **públicas y ficticias**, disponibles como `DEMO_ACCOUNTS` desde `src/infrastructure/mock/fixtures.js` (solo el login puede usarlas para ayuda):

| username | password | user.id | role | patientId | physiotherapistId |
|---|---|---|---|---|---|
| admin.demo | Demo123! | demo-admin | ADMINISTRADOR | null | null |
| recepcion.demo | Demo123! | demo-reception | RECEPCIONISTA | null | null |
| fisio.demo | Demo123! | demo-physio | FISIOTERAPEUTA | patient no: null | physio-1 |
| paciente.demo | Demo123! | demo-patient | PACIENTE | patient-1 | null |

Errores lanzados `AppError` (`domain/errors.js`) con `code,message,fieldErrors` (objeto vacío por defecto). Códigos `VALIDATION_ERROR`, `INVALID_CREDENTIALS`, `UNAUTHENTICATED`, `FORBIDDEN`, `MOCK_ERROR`. Fallo de login siempre genérico: «Usuario o contraseña incorrectos, o cuenta no disponible.» Nunca eco de password.

## Casos de uso y DI

**Import estable único de pantallas:** `import { services } from '../../di/container.js'` (ajustar relativo). Objeto singleton:

| Método async | Entrada | Retorno | Errores |
|---|---|---|---|
| services.login | `{username,password}` | Session | VALIDATION_ERROR con fieldErrors; INVALID_CREDENTIALS |
| services.logout | ninguna | null | ninguno |
| services.getSession | ninguna | Session o null | ninguno |
| services.getDashboard | `{scenario='default'}` opcional | Dashboard | UNAUTHENTICATED; VALIDATION_ERROR escenario desconocido; MOCK_ERROR |

El caso de uso toma identidad exclusivamente de repositorio de sesión, **no** de parámetros de UI. Autenticación publica su estado React después de login/logout; getSession permite bootstrap. No suscripciones en DI. Cambio de cuenta/logout durante carga dashboard rechaza UNAUTHENTICATED (sin respuesta obsoleta).

`createServices({latency=400,sleep,fixtures})` también exportado por DI para pruebas aisladas; latency solo 300–600; sleep inyectable de pruebas. Sin modo API funcional ni fallback; selección explícita mock. Puertos JSDoc `application/ports/repositories.js`: SessionRepository `{login(credentials),logout(),getSession()}`; DashboardRepository `{getSnapshot(scenario)}`. Login/logout/snapshot mock esperan latencia fija; getSession lectura inmediata async. Snapshot es copia ficticia de catálogos/agenda sin notas clínicas. Casos de uso en `application/use-cases/create-services.js` dependen solo de puertos y dominio.

## Dashboard (modelo de vista común)

`{role,mode:'mock',referenceDate:'2026-12-04',referenceTime:'09:00',metrics:[{id,label,value,format:'number'|'currency',helperText}],appointments:[Appointment],nextAppointment:Appointment|null,scenario}`.

`Appointment={id,patientId,patientName,physiotherapistId,physiotherapistName,date:'YYYY-MM-DD',time:'HH:mm',status,serviceName,estimatedCostCents,createdOrder}`. Cinco estados exactos del brief. Sin diagnóstico/contacto. Importes enteros centavos; métricas currency contienen centavos MXN (UI divide entre 100). Fecha/hora **de demostración fija**, visible como tal, no reloj real ni UTC.

Solo mostrar métricas devueltas, no inventar gráficos, tendencias o porcentajes:

| Rol | metrics.id → label y derivación | appointments | nextAppointment |
|---|---|---|---|
| ADMINISTRADOR | total_pacientes → Pacientes: catálogo count; total_fisioterapeutas → Fisioterapeutas: catálogo count; citas_hoy → Citas de hoy: fecha referencia excluye CANCELADA; ingreso_estimado → Proyección estimada: suma centavos de futuras PROGRAMADA/CONFIRMADA | últimas 10 por createdOrder descendente | null |
| RECEPCIONISTA | citas_hoy; total_pacientes; citas_pendientes → Citas pendientes: futuras PROGRAMADA/CONFIRMADA | hoy no canceladas, hora asc | null |
| FISIOTERAPEUTA | citas_hoy propias; pacientes_atendidos → Pacientes atendidos: pacientes distintos con propias FINALIZADA; citas_pendientes propias | hoy propias no canceladas, hora asc | primera futura propia |
| PACIENTE | citas_pendientes propias; citas_completadas → Citas completadas: propias FINALIZADA count | futuras propias orden fecha/hora | primera futura propia |

Futura = fecha/hora >= referencia y estado PROGRAMADA/CONFIRMADA, igual helper Django. Propiedad se filtra antes de cualquier agregado y lista para F/P. Proyección no son pagos cobrados. Catálogos 5 pacientes/5 profesionales y 10 citas ficticias. Escenarios deterministas por `getDashboard({scenario})`: default normal; empty catálogos/citas vacíos, métricas 0, arrays [], next null; error lanza MOCK_ERROR. UI puede incluir selector «Escenario de demostración» y reintento, nunca una API fake.

## Exports, páginas y rutas por propietario

| Propietario | Archivos/exports y consumo acordado |
|---|---|
| 02 Arquitectura | domain/**, application/**, infrastructure/**, di/**, tests/architecture*.test.js, README.md; este contrato y docs/reportes/02-fase-funcional.md. Sin App/main/package. |
| 03 UI | shared/ui/** y styles.css; componentes reutilizables y estilo teal/stone. Contratos visuales por su informe, no modifica lógica ni DI. |
| 04 Autenticación | `src/features/auth/AuthProvider.jsx`: exports `AuthProvider`, `useAuth`; useAuth → `{session,loading,login(credentials),logout()}` con login retorna Session/logout null, errores propagados; bootstrap getSession. `src/features/auth/LoginPage.jsx`: export `LoginPage`, sin props obligatorias, usa LOGIN_SCHEMA/validateLogin y useAuth. |
| 05 Dashboard | `src/features/dashboard/DashboardPage.jsx`: export `DashboardPage`, sin props obligatorias; usa useAuth y services.getDashboard; decide variante por session.user.role, carga/vacío/error y descarta respuestas obsoletas. |
| 07 Navegación | App por traspaso Orquestador; src/features/navigation/**; integra AuthProvider dentro BrowserRouter existente (no duplicar router). Rutas abajo. No lógica interna de páginas ajenas. |
| 06 CRUD | documentación únicamente, ningún formulario de negocio. |
| 08 QA | pruebas visuales/funcionales asignadas por Orquestador; no suites Django. |
| 09 API | documentación de pendiente, sin HTTP ni transferencia de infrastructure/http. |

Rutas React de esta etapa: `/login` pública (autenticado → panel propio), `/` → panel propio o login; `/panel/administrador`, `/panel/recepcionista`, `/panel/fisioterapeuta`, `/panel/paciente` cada una solo su rol y DashboardPage. Autenticado a panel ajeno → `/acceso-denegado`; anónimo a protegida → `/login`. `/acceso-denegado` y `*` estados con salida útil. `/componentes` catálogo técnico existente si Navegación lo conserva, sin negocio. Sidebar enlaza panel propio y catálogo técnico; otras capacidades solo texto «Pendiente», sin links falsos. Logout acción, no URL de mutación. No recuperación/registro simulados.

Guardas mock solo UX, **no seguridad real**. Servidor futuro debe aplicar rol y propiedad.

## Aceptación

Pruebas node:test/assert sin dependencias: esquema, cuatro login, credenciales inválidas, logout/recarga, identidad/propiedad, métricas derivadas, empty/error y aislamiento. Build posterior de integración no certifica Django ni API. Comandos efectivamente ejecutados y resultados se registrarán en reporte. No instalar dependencias.
