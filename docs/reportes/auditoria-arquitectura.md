# Auditoría nueva de arquitectura — Fisio-Citas

Fecha: 2026-12-04. Responsable: 02-arquitecto. Estado original: inspección estática; implementación bloqueada. Véase actualización de autorización al final.

## Alcance y evidencia

Se leyeron íntegros `AGENTS.md` y `agents/frontend/02-arquitecto.md`, además del brief, inventario de formularios, estado inicial, evidencia QA y código señalado abajo. Esta entrega escribe exclusivamente este informe: no crea React, instala paquetes, ejecuta Django/tests, consulta `.env` o bases de datos ni modifica templates, migraciones o backend.

Las auditorías anteriores solicitadas no se localizaron entre los documentos inventariados mediante `docs/**/*`. Este documento es trabajo nuevo, **no una auditoría recuperada**. La evidencia histórica localizada es `docs/qa/validacion-local.md:5-20`: registra 483 tests OK en Linux el 2026-12-03 y declara que React no estaba generado. No es una ejecución actual, evidencia Windows ni certificación de una SPA.

En esta inspección no apareció `package.json` mediante `**/package.json`; la raíz contiene aplicaciones Django y `templates/`, no `frontend/`. `docs/coordinacion/ESTADO_INICIAL.md:3-10` confirma el origen y estado del paquete. No se deduce de ello que existan entregas React previas recuperables.

## Hallazgos verificables

| ID | Hallazgo y evidencia | Consecuencia |
| --- | --- | --- |
| ARQ-01 | `docs/brief.md:3,67-71,97-105` sigue siendo planificación con condiciones pendientes; `docs/formularios-por-definir.md:9,15,23-29` contiene reglas por determinar y numerosos formularios sin tabla. | No iniciar implementación ni convertir inferencias en validaciones aprobadas. |
| ARQ-02 | `config/urls.py:7-136` monta módulos Django; las operaciones de citas en `citas/views.py` usan `render`, formularios, mensajes y redirecciones. | No tratar las rutas HTML como CRUD REST ni consumir HTML como DTO JSON. |
| ARQ-03 | **Sí hay dos lecturas JSON existentes**: `citas/urls.py:33-49` monta eventos de calendario y horarios JSON; implementaciones en `citas/calendario_views.py:21-146` y `citas/disponibilidad_views.py:299-432`. | No afirmar que no hay ningún endpoint JSON. Tampoco equivalen a una API completa para un frontend independiente. |
| ARQ-04 | `citas/urls.py:39-48` apunta a `disponibilidad_views`, no a la función homónima antigua de `citas/views.py:858-1048`, que todavía calcula bloques fijos de 60 minutos. | Seguir el cableado URL real; no copiar la función antigua ni reportar su cálculo como comportamiento de la ruta activa. No eliminarla en esta tarea. |
| ARQ-05 | `usuarios/models.py:7-11` define cuatro roles exactos; `usuarios/decorators.py:23-85` contempla actividad, perfil y excepción para superusuario activo. | No reducir a ADMIN/USER ni inventar un quinto rol SUPERADMIN. La semántica de sesión API debe aprobarse expresamente. |
| ARQ-06 | `citas/forms.py:77-107,134-269` y `citas/disponibilidad_views.py:45-177` preservan duración variable, jornada y solapamiento real. | El frontend debe mostrar resultados del servidor, no sustituirlos con una agenda de duración fija. |
| ARQ-07 | `citas/models.py:127-138` impone unicidad del mismo inicio por profesional para no canceladas; formularios comprueban solapamiento y algunas vistas usan transacciones/bloqueos. | No afirmar que esa restricción SQL impide por sí sola todo solapamiento concurrente con inicios distintos; garantía futura a confirmar por responsable backend, sin cambiar Django aquí. |
| ARQ-08 | `docs/brief.md:4` nombra `Actividad_03_Caso_de_estudio_PRESENTADO.pdf`, mientras el archivo inventariado y `AGENTS.md:47` señalan `docs/referencias/Actividad_03_Presentada.pdf`. | Registrar discrepancia documental; no afirmar haber contrastado el PDF en esta auditoría. |

### JSON real encontrado: alcance limitado, no contrato nuevo aprobado

