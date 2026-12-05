# Fisio-Citas — fase funcional mock

Frontend independiente de Django. **Prototipo sin conexión**: login de cuatro cuentas públicas, sesión en memoria y cuatro paneles con fixtures ficticios. Capas de maestros Pacientes/Fisioterapeutas/Servicios aprobadas; sus pantallas se integran por sus propietarios. Sin API, datos clínicos reales ni escrituras Django. Guardas y permisos mock son demostración UX, no seguridad servidor.

## Ejecución

Desde esta carpeta, con Node `^20.19.0 || >=22.12.0`:

```powershell
npm run dev
node --test tests/architecture-functional.test.js
node --test --test-timeout=15000 tests/architecture-masters*.test.js
npm run build
npm run preview
```

Se usan las dependencias existentes; esta etapa no instala paquetes. La salida de build es `frontend/dist/`; no se integra automáticamente con Django ni se despliega.

Stack: React, Vite, Tailwind CSS, React Router, Animate.css, Montserrat y Google Material Icons. No se añaden librerías de componentes, validación, HTTP o testing. JSX utiliza imports explícitos de React y la transformación de Vite, sin plugin React adicional. Tipografía/iconos requieren acceso a Google Fonts; el catálogo no consulta ninguna API de negocio.

## Contratos y límites

Contrato funcional estable: `../docs/coordinacion/contrato-fase-funcional.md`; sustituye las limitaciones de sesión/páginas del contrato técnico previo solo para el alcance aprobado. App corresponde a Navegación por coordinación; UI posee `src/shared/ui/**` y `src/styles.css`. Arquitectura mantiene domain/application/infrastructure/di. Las pantallas consumen `services` desde `src/di/container.js`.

## Demostración pública

| Usuario | Contraseña pública | Rol |
|---|---|---|
| admin.demo | Demo123! | ADMINISTRADOR |
| recepcion.demo | Demo123! | RECEPCIONISTA |
| fisio.demo | Demo123! | FISIOTERAPEUTA |
| paciente.demo | Demo123! | PACIENTE |

**No introducir credenciales reales.** Las contraseñas demo se distribuyen intencionadamente en el bundle: no existe autenticación segura de servidor. La sesión no contiene password/token; no se usa localStorage, sessionStorage ni cookies. Recargar/cerrar la página pierde la sesión. Cada pestaña/instancia es independiente.

## Capas y uso

- `domain/schemas/login.js`: `LOGIN_SCHEMA`, `validateLogin`. Username trim, requerido, máximo 150; password literal requerido, sin mínimo ocho ni límite inventado.
- `domain/dashboard.js`: proyección pura; fecha/hora **fijas de demostración 2026-12-04 09:00**. No reloj clínico real.
- `application/ports/repositories.js`: puertos estructurales JSDoc.
- `application/use-cases/create-services.js`: login/logout/getSession/getDashboard; identidad desde sesión, invalidación de respuestas pendientes por cambio de cuenta/logout.
- `infrastructure/mock/fixtures.js`: cuatro demos públicas, cinco pacientes, cinco profesionales y diez citas ficticias sin notas clínicas.
- `infrastructure/mock/repositories.js`: snapshots aislados y latencia fija 400 ms (configurable entre 300 y 600).
- `di/container.js`: singleton `services` y fábrica `createServices({latency,sleep,fixtures})` para pruebas aisladas. getSession es async sin espera artificial; las demás operaciones esperan latencia.

```js
import { services } from './src/di/container.js';
await services.login({ username: 'paciente.demo', password: 'Demo123!' });
const session = await services.getSession();
const dashboard = await services.getDashboard({ scenario: 'default' });
await services.logout();
```

Escenarios `default`, `empty`, `error` deterministas. `empty` retorna métricas cero/listas vacías; `error` lanza `AppError` código MOCK_ERROR y admite reintento con default. Otros códigos: VALIDATION_ERROR (fieldErrors), INVALID_CREDENTIALS (genérico), UNAUTHENTICATED y FORBIDDEN. Proyección estimada en **centavos MXN**, no pagos cobrados; UI divide entre 100 al formatear moneda. Fisioterapeuta/paciente se filtran antes de listas y agregados. No aceptar IDs de propietarios enviados por componentes.

No hay modo API implementado ni fallback. Un adaptador real necesitará contrato, responsable backend y autorización posterior. Guardas de cliente y filtros ficticios **no sustituyen autorización por rol/propiedad del servidor**.

No modificar Django, bases de datos, templates o suites históricas para arrancar esta vista. Las pruebas Node no ejecutan Django ni navegador; el build solo verifica compilación, no funcionalidades clínicas ni los 483 tests históricos Linux. Resultados efectivamente ejecutados en `../docs/reportes/02-fase-funcional.md`.

## Maestros aprobados

Contrato y firmas exactas: `../docs/coordinacion/contrato-modulos-maestros.md` (enmienda vigente).

- `services`: list/get/create/update de pacientes, profesionales y servicios; `deactivatePatient`, `setPhysiotherapistActive`, `getPhysiotherapistSchedule`. Todas async. Entrada formularios `{data}`; edición `{id,data}`. Esquemas y validadores únicos en `domain/schemas/{patients,physiotherapists,services}.js`; no enviar DTOs completos al guardar.
- Pacientes: generales A/R; F relacionados, P propio. Clínica A bloqueada y R prohibida; antecedentes ficticios solo F relacionado/P propio. Baja A no destructiva con bloqueos de citas, sin reactivación.
- Profesionales: gestión exclusivamente A. R/F/P solo triple activos; R no ve contacto ni inactivos. F ve contacto propio. Difiere deliberadamente de Django, que permanece intacto; futura API debe aplicar la política aprobada.
- Horarios: **jornadas activas de referencia**, NO turnos disponibles ni capacidad de reserva. Sin escritura de jornadas ni cálculo de slots.
- Servicios: precio exacto en centavos MXN; duración15–480, vacía alta60/ediciónconserva; actividad en formulario, sin borrar ni modificar citas históricas.
- Altas ficticias crean registro/cuenta/perfil, validan claves y las descartan. **No crean nuevo login ni envían credenciales.** Nunca usar claves reales; solo las cuatro demos públicas autentican.
- Store único privado compartido por maestros/dashboard/sesión. Logout elimina sesión, no cambios ficticios; nueva instancia/recarga restaura fixtures. Ningún almacenamiento web. Generación de sesión invalida lecturas y commits pendientes desde invocación de login/logout.

### Reproducir validadores de contraseña

`tests/architecture-masters-password.test.js` compara JS con arnés Python **solo biblioteca estándar**, sin importar Django ni settings/BD. Requiere Python3 y el recurso público local de Django ya instalado para referencia. La aplicación/bundle no requieren Python ni Django en runtime. Para regenerar datos públicos: `python tests/generate-password-data.py` desde frontend (lee únicamente corpus distribuido).

Corpus completo: 19.640 entradas únicas (Django lo describe como lista20.000); hash gzip fuente `3c1baed62596de36860824eb3f436d5932d37ca8b06e59df78f5a44ec175afe4`; Unicode Python16.0.0. Licencia/procedencia en `src/domain/data/NOTICE.md`. La prueba diferencial comprueba22.329 vectores, no certifica todos los strings Unicode ni otra versión Django/Python; traducciones de mensajes son propias, códigos/orden/algoritmo preservados. Login sigue contraseña literal sin min8; altas usan limpieza CharField Python.
