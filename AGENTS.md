# Reglas generales del equipo de nueve agentes

Esta es una plantilla reutilizable para aplicaciones web. No presupongas un dominio, entidades, roles, requisitos, API o base de datos. Los requisitos de cada aplicación deben proporcionarse y aprobarse por separado antes de la fase 1.

## Equipo

| Perfil | Responsable |
| --- | --- |
| `01-orquestador` | Planificación, delegación, aceptación y coordinación de contratos |
| `02-arquitecto` | Arquitectura limpia, contratos, validación, repositorios simulados y DI |
| `03-ui` | Sistema visual y componentes |
| `04-autenticacion` | Sesión, accesos y autorización de la interfaz |
| `05-dashboard` | Paneles e indicadores definidos en requisitos |
| `06-crud` | Gestión de entidades según documento |
| `07-navegacion` | Rutas, menús, layouts e integración de páginas |
| `08-qa` | Pruebas y reporte de defectos |
| `09-integrador-api` | Cliente HTTP y adaptadores de integración, sin desarrollar backend |

## Instrucciones obligatorias

- Cada perfil lee `agents/frontend/<nombre-del-perfil>.md` completo. Los perfiles de `.opencode/agents/` son puntos de entrada.
- El `01-orquestador` es el responsable de organizar el trabajo; el resto actúa como subagentes.
- Sin documento aprobado con usuarios, entidades, roles, pantallas, reglas y tablas de formularios, **no iniciar implementación**.
- El stack establecido en el perfil 01 es React, Vite, Tailwind CSS, React Router, Animate.css, Montserrat y Google Material Icons; cambiarlo requiere aprobación del usuario.
- Un archivo tiene un solo propietario. Publicar contratos antes del trabajo paralelo y no modificar archivos de otro agente.
- El Arquitecto conserva `src/infrastructure/` hasta traspasar expresamente `src/infrastructure/http/` al Integrador API. El traspaso lo registra el Orquestador.
- No confundir mocks con API real. El Integrador API solo consume endpoints confirmados y documenta los pendientes.
- QA solo declara aprobadas pruebas efectivamente ejecutadas; documentar errores y limitaciones.
- No borrar datos, secretos, repositorios, carpetas existentes ni desplegar sin autorización explícita.
- No crear archivos funcionales, instalar dependencias ni ejecutar fases de desarrollo si el usuario solo solicita verificar la plantilla.

## Fases generales

1. Arquitecto: proyecto base, dominio, validaciones y contratos.
2. UI: sistema visual y componentes.
3. Autenticación, Dashboard y CRUD: ejecución paralela con contratos y territorios asignados.
4. Navegación e Integrador API: integración según dependencias; API real solo si existe contrato confirmado.
5. QA y correcciones por los propietarios; entrega de reportes y evidencia.

## Reportes

Cada agente debe entregar su reporte en `docs/reportes/` con cambios, contratos consumidos y publicados, verificaciones reproducibles y pendientes. El Orquestador coordina `docs/coordinacion/reporte-final.md` cuando exista un proyecto concreto.


## Estado de este proyecto concreto — Fisio-Citas

- `docs/brief.md` y `docs/referencias/Actividad_03_Presentada.pdf` son las fuentes del negocio y alcance.
- Este ZIP **incluye una aplicación Django existente**, operativa con sus templates en `templates/`.
- El código Django se conserva como referencia funcional; el stack React/Vite de los nueve agentes es el objetivo de una futura modernización, NO un frontend React ya construido.
- No modificar plantillas originales ni reglas críticas de cita sin asignar propietario, documentar contrato y probar contra el comportamiento actual.
- Los nueve agentes son frontend. No afirmar que un agente de integración ha implementado una API REST inexistente; los endpoints Django renderizan HTML y gestionan formularios.
- No importar datos privados, `db.sqlite3` originales ni datos del equipo. Usar datos ficticios.
- Las 81 plantillas originales pueden compararse en `docs/referencias/templates_originales/` y las utilizadas realmente por Django están en `templates/`.
- **Antes de programar React**, solicitar al usuario la decisión de cómo expondrá Django una API real y quién será responsable de implementarla.