- `GET /citas/horarios/api/`: parámetros `servicio`, `fisioterapeuta`, `fecha`. Devuelve `ok`, nombres de servicio/profesional, fecha, `duracion_minutos`, `horarios[{hora,hora_fin,disponible}]`, `hay_disponibles`; errores de entrada 400 y recursos no disponibles 404 (`disponibilidad_views.py:313-432`). Exige sesión y roles de agendar.
- `GET /citas/calendario/eventos/`: parámetros `start`, `end`; intervalo válido de hasta 62 días, fin exclusivo. Devuelve lista de eventos filtrados por usuario, inicio/fin locales, URL HTML y `extendedProps`; entrada inválida 400 (`calendario_views.py:28-66,106-146`).
- Ambos usan `login_required`: una sesión ausente puede producir redirección HTML, no el futuro error JSON uniforme. No se verificó ejecución HTTP, cookies entre orígenes, CSRF, CORS ni una configuración real de despliegue.
- No se confirmó un contrato completo de sesión/perfil, altas, cambios, cancelaciones, atención clínica y demás módulos para SPA. Estos endpoints parciales no desbloquean por sí solos React.

## Invariantes que deben preservarse

### Roles y alcance

Mantener `ADMINISTRADOR`, `RECEPCIONISTA`, `FISIOTERAPEUTA`, `PACIENTE` sin traducciones técnicas silenciosas. En citas, administración/recepción consultan todas; profesional y paciente solo las propias (`citas/views.py:117-146`). Agendan administración, recepción y paciente; el servidor fija el paciente autenticado y no acepta reservar a nombre ajeno (`:30-39,153-182,335-340`). Confirmar corresponde a gestión (`:737-742`).

La recepción no obtiene facultades clínicas por ver una cita. El brief exige autorización por rol **y propiedad** del recurso en servidor (`docs/brief.md:16-21`); menús y guards React son complementarios. Existe además una decisión pendiente: el código permite administración en determinadas operaciones clínicas (`consultas/views.py:164,302,364,386`), mientras el brief exige política expresa para ese acceso. Conservar referencia actual y elevar la política, no ampliarla ni restringirla unilateralmente.

### Citas y atención

1. Conservar los cinco estados exactos de `citas/models.py:31-36`.
2. Duración entera entre 15 y 480 minutos; la cita guarda una instantánea propia (`precios/models.py:28-33`, `citas/models.py:66-84`).
3. Alta copia duración del servicio; edición conserva duración si no cambia servicio y la reemplaza si cambia (`citas/forms.py:77-107,273-299`). No recalcular citas antiguas desde el catálogo.
4. Inicio estrictamente futuro para reservar; sesión completa dentro de una jornada activa; inicios cada 60 minutos **relativos al inicio de la jornada**, aunque la duración sea variable (`citas/forms.py:145-217`). No introducir una cuadrícula de 15 minutos por inferencia.
5. Solapamiento si `inicio < fin_ocupado` y `inicio_ocupado < fin`; extremos contiguos son compatibles; canceladas no ocupan intervalo; edición excluye su propia cita (`citas/forms.py:219-269`). Disponibilidad activa aplica duración real y evita horas duplicadas (`disponibilidad_views.py:64-175`).
6. Solo PROGRAMADA/CONFIRMADA admiten edición/cancelación. Cambiar profesional, fecha, hora o servicio devuelve a PROGRAMADA; cambiar servicio actualiza estimación (`citas/views.py:473-531,630-675`). Cancelar registra motivo, no borra la cita; comentarios de cancelación actualmente se recortan a 500 caracteres (`:646-666`), sin generalizar ese límite a otros formularios.
7. Confirmación solo PROGRAMADA y futura (`citas/views.py:767-798`). Inicio clínico requiere CONFIRMADA y no adelantarse a la hora (`consultas/views.py:118-138`).
8. Finalizar requiere EN_PROCESO y valoración/diagnóstico no vacíos; se revalida bajo bloqueo y se guardan costo final y FINALIZADA (`consultas/views.py:387-528`).
9. Calificar solo cita propia FINALIZADA, una vez; puntuación 1–5 (`calificaciones/views.py:18-78`, `calificaciones/forms.py:8-26,59-66`). No entregar esas operaciones como CRUD genérico indiscriminado.

Los importes de ejemplo del brief no deben sustituir el catálogo real; ni la UI ni un mock son autoridad definitiva sobre disponibilidad, permisos, precios finales o concurrencia.

## Arquitectura independiente propuesta — NO creada ni aprobada

Todo el nuevo frontend viviría en `frontend/`, con su propio manifiesto, configuración, lockfile y salida `dist/`. No sustituir `templates/`, `config/urls.py`, scripts de Django ni archivos de dependencias Python.

