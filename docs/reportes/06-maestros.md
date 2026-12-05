# Reporte 06 — verificación previa de maestros

Fecha: 2026-12-04. Estado actual: **implementación autorizada entregada; pendiente QA interactiva**. La sección previa inferior se conserva como evidencia histórica, no como bloqueo vigente.

## Entrega funcional posterior a aprobación

Se consumieron completos AGENTS/perfil06, contrato maestro con enmienda vigente, plan maestros actualizado y `docs/contratos/ui/maestros.md`. Se reutiliza la inspección trazable de los 17 HTML ya leídos; no se modifican originales. Precedencia: decisiones explícitas posteriores, no política histórica Django.

### Archivos nuevos y territorio

- `frontend/src/features/masters/MasterPages.jsx`: listas/búsquedas, detalles, altas/ediciones generales, confirmación baja paciente y cambio de estado profesional, jornadas activas de referencia.
- `index.js`: barrel de once exports nombrados.
- `presentation.js`: configuración de presentación, proyección allowlist de formularios, mapeo schema→FormField y formato monetario.
- `masters.css`: clases masters-* responsive, tablas con desplazamiento contenido, foco y formularios semánticos.
- `presentation.test.js`: cinco pruebas Node de presentación.
- `ssr-check.mjs`: compilación Vite SSR y render inicial de once páginas sin sesión.
- Este reporte y nota de precedencia en la verificación propia.

No se editaron App/rutas, UI compartida, estilos globales, autenticación, dashboard, DI, esquemas, casos de uso, fixtures ni repositorios. No se añadieron stubs ni dependencias.

### Exports estables para Navegación

Desde `features/masters/index.js`: `PatientListPage`, `PatientDetailPage`, `PatientFormPage`, `PatientDeactivatePage`, `PhysiotherapistListPage`, `PhysiotherapistDetailPage`, `PhysiotherapistFormPage`, `PhysiotherapistSchedulePage`, `ServiceListPage`, `ServiceDetailPage`, `ServiceFormPage`.

Formularios reciben `mode="create"|"edit"` (default create); ID por useParams. Destinos `/pacientes`, `/fisioterapeutas`, `/servicios`, `/:id`, `/nuevo`, `/:id/editar`; paciente `/:id/desactivar`; profesional `/:id/horarios`. R jamás gestiona profesionales; A/R gestionan generales pacientes; solo A servicios/estados. Guards y montaje de rutas pertenecen a Navegación.

### Comportamiento y contratos consumidos

Solo `services` DI para lectura/escritura y schemas/validadores de dominio para campos/reglas; ninguna importación de fixtures/store ni fetch. Validación de UI no sustituye permisos/revalidación del caso de uso. `precio_base` permanece string de entrada, dinero de lectura en centavos y campos checkbox false conservados. Se envían entradas de formulario, no values normalizados de servicio que tienen otro shape.

Antecedentes A/R no aparecen en formularios ni payload; lectura F/P solo cuando el DTO autorizado incluye campo. No historial completo. Contacto profesional solo si viene en DTO minimizado; gestiona únicamente A. Paciente baja sin reactivar/borrar; profesional destino explícito y expectedActive con confirmación/busy; servicio activo solo por formulario. Bajas/conflictos se deciden en casos de uso, no se copian reglas de citas a UI.

Altas muestran el aviso exacto sin nuevo acceso ni envío. Contraseñas nunca se registran o persisten; se limpian del estado al éxito/cancelar, se descarta referencia privada al desmontar y se limpian las copias transitorias del submit al terminar. No afirmación de borrado físico de memoria JS. Errores conservan campos para corrección.

Cada lectura y mutación invalida éxito/error tardíos por identidad/recurso/desmontaje; búsqueda usa el último término enviado. Formulario remonta al cambiar identidad de sesión, incluso mismo user.id. No navega una respuesta obsoleta. Repositorio conserva responsabilidad de evitar commit tras sesión invalidada. Doble submit bloqueado por ref y disabled. Cancelar no guarda.

Loading/vacío/sin coincidencias/error/reintento/forbidden/not-found, resumen de errores enfocable y primer campo, retorno accesible, mensajes de éxito de navegación anunciados/enfocados. Jornadas usan método publicado, sin slots/reservas/gestión, con aviso exacto obligatorio. No enlaces falsos a historial/reportes.

### Verificaciones ejecutadas

Desde `frontend/`:

