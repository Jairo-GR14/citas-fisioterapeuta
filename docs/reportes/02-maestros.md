# Arquitectura — revisión documental de maestros

Fecha: 2026-12-04. Propietario: 02-arquitecto. **Solo documentación; espera revisión y autorización del Orquestador.**

## ACTUALIZACIÓN VIGENTE — implementación de capas autorizada y entregada

El usuario resolvió explícitamente clínica A bloqueada, R profesional solo lectura pública de activos, réplica fiel de cuatro validadores/descartar claves/sin nuevo login ni envío, y email profesional254. Orquestación aprobó contrato técnico, rutas/exports y store único. Enmienda del contrato publicada **antes** de implementación y aviso intermedio comunicado; esta sección sustituye el estado documental anterior (conservado abajo como historial).

### Archivos funcionales propios

- `frontend/src/domain/schemas/{master-fields,patients,physiotherapists,services,master-status}.js`: metadatos completos, valores iniciales y validadores únicos, sin clínica en formularios generales.
- `domain/password-policy.js`, `domain/data/{common-passwords,python-unicode}.js`, `domain/data/NOTICE.md`: cuatro validadores, corpus público completo y rangos Unicode Python; procedencia/licencia BSD Django.
- `application/ports/master-repositories.js`, `application/use-cases/create-master-services.js`; composición en `create-services.js` preserva métodos previos y puertos estructurales inyectables.
- `infrastructure/mock/{store,master-repositories}.js`, cambios propios a `fixtures.js` y `repositories.js`: una sola fuente de catálogos/cuentas/jornadas/citas para dashboard y maestros. DI existente compone estas capas sin cambiar exports.
- `frontend/tests/architecture-masters.test.js`, `architecture-masters-password.test.js`, `password-reference.py`, `generate-password-data.py`; `frontend/README.md`.
- Contrato/reporte propios. **No se editaron App/main/features/shared/styles ni archivos de otros propietarios.** No Django, BD, .env, HTTP o nuevas dependencias.

### Contratos implementados

15 métodos maestros en `services`, incluidos `getPhysiotherapistSchedule({id})` con retorno exacto `{items:[{id,dia_semana,hora_inicio,hora_fin,activo}],mode,referenceDate}`. Consultas de jornadas activas únicamente, ninguna escritura/slot/cálculo de disponibilidad.

Pacientes generales A/R, F relacionados/P propio; antecedentes solo F/P autorizados por relación/propiedad, nunca R/A; payload clínico A POLICY_REQUIRED y R FORBIDDEN. Profesionales gestión A; R/P DTO público sin contacto/inactivos, F contacto propio. Servicios lectura activa para no A y escritura solo A. Estado resuelve cuenta/perfil/entidad en store; bajas no destructivas y bloqueo por fecha inclusive hoy; profesional puede reactivar A, paciente no.

Altas generan cuenta/perfil ficticios sin credenciales almacenadas ni login nuevo. Unicidad global email/username (incluye demos/inactivos); cédula no vacía; exclusión propia al editar; dinero entero centavos y duración vacía alta60/edición conserva. Commit síncrono después de espera y comprobación de generación/identidad/actividad; un logout o login incluso misma cuenta invalida escritura pendiente sin commit. Logout conserva catálogos ficticios, recarga/factory nueva resetea.

### Verificaciones ejecutadas

1. `python frontend/tests/generate-password-data.py` desde raíz y `python tests/generate-password-data.py` desde frontend: recurso público **19.640 entradas únicas**, hash gzip `3c1baed62596de36860824eb3f436d5932d37ca8b06e59df78f5a44ec175afe4`, Unicode **16.0.0**. Solo biblioteca estándar; no importa Django.
2. Desde frontend: `node --test --test-timeout=15000 tests/architecture-masters*.test.js` → **28 aprobadas, 0 fallos, 0 canceladas** (25 maestros + 3 contraseña). Incluye permisos cuatro roles, propiedad/actividad, DTOs, límites, credenciales, duplicados, tres flags, dinero/duración, búsquedas, bloqueos de citas, reactivación, store/dashboard/recarga, carreras y ABA de sesión.
3. La prueba de contraseña contrasta **22.329 vectores** con arnés Python stdlib independiente que usa `difflib.SequenceMatcher`, `re`, `str.isdigit`, `str.strip` y corpus público gzip. Cubre corpus completo, extremos de rangos de dígitos Unicode, casos Unicode/contextuales y 2.500 vectores deterministas de similitud. La primera comparación descubrió codificación de stdin Windows del arnés; se fijó UTF-8 y se volvió a ejecutar con éxito. No se rebajó la política JS para ocultar discrepancias.
4. Suite conjunta ejecutada antes de los últimos dos casos añadidos: maestros26 + auth/dashboard/navegación32 → **58 aprobadas**. No equivale a navegador.
5. Primera regresión detectó **20/21 antiguas aprobadas**: único fallo estructural era exigir exactamente cuatro métodos públicos, incompatible con ampliación aprobada. **Orquestación autorizó expresamente** actualizar únicamente esa aserción en `tests/architecture-functional.test.js`, de propiedad original de Arquitectura. Ahora exige los cuatro métodos previos presentes y de tipo función, objeto congelado, todos sus miembros públicos como funciones y ausencia de propiedades de secretos/repositorios/store/fixtures/cuentas. No se eliminó ni desactivó ninguna prueba, no se ocultaron métodos nuevos ni se tocó otro arnés.
   Reejecución final desde `frontend/`: `node --test --test-timeout=15000 tests/architecture-functional.test.js tests/architecture-masters*.test.js` → **49 aprobadas: 21 regresiones + 28 nuevas; 0 fallos, 0 canceladas, 0 omitidas**. Vuelve a incluir los22.329 vectores diferenciales de contraseña y las regresiones de sesión/dashboard/concurrencia previas.
