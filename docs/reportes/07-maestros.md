# Navegación — módulos maestros

Fecha: 2026-12-04. Responsable: 07-navegacion.

## Alcance y contratos

Leídos íntegros AGENTS, perfil 07, brief, plan maestros (decisiones finales),
contrato maestros (enmienda vigente) y verificación CRUD. La aprobación de
Orquestación habilita mocks, no una API real ni cambios Django.

Modificados exclusivamente:

- `frontend/src/features/navigation/routes.js`
- `frontend/src/features/navigation/AppRoutes.jsx`
- `frontend/src/features/navigation/routes.test.js`
- Este reporte.

`app/App.jsx` conserva AuthProvider y router existentes sin necesitar cambios.
No se modifican autenticación, dashboards, UI, DI, main, dependencias ni backend.

Consumidos: sesión `session.user.role/patientId`, catálogo de cuatro roles,
componentes UI existentes, exports nombrados de `features/masters/index.js`.
Formularios reciben únicamente `mode="create"|"edit"`; ID desde params.
Publicado: `MASTER_ROUTES`, `masterLinksForSession`, `routeTitle` y extensión
compatible `routeAccess({session,loading,role,roles})` en territorio propio.

## Mapa integrado

A=Administrador, R=Recepción, F=Fisioterapeuta, P=Paciente.

| Ruta | Roles permitidos en guarda |
|---|---|
| `/pacientes` | A/R/F |
| `/pacientes/nuevo` | A/R |
| `/pacientes/:id` | A/R/F/P |
| `/pacientes/:id/editar` | A/R |
| `/pacientes/:id/desactivar` | A |
| `/fisioterapeutas` | A/R/F/P |
| `/fisioterapeutas/nuevo` | A |
| `/fisioterapeutas/:id` | A/R/F/P |
| `/fisioterapeutas/:id/editar` | A |
| `/fisioterapeutas/:id/horarios` | A/R/F/P |
| `/servicios` | A/R/F/P |
| `/servicios/nuevo` | A |
| `/servicios/:id` | A/R/F/P |
| `/servicios/:id/editar` | A |

Los casos de uso, no el router, verifican relación F–P, expediente propio P,
triple actividad profesional, DTO mínimos y servicios activos R/F/P.
La guarda no recibe un actor/propiedad de URL como autoridad y no descarga datos
para filtrarlos localmente. ID no visible/no existente es estado CRUD sin datos.
Estado profesional es acción contextual CRUD solo A; actividad de servicio se
edita en formulario; no se inventan rutas de toggle ni gestión de horarios.

**Diferencia aprobada respecto a Django:** R ya no gestiona profesionales ni ve
inactivos/contacto de gestión. Solo consulta profesionales activos y jornadas
activas ficticias. Una futura API deberá respetar la política nueva; backend
original intacto. Las jornadas de referencia no prometen turnos reservables,
ocupación calculada ni disponibilidad para cita.

A mantiene bloqueados antecedentes, sin que la guarda conceda acceso clínico.
El detalle/los DTO y controles son responsabilidad CRUD/casos de uso.

## Navegación y accesibilidad

- Panel propio y catálogo UI conservados. Menú A/R/F enlaza pacientes; F lo
  identifica como pacientes asignados. P tiene «Mi expediente», con ID de sesión
  codificado en URL, nunca enlace a lista ni edición. Si falta ID no se inventa.
- Todos tienen directorio profesional y servicios. Activo de NavLink se conserva
  en subrutas. Solo se retiran de pendientes los maestros implementados;
  gestión de horarios, citas, clínica, reportes y demás siguen sin enlaces falsos.
- Guarda anónimo → login, rol ajeno → acceso denegado, bootstrap sin datos.
  Historial del navegador vuelve a evaluar sesión actual, no identidad anterior.
- Layout, logout con protección frente a doble click, 404 y paneles se reutilizan.
  Menú móvil cierra al navegar; Escape restaura foco al botón; al abrir enfoca el
  primer enlace. Cambios de ruta enfocan contenido y actualizan título específico.
  Skip link apunta al contenedor enfocable realmente presente.
- Banner global declara mock, memoria hasta recargar y altas sin acceso nuevo ni
  envío; sidebar explica que logout conserva cambios ficticios y recarga reinicia.

## Verificaciones efectivamente ejecutadas

Desde `frontend/`:

```powershell
node --test src/features/navigation/routes.test.js
npm run build
```

**24/24 aprobadas**, incluidas las 5 anteriores sin retirarlas. Nuevas pruebas:
contrato exacto de 14 rutas/exports/modos, matriz de cuatro roles por ruta,
anónimo/bootstrap/rol desconocido, evaluación con sesión eliminada, identidad de
Mi expediente y codificación del ID, ausencia de lista P, menús y pendientes,
separación entre guarda y propiedad, intento de actor externo, títulos y
precedencia de `nuevo`.

**Compilación Vite aprobada** después de publicarse los exports reales CRUD:
62 módulos transformados. Avisos no bloqueantes: chunk principal minificado
514.43 kB supera 500 kB y directivas `use client` de React Router. No se cambian
dependencias/configuración ni se silencia el aviso. Compilar no verifica flujos.

Estas son pruebas puras Node: la mención al historial comprueba la evaluación de
la guarda tras eliminar sesión, **no ejecuta back/forward en navegador**.

## Pendientes / integración

- Imports maestros resueltos con exports reales. No se crean stubs ni se editan
  módulos ajenos para ocultar imports temporalmente ausentes.
- No se han ejecutado flujos de navegador, móvil real, Escape/foco, back/forward
  real, logout desde cada formulario ni pruebas de lector de pantalla. QA debe
  ejecutarlos y comprobar casos de uso/DTO con los cuatro roles.
- Guardas de interfaz no sustituyen autorización de servidor. API real, backend,
  entrega de credenciales y disponibilidad/reserva siguen fuera de alcance.