```text
frontend/
  package.json
  index.html
  [configuración Vite/Tailwind según versiones aprobadas]
  src/
    domain/
      entities/       # entidades y cuatro roles
      schemas/        # reglas/metadatos derivados de tablas aprobadas
    application/
      ports/          # contratos de repositorios
      use-cases/      # operaciones explícitas, no acceso HTTP
    infrastructure/
      mock/           # datos ficticios y latencia 300–600 ms
      http/           # futuro cliente/adaptadores; no endpoints inventados
    di/               # selección única mock/api
    shared/           # propietario por asignar
    ui/
      components/    # UI, solo tras asignación
      pages/         # agentes funcionales, no Arquitecto
      layouts/       # Navegación
      routes/        # Navegación
    main.jsx
```

Stack obligatorio: React, Vite, Tailwind CSS, React Router, Animate.css, Montserrat y Google Material Icons. Sin añadir Axios, Zod, Redux, librerías de calendarios, gráficos, componentes o pruebas por iniciativa propia. Usar `fetch` nativo y validadores propios del dominio cuando se autorice; formato de contratos mediante documentación/JSDoc sin imponer TypeScript ni instalarlo sin acuerdo. Las herramientas de configuración necesarias deberán quedar enumeradas y aprobadas según la versión del stack, no instalarse ahora.

Dependencias dirigidas hacia dentro: UI e infraestructura → aplicación → dominio. Dominio no importa React, HTTP ni Tailwind. Diferenciar DTO de servidor, entidad de dominio y modelo de vista. Normalizar antes de validar (obligatoriedad, tipo, rango, formato, negocio), sin convertir fechas locales en UTC inadvertidamente; importes decimales como representación exacta acordada, no aritmética monetaria binaria.

El Arquitecto conservaría `frontend/src/domain/`, `application/`, `infrastructure/`, `di/` y esqueleto técnico. `ui/` se prepara vacío antes de entregarlo a sus propietarios; no construir componentes de negocio en esta fase. El Orquestador debe adaptar y registrar los territorios bajo `frontend/`, asignar `shared/` y transferir explícitamente `frontend/src/infrastructure/http/` al Integrador API antes de su trabajo. Esta propuesta no efectúa ningún traspaso.

## Contratos candidatos — NO confirmados, NO implementados

Los nombres siguientes son puertos de aplicación propuestos, no rutas disponibles ni contratos consumibles publicados. Entradas, identificadores, paginación y errores requieren aprobación.

| Puerto/caso de uso candidato | Entrada propuesta | Salida propuesta | Fallos a acordar |
| --- | --- | --- | --- |
| Sesión: consultar/iniciar/cerrar | credenciales solo al iniciar; sin persistirlas | usuario, rol, referencias propias y actividad; o sesión ausente | credenciales, sesión vencida, cuenta inactiva, permisos |
| ConsultarDisponibilidad | servicioId, fisioterapeutaId, fecha local | duración y bloques con inicio/fin/disponibilidad | formato, catálogo inactivo, fecha pasada |
| ListarCitas / ObtenerCita | filtros aprobados / citaId | datos autorizados, estado, duración reservada, costos | sesión, permiso/propiedad, no encontrado |
| AgendarCita | selecciones aprobadas, fecha/hora, observaciones; pacienteId solo en gestión | cita PROGRAMADA | validación, conflicto, paciente ajeno |
| ReprogramarCita | citaId y cambios permitidos, sin cambiar paciente | cita y eventual reconfirmación | estado no editable, conflicto, permiso |
| ConfirmarCita / CancelarCita | citaId / citaId, motivo válido y detalle | cita con nuevo estado | estado/transición, permiso, validación |
| Iniciar / FinalizarConsulta | citaId / consultaId y datos de cierre aprobados | consulta/cita autorizadas | anticipación, estado, valoración incompleta, acceso clínico |

Un error de aplicación candidato distinguiría validación por campo, sesión, prohibición, recurso ausente, conflicto y transporte. No se atribuyen esos nombres, códigos HTTP ni un sobre uniforme al Django actual. Pendientes aparte: contratos de catálogos, perfiles y módulos clínicos restantes según tablas aprobadas. No se proponen aquí endpoints REST ficticios: la convención/versionado deberán acordarse con el responsable backend.

DI tendría una única selección explícita `mock`/`api`; nunca fallback silencioso a mocks ante errores reales. La modalidad API solo se habilitaría al existir contratos suficientes. Los mocks usarían 5–10 registros ficticios por entidad aprobada, sin nombres ni historias clínicas del equipo; preferir memoria y no persistir datos clínicos/tokens en localStorage.

## Bloqueos y decisiones del usuario/Orquestador

