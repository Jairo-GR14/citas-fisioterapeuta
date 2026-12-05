# 07 — Integración de navegación funcional mock

Fecha: 2026-12-04. Propiedad transferida por Orquestación según `plan-fase-funcional.md`.

## Fuentes y contratos

Leídos completos: `AGENTS.md`, perfil 07, brief, contrato funcional, plan, auditoría de navegación y PDF presentado (23 páginas). Referencias originales revisadas: enlaces/títulos de los cuatro dashboards y sidebar base. El contrato funcional vigente delimita esta implementación; el mapa candidato de la auditoría NO se implementa.

Consumidos: AuthProvider/useAuth `{session, loading, login, logout}`, LoginPage, DashboardPage; catálogo compartido, Badge, Button y PageState `{kind,title,description,action}`. BrowserRouter permanece únicamente en main, sin cambios. No se modificaron páginas ajenas, estilos globales, dependencias, API, Django, BD ni templates.

## Archivos

- `frontend/src/app/App.jsx`: AuthProvider y composición de rutas.
- `frontend/src/features/navigation/AppRoutes.jsx`: guardas, layout, menú, redirecciones y estados.
- `frontend/src/features/navigation/routes.js`: rutas/decisión pura de acceso y capacidades pendientes.
- `frontend/src/features/navigation/navigation.css`: estilos locales teal/stone.
- `frontend/src/features/navigation/routes.test.js`: pruebas de decisión pura, sin nuevas librerías.

Exports locales `PANEL_ROUTES`, `homeForSession`, `routeAccess`, `PENDING_CAPABILITIES`: ningún otro agente está obligado a consumirlos.

## Mapa entregado

| Ruta | Comportamiento |
|---|---|
| `/` | Espera bootstrap; login o panel propio, replace |
| `/login` | LoginPage; sesión existente va a panel propio |
| `/panel/administrador` | Solo ADMINISTRADOR |
| `/panel/recepcionista` | Solo RECEPCIONISTA |
| `/panel/fisioterapeuta` | Solo FISIOTERAPEUTA |
| `/panel/paciente` | Solo PACIENTE |
| `/componentes` | Catálogo técnico con sesión, accesible desde sidebar |
| `/acceso-denegado` | Estado con vuelta al panel; anónimo va a login |
| `*` | 404 de interfaz con salida a login/panel |

Guardas esperan bootstrap y toda mutación de sesión; anónimo → login; rol ajeno → acceso denegado. Son UX simulada, no autorización real. Guardas se evalúan con sesión actual, sin confiar en historial ni `next`. LoginPage permanece montado durante login para conservar validación/error/foco.

Sidebar identifica usuario y rol, enlaza panel propio y catálogo. Capacidades específicas aparecen como texto «Pendiente», sin URLs ni formularios inventados. Logout es botón con estado pendiente, barrera de doble ejecución y error persistido fuera del layout (el controlador puede invalidar sesión/desmontarlo). No se guarda sesión en almacenamiento.

Menú móvil desplegable en flujo, sin overlay: abrir/cerrar, Escape, cierre al cambiar ruta, foco al primer enlace y retorno al disparador al cerrar con Escape. Enlaces activos aria-current, skip link, main y títulos de página. El catálogo conserva su propio main, sin anidarlo en otro. Banner mock visible en todas las rutas.

## Verificaciones efectivamente ejecutadas

- `cd frontend; npm run build`: correcto, 48 módulos, última ejecución 182 ms; sin stubs. Dos avisos no bloqueantes `MODULE_LEVEL_DIRECTIVE` sobre `use client` de React Router. Se compiló nuevamente después de ajustes locales de navegación.
- `git diff --check -- src/app/App.jsx src/features/navigation` desde frontend: sin errores.
- Script Node con assert sobre helpers: **42 aserciones correctas**, cuatro destinos exactos, 16 combinaciones rol/panel, bootstrap, anónimo y sesión null tras logout. Es prueba de decisiones puras, no de interacción del navegador.
- Suite reproducible ejecutada: `cd frontend; node --test src/features/navigation/routes.test.js`: **5 tests correctos, 0 fallos**, 68 ms.

## Pendientes / límites

No hay herramienta de navegador disponible en esta sesión. NO se certifican pruebas reales de cuatro login, Atrás/Adelante después de logout, navegación directa/recarga, foco/lector de pantalla, Escape ni breakpoints. QA debe ejecutar esos recorridos con las cuatro cuentas ficticias del contrato, también login inválido y escenarios empty/error.

La compilación y las decisiones puras no sustituyen pruebas de integración React. El hosting futuro necesita fallback SPA para enlaces directos; no se configura despliegue aquí. Recargar termina la sesión mock por contrato. Autorización/propiedad reales, módulos futuros y API continúan fuera de alcance.