- `node --test src/features/masters/presentation.test.js`: **5/5 aprobadas** (permisos visuales, mapeo de controles, allowlist sin clínica/IDs, centavos/false, limpieza de claves y errores).
- `node src/features/masters/ssr-check.mjs`: **11/11 exports compilados y renderizados** en estado inicial sin sesión; formularios no muestran inputs password sin autorización. No equivale a una prueba de usuario autenticado/navegador.
- `npm run build`: aprobado; warnings del empaquetador por chunk >500kB y directivas use-client de React Router. No se cambió configuración ajena para silenciarlos.

### Pendientes concretos

QA interactiva de flujos autenticados, teclado/foco real, viewport móvil, búsquedas y cambios rápidos de sesión/ID, conflictos de commit y formularios completos. Las pruebas puras/SSR/build no certifican esos flujos. Navegación debe integrar los once exports con guards del contrato. API real y clínica administrativa continúan fuera de alcance; no nuevo bloqueo esencial detectado para maestros aprobados.

---

## Registro histórico de fase previa (anterior a autorización)

## Cambios exclusivos

- `docs/contratos/crud/verificacion-maestros.md`: trazabilidad de pantallas/enlaces, matriz A/R/F/P, tablas de nueve columnas de pacientes, profesionales, cuenta inicial y servicios; búsqueda, estados, errores y brechas.
- Este reporte. No se modificó ningún otro archivo, template, fuente Django, configuración, dependencia ni React.

## Contratos consumidos y publicación

Leídos íntegros AGENTS/perfil06, brief, plan CRUD, contrato funcional anterior, plan de maestros, contratos UI y fuentes por módulo documentadas en la verificación. El contrato funcional anterior solo ofrece login/dashboard. La nueva fuente única de esquemas/servicios/tablas finales pertenece a Arquitectura en `docs/coordinacion/contrato-modulos-maestros.md`; no se edita ni sustituye.

## Hallazgos y bloqueos específicos

1. **Clínica A:** código permite antecedentes/historial al administrador, pero brief exige política expresa. No ratificado; bloquea esas variantes, no implica eliminar permisos generales.
2. **Profesionales R:** Django concede gestión, contacto e inactivos; brief no confirma esa ampliación. Requiere decisión, no implementar por inferencia.
3. **Altas/credenciales:** falta política de entrega y equivalencia de validadores mock, espacios en claves, límite efectivo email profesional y si nuevas cuentas acceden al login. Configuración declara cuatro validadores sin parámetros; su fuente framework no existe en repositorio inspeccionado. No se certifica mínimo efectivo ni algoritmo ejecutado.
4. **Contrato maestros pendiente:** DTO minimizados por rol, operaciones y errores centralizados, almacén compartido y rutas antes de programar.
5. **Detalle servicio no existe en Django:** es adaptación solicitada nueva usando campos existentes; publicar contrato y evitar enlaces a historial/horarios/reportes no implementados.

Correcciones importantes al plan anterior: tabla profesional completa (siete datos + tres de alta); email profesional sin max explícito; cédula opcional única en formulario, no modelo; profesional sí reactiva, paciente no; bajas usan fecha >= hoy y no comparación de hora; servicios cambian activo por edición. Duración opcional/default 60/conservación edición confirmada por el plan de coordinación actual.

## Verificación efectivamente ejecutada

- Lectura estática de forms/models/views/urls de los tres módulos, modelos/decorador de usuarios y sección de validadores de settings; sin importar Django.
- Lectura de 17 HTML originales del contexto maestros y comparación SHA256 contra templates activos: **17/17 idénticos**.
- Búsqueda de `**/django/contrib/auth/password_validation.py` en repo incluyendo ocultos: sin resultados; no se afirma inspección de dependencias externas.
- `git status --short` inicial: múltiples directorios/documentos frontend ya no rastreados; no se limpiaron ni modificaron archivos ajenos.

No se ejecutaron Django, BD, suites históricas, navegador, build o pruebas funcionales; no se leyeron `.env` ni datos privados. Las pruebas de aceptación del documento son propuestas futuras, no resultados.

## Handoff

Orquestación debe conciliar estos hallazgos con Arquitectura y solicitar decisiones B1–B3; B4–B5 requieren contrato publicado/aceptado. Solo después autorizar implementación completa o alcance parcial explícito. Reusar UX vigente, sin inventar validaciones ni permisos. Ningún bloqueo se considera resuelto por este reporte.
