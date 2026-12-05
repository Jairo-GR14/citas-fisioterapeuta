# 04 — Autenticación funcional simulada

Fecha: 2026-12-04. Alcance autorizado: exclusivamente frontend mock.

## Fuentes y territorio

Leídos íntegros AGENTS.md, perfil 04, contrato y plan de fase funcional,
brief, PDF real `Actividad_03_Presentada.pdf` (23 páginas) y template original
`usuarios/login.html` (164 líneas), todos sin modificar.
La autorización vigente limita la recuperación/registro del caso original:
no se implementan ni se publican enlaces ficticios a esos flujos.

Archivos propios: `frontend/src/features/auth/{AuthProvider.jsx,LoginPage.jsx,
session-controller.js,session-controller.test.js,auth.css}` y este informe.
No se modifican App, router, estilos globales, dominio, DI, Django, BD,
migraciones, templates ni dependencias.

## Exports publicados y consumo

- `AuthProvider.jsx`: **AuthProvider**, **useAuth**.
- `useAuth()` retorna exactamente `{session,loading,login(credentials),logout()}`.
  Login resuelve Session y logout null; errores se propagan. Bootstrap vía
  services.getSession. Debe envolver las páginas y guardas del 07.
- `LoginPage.jsx`: **LoginPage**, sin props obligatorias; dentro de Router/Provider.
  Redirige con Navigate replace a `/panel/administrador`, `/panel/recepcionista`,
  `/panel/fisioterapeuta` o `/panel/paciente` según el rol exacto.
  El mapa es privado del login, sin importar navegación ni crear ciclos.
- `session-controller.js`: **createAuthController(services)**, helper interno
  comprobable sin montar React; no es un reemplazo de los casos de uso.

Consume DI singleton `services`, LOGIN_SCHEMA/validateLogin, DEMO_ACCOUNTS
(solo ayuda pública) y UI Button/Card/Alert/FormField/PageState según contrato.
No hay fetch, persistencia, tokens ni credenciales en Session/logs.

## Comportamiento

Formulario único con validación central, username trim y password literal.
Sin mínimo ocho, composición ni límites adicionales de contraseña.
Errores por campo, resumen alert, foco al primer error o resumen de credenciales,
status de envío, bloqueo por ref contra reentradas y controles deshabilitados.
Mostrar/ocultar usa botón accesible con aria-pressed. Las cuatro selecciones
rellenan exclusivamente los campos y anuncian el siguiente paso: no autentican.
Avisos explícitos de credenciales públicas/ficticias, no usar credenciales reales,
memoria/recarga=logout y permisos frontend sin seguridad real.
CSS local teal/stone; dos columnas y una columna móvil; Montserrat heredada.

El controlador serializa mutaciones y etiqueta generaciones; logout oculta
inmediatamente la identidad, siempre limpia el repositorio como barrera y
descarta respuestas anteriores. Un login obsoleto limpia su resultado antes
de continuar con la operación nueva. Un cambio de cuenta fallido elimina
identidad anterior de DI, no solo de React. Cleanup invalida operaciones y
desuscribe estado; bootstrap repetido de StrictMode no restaura resultados viejos.
Una operación invalidada rechaza UNAUTHENTICATED, sin eco de contraseña.
La limpieza puede añadir la latencia de logout a fallos/cambios obsoletos.

## Verificaciones efectivamente ejecutadas

Desde `frontend/`:

1. `node --test src/features/auth/session-controller.test.js`:
   **4 tests aprobados, 0 fallidos**.
   - Bootstrap anónimo, cuatro roles, trim, credenciales inválidas, logout,
     Session sin password y nueva instancia de memoria anónima.
   - Cambio de cuenta fallido limpia la sesión anterior del repositorio.
   - Logout durante login en vuelo descarta su respuesta y limpia DI.
   - Bootstrap obsoleto y barrera logout antes de login más reciente.
   - Cleanup/desuscripción no publica estado obsoleto.
2. `npm run build`: **correcto**, 48 módulos. Advertencias existentes de
   directivas `use client` de React Router; no impiden compilar.

No se instaló ninguna librería. No se ejecutó navegador: quedan pendientes
pruebas de teclado/lector de pantalla, foco real DOM, selección y submit de
cuentas, responsive visual, recarga real, protección/403/404 y sidebar integrados
por Navegación. Las pruebas de controlador y build no certifican esos escenarios
ni seguridad backend, Django o API real.