6. `npm run build` ejecutado dos veces: **éxito**, último estado observado62 módulos, JS515.23kB gzip171.58kB. Avisos: chunk>500kB por incorporar corpus completo y dos MODULE_LEVEL_DIRECTIVE React Router ya conocidos. No se silencian avisos/configuración ni se añade dependencia. La integración de páginas de otros agentes estaba en curso, por lo que QA recompilará estado final.
7. El primer arnés masters sin timeout quedó esperando resolución manual de una promesa del test; se detuvo exclusivamente su árbol de proceso y se corrigió el avance de microtareas del arnés. Reejecución con timeout arroja28/28, sin procesos de prueba pendientes.

### Limitaciones honestas / pendientes

- Equivalencia de validadores verificada para corpus/22.329 vectores y versión Unicode indicada; **no prueba exhaustiva de todos los strings Unicode**, ni certificación de otra versión Django/Python. JS usa lower/NFKC nativos; diferencias futuras de versión Unicode requieren vectores/regeneración. Los mensajes son traducciones explícitas propias, no traducciones Django ejecutadas.
- Email usa validación JS de formato común incluyendo IDN/dominolocalhost; no se declara equivalencia exhaustiva con cada sintaxis extraordinaria de EmailValidator Django. Máximo254 y duplicados sí cubiertos. Política de futuro adaptador deberá validar otra vez servidor.
- No navegador/lector de pantalla/reservas/API real. No Django ni sus483 pruebas históricas. Ninguna aprobación backend real por guards mock.
- La captura de datos iniciales/mensajes y estados visuales de formularios corresponden a CRUD/UI; pruebas de integración final a QA. El requisito de aviso «Alta simulada: no crea un acceso nuevo ni envía credenciales. No uses contraseñas reales.» está publicado, no se implementa componente desde Arquitectura.
- La aserción antigua ya está adaptada con autorización y sus21 regresiones aprobadas. **Aviso a QA:** evidencia reproducible final49/49 en el comando anterior; no se modificaron arnésQA ni pruebas de otros propietarios. QA conserva validación de integración/navegador en paralelo. No hay bloqueo de negocio general restante; clínica A está deliberadamente deshabilitada.

---

## Historial: entrega documental previa

## Entrega y territorio

- `docs/coordinacion/contrato-modulos-maestros.md`: tablas de nueve columnas de TODOS los campos compartidos/exclusivos de alta, edición y comandos de estado; permisos/propiedad; normalización/duplicados/dinero/duración; propuesta DTO/puertos/services/exports/rutas y store único coherente con sesión/DI/dashboard vigentes.
- Este reporte. Ningún archivo funcional, dependencia, backend, template, BD o configuración modificado.

## Verificación efectivamente realizada

Lectura íntegra de AGENTS y perfil02 antes de trabajar; brief y plan CRUD completos; contratos/planes técnico y funcional, reporte final, auditorías de arquitectura/navegación/API y reporte02 funcional. Inspección completa forms/models/views/urls de pacientes/fisioterapeutas/precios, perfiles y decoradores; bloque de validadores y zona horaria de settings, no entorno efectivo.

Leídos los 17 templates originales de los tres módulos, incluidos bases, historial y horarios como referencias fuera de alcance. Comando PowerShell de lectura/comparación `Get-ChildItem` + `Get-Content -Encoding UTF8` + `Get-FileHash` entre homólogos originales/activos: **17 idénticos, 0 diferencias**. La salida conjunta de lectura truncó el comienzo; se releyeron individualmente los cinco HTML pacientes iniciales para completar cobertura. No renderizado ni prueba de navegador.