1. **Obligatorio antes de React:** decidir cómo se expondrá Django como API real y nombrar responsable backend; los nueve perfiles actuales son frontend. Acordar además si se autoriza una fase mock mientras esa API se construye. No asignar al Integrador API implementación de backend.
2. Aprobar brief y tablas completas de formularios, incluida semántica de paciente según rol, reglas clínicas, límites, mensajes y política de acceso administrativo clínico.
3. Acordar contrato de autenticación/sesión (cookies/CSRF u otra estrategia), origen de SPA, política entre orígenes, zona horaria y formato monetario; no resolverlo copiando `.env`.
4. Publicar matriz funcional → pantalla/template → rol/propiedad → responsable → prueba y contratos versionados antes del trabajo paralelo.
5. Confirmar quién entrega componentes/páginas si el alcance sigue siendo solo Arquitectura, Navegación y API: ninguno de esos tres debe apropiarse de componentes UI o pantallas de otros agentes. Una estructura vacía no es una aplicación funcional terminada.

## Secuencia posterior, solo tras autorización

1. Resolver bloqueos y registrar propietarios. Conservar Django, BD, templates y suites originales sin edición.
2. Aprobar contratos en `docs/contratos/arquitectura/`; publicar esquemas únicos por formulario, DTOs, casos de uso y matriz de transiciones.
3. Inicializar únicamente `frontend/` con el stack aprobado; instalar allí, sin modificar raíz ni backend. Crear capas y DI; añadir mocks identificados como simulación.
4. UI entrega componentes accesibles y estados de carga/vacío/error; funcionalidades entregan páginas por contratos. Arquitectura no los suplanta.
5. Navegación integra rutas/layouts y acceso por cuatro roles, sin cambiar lógica funcional; API recibe territorio HTTP solo mediante traspaso registrado y conecta únicamente operaciones confirmadas.
6. Ejecutar `npm run build` con directorio de trabajo `frontend/`; registrar comando, versión de herramientas, resultado y advertencias reales. Hoy **no ejecutado**, no hay compilación que declarar aprobada.
7. QA autorizado valida frontend, sesión, propiedad y agenda con datos ficticios; después repite suite Django en entorno de prueba aislado para comparación. No ejecutar migraciones contra BD clínica ni considerar que compilar React sustituye esas pruebas.

## Preservación de la evidencia de 483 tests

El objetivo es mantener intacta la suite, no reconstruirla ni asumir que todos sus escenarios están ya probados en React. Se inventariaron 17 archivos `test*.py` de las aplicaciones sin ejecutarlos. Evidencias específicas para la futura regresión:

- `citas/test_disponibilidad_variable.py:15-211`: jornadas de 90 minutos, fin de sesión de 45 minutos, bloqueo por duración real, copia y conservación/cambio de duración.
- `citas/test_calendario.py`, `citas/test_agenda_integrada.py`, `citas/tests.py`: conservar como base para agenda y permisos; no se declara cobertura exhaustiva mediante sus nombres.
- `usuarios/test_navegacion.py:8-84`: enlaces reales de registro/recuperación, apertura y mensajes de validación; evitar `href="#"` en la futura navegación.
- Suites existentes de usuarios, pacientes, profesionales, precios, consultas, tratamientos, progreso, recetas, notificaciones, calificaciones, reportes y administración: no alteradas por esta auditoría.

### Verificación reproducible de esta entrega

Repetir lecturas de las rutas y rangos citados con herramientas de archivos; listar `docs/**/*`, `**/package.json` y `**/test*.py`, excluyendo contenido de `.env` y BD. No importar Django para esta revisión estática. El único entregable de este agente es `docs/reportes/auditoria-arquitectura.md`.

**Resultado:** auditoría documental/estática entregada; contratos candidatos propuestos, ninguno confirmado o consumido como API nueva; React, componentes, DI, mocks, integración y build pendientes de autorización y definición suficiente. Las 483 pruebas siguen siendo evidencia histórica Linux, no resultado de esta sesión.

## Actualización posterior: autorización limitada «Mocks primero»

El usuario aprobó después de esta auditoría crear estructura independiente y componentes compartidos en `frontend/`, sin formularios de negocio, pacientes ni sesión falsa. La falta de tablas completas sigue bloqueando esos formularios, no el catálogo técnico autorizado. API real sigue pendiente de responsable backend antes de integración.

Se publicó primero `docs/coordinacion/contrato-frontend.md` con exports y territorios exclusivos. La implementación técnica y verificaciones posteriores se documentan separadamente en `docs/reportes/implementacion-arquitectura.md`; no convierten las observaciones estáticas anteriores ni las 483 pruebas históricas en pruebas nuevas ejecutadas. Skill visual `ui-ux-pro-max` no disponible y no utilizado.
