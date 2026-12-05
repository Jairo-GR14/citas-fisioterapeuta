# Primera entrega funcional mock

## Autorización vigente

El usuario autoriza avanzar desde el catálogo técnico a inicio de sesión simulado,
cuatro dashboards independientes, menú lateral y rutas protegidas simuladas.
Aprueba conservar el estilo visual actual, Montserrat y Tailwind. Esto amplía el
alcance técnico anterior; no autoriza conexión a Django, modificaciones backend,
base de datos, migraciones ni templates.

Se mantienen los cuatro roles exactos. Toda sesión, cuenta y contenido de esta
entrega es ficticio y se identifica como demostración local, no como seguridad
real. La decisión previa «Mocks primero» permanece vigente; la API real y su
responsable se definirán antes de integrarla.

## Referencias

- Documento presentado leído por Orquestación:
  `docs/referencias/Actividad_03_Presentada.pdf`, 23 páginas.
- `docs/referencias/templates_originales/`, 81 templates, y las auditorías previas
  de arquitectura, navegación e integración como inventarios de referencia.
- `docs/brief.md`: objetivos, roles y reglas; no trasladar inferencias a políticas
  nuevas. La referencia PDF del encabezado del brief tiene otro nombre.
- Login: usuario y contraseña (PDF pp. 4, 11); permisos por rol y datos propios
  (pp. 7–11); dashboards conservan capacidades/indicadores trazables a templates.

## Territorios exclusivos de esta etapa

| Responsable | Archivos y alcance |
| --- | --- |
| Arquitectura | `frontend/src/domain/**`, `application/**`, `infrastructure/**`, `di/**`, `frontend/tests/architecture*.test.js`, README frontend, contrato funcional y reporte 02 |
| UI | `frontend/src/shared/ui/**`, `frontend/src/styles.css`, contratos UI y reporte UI de etapa |
| Autenticación | `frontend/src/features/auth/**`, reporte 04; sesión Context y guardas consumiendo casos de uso |
| Dashboard | `frontend/src/features/dashboard/**`, reporte 05; cuatro páginas, datos solo desde casos de uso |
| CRUD | `docs/contratos/crud/plan-modulos.md`, reporte 06; trazabilidad y formularios futuros, sin código funcional fuera de alcance |
| Navegación | `frontend/src/app/App.jsx`, `frontend/src/features/navigation/**`, reporte 07; router, sidebar/layout y estados de navegación |
| QA si se activa | `frontend/tests/qa*.test.js`, `docs/qa/fase-funcional.md`; no modifica archivos funcionales |
| Orquestación | Este plan, reporte final y aceptación |

Se registra el traspaso de `frontend/src/app/App.jsx` desde Arquitectura a
Navegación para integrar las páginas. `src/main.jsx` permanece de Arquitectura,
sin cambios previstos. Infraestructura HTTP no se traspasa ni se implementa.

## Dependencias y aceptación

1. Arquitectura publica contrato y tabla de login completa antes de las pantallas.
2. UI publica componentes de formulario/estados y clases compartidas manteniendo
   la identidad aprobada; skill `ui-ux-pro-max` no disponible, no se declara usada.
3. Autenticación y Dashboard consumen esos contratos sin cruzar territorios.
4. Navegación integra login, cuatro paneles, guardas, sidebar móvil/escritorio,
   logout, 403/404 y acceso al catálogo cuando corresponda.
5. Módulos no implementados deben indicarse como pendientes, nunca como operaciones
   activas. No inventar un CRUD/API para rellenar enlaces.
6. Ejecutar pruebas reproducibles sin nuevas librerías y `npm run build`; registrar
   resultados reales y limitaciones de navegador/accesibilidad, no inferir éxito
   funcional a partir de compilación.
7. Verificar que los cambios siguen limitados a frontend y documentación. Mantener
   intactos Django, sus 483 tests históricos y las dos copias de templates.

Las tablas de otros formularios aún pendientes no bloquean el login si sus campos
y reglas están documentados; sí bloquean implementar esos otros formularios.
CRUD prepara su siguiente alcance para aprobación posterior.