Lectura estática del Django instalado, **sin importarlo/ejecutarlo**, confirma: CharField strip=True, EmailField form default320, UnicodeUsernameValidator y normalización NFKC de create_user; User.email usa modelo EmailField. `password_validation.py` leído completo: min8 por default, similitud0.7 con quick_ratio/atributos/partes, lista común distribuida, isdigit Python. No se leyeron datos clínicos, .env, BD, fixtures privados ni lista de claves de usuarios.

Se leyeron implementaciones actuales frontend de fixtures/repositorios/casos de uso/puertos/DI/dashboard para no proponer un segundo catálogo o invalidación incompatible.

Control documental PowerShell efectivamente ejecutado: **28 filas de campos** en las cinco tablas, todas con nueve columnas (0 filas con número incorrecto); `git status --short` acotado a entregables muestra únicamente los dos documentos nuevos. Default User.email254 contrastado con `.venv/Lib/site-packages/django/db/models/fields/__init__.py:1997–2003`.

## Hallazgos y decisiones concretas

1. **Recepción profesional:** se conserva evidencia A/R de Django (alta/edición/contacto/inactivos), sin conceder ni retirar unilateralmente. Ratificación BR pendiente según instrucción complementaria y plan de maestros; bloquea esas capacidades R, no gestión A ni lectura activa F/P. No ampliar a estado ni autoedición F.
2. **Antecedentes A** requieren política expresa por brief. Bloquea ese campo/acceso clínico, no el detalle general ni edición administrativa. R nunca recibe ni altera clínica.
3. **Altas P/F:** campos verificados, pero conservar fidelidad de common/similarity/Unicode requiere decisión sobre réplica JS sin dependencias o simulación explícita. Min8 está **confirmado**, no pendiente ni regla para login. Contraseñas de alta se recortan H; login literal permanece intacto.
4. **Credenciales/activación:** originales no describen mecanismo de entrega; paciente solo avisa entrega privada. Propuesto para aprobación: descartar claves y no habilitar login de cuentas nuevas en mock, informándolo. No prometer envío/seguridad real. Bloquea finalizar alta con promesa de acceso, no consultas/ediciones/estados.
5. **Email profesional:** form heredado320 frente a modelo User254; decidir máximo definitivo. El rango255–320 no puede darse por resuelto ni «Django254» sin explicación. Afecta ese rango/campo, no todo módulo.
6. **Servicios sin bloqueo esencial de negocio detectado:** duración opcional alta60/edición conserva está resuelta por fuente e instrucción; precio decimal exacto a centavos, mínimo1 y máximo99999999. Detalle React solo presenta campos existentes; Django no tiene vista propia de detalle. Actividad en formulario, no borrado ni bloqueo de citas inventado.
7. **Baja P/F:** EN_PROCESO cualquier fecha o PROGRAMADA/CONFIRMADA desde fecha de referencia inclusive, sin mirar hora. No reutilizar futura del dashboard. Tres estados cuenta/perfil/entidad atómicos; paciente no reactiva; profesional A sí.
8. **Técnico P por revisar:** store único en memoria compartido con dashboard; logout limpia sesión/cachés no seed, recarga reinicia todo; ninguna escritura pendiente tras cambio de generación; destino explícito estado+expectedActive; DTOs minimizados y validación al commit.

## Contratos consumidos / publicados

Consumidos `contrato-fase-funcional.md` (Session, services/createServices, errores, métricas y generaciones), contratos técnico/planes, `plan-modulos.md` (evidencia H, no aprobación automática) y fuentes Django/templates indicadas.

Publicado nuevo contrato maestros **propuesto**, no API implementada ni autorización de negocio. Mantiene exports actuales; propone nuevos nombres para revisión antes de paralelismo. Territorios futuros de implementación se ratifican por Orquestación; este encargo solo concede los dos archivos documentales.

Contraste final: leídos completos `docs/contratos/crud/verificacion-maestros.md` y `docs/coordinacion/plan-modulos-maestros.md`, sin modificarlos. Se complementa la falta inicial de localización del paquete en la verificación CRUD con paths instalados efectivamente leídos; no se atribuye esa lectura a CRUD ni se afirma que la búsqueda glob probaba inexistencia. Se corrigió la propuesta para no resolver gestión R solo por código; BR queda explícito. Territorio futuro CRUD: `features/masters/**`, según plan. Contrato §8 publica tres preguntas mínimas (políticas A/R, altas/validadores/credenciales mock, máximo de correo profesional) y alcance parcial seguro propuesto.

## Pruebas y pendientes

No ejecutados Django, Python de aplicación, tests, npm/build, servidor, HTTP o navegador. No se reinstalaron paquetes. Los tests históricos y QA previo no son verificaciones nuevas.

Pendiente: aprobación técnica del contrato y decisiones B1–B4/BR con alcance específico. Se puede autorizar incrementalmente servicios y operaciones generales/de estado bien definidas; no bloquear todos los módulos por la política clínica/credenciales/permisos de algunas operaciones.

**Esperar autorización expresa antes de implementar.**
