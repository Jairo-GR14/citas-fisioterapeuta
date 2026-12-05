# Arquitectura — fase funcional mock

Fecha: 2026-12-04. Propietario: 02-arquitecto.

## Autorización y contrato

Contrato `docs/coordinacion/contrato-fase-funcional.md` publicado **antes de cualquier código funcional**, entregado al Orquestador y aceptado expresamente antes de continuar implementación. Sin cambio de contrato posterior. Se consumieron AGENTS, perfil02, brief, contrato técnico, las tres auditorías existentes, PDF real completo (23 páginas), template original login/cuatro dashboards y vistas Django únicamente mediante lectura.

LOGIN es el único formulario de esta etapa; esquema no aplica min8 de registro ni trim a contraseña. Password literal sigue `usuarios/views.py:79–81`; username trim y máximo 150 siguen vista/template. Campos/metadatos y mensajes centralizados en dominio.

## Archivos entregados

```text
frontend/src/domain/errors.js
frontend/src/domain/schemas/login.js
frontend/src/domain/dashboard.js
frontend/src/application/ports/repositories.js
frontend/src/application/use-cases/create-services.js
frontend/src/infrastructure/mock/fixtures.js
frontend/src/infrastructure/mock/repositories.js
frontend/src/di/container.js
frontend/tests/architecture-functional.test.js
frontend/README.md
```

Además se actualizó texto obsoleto de `application/prototype-status.js` y comentario de `infrastructure/data-mode.js`, sin alterar exports previos. No cambios de App/main/package, estilos o páginas de otros agentes.

## Contratos implementados y entregados

- DI singleton nombrado `services` en `src/di/container.js`: métodos async login, logout, getSession, getDashboard exactamente según contrato; fábrica aislada createServices para pruebas.
- Sesión allowlist sin password/token; snapshots no mutables desde UI; solo memoria, recarga pierde login.
- Repositorios mock: latencia 400 ms por defecto, rango obligatorio 300–600, sleep inyectable para pruebas sin retardos. Sin acceso de red ni almacenamiento web.
- Fixtures públicos/ficticios: 4 cuentas, 5 pacientes, 5 profesionales, 10 citas. Solo datos mínimos de agenda, sin diagnósticos ni historias.
- Dashboard puro: métricas derivadas y filtrado por propiedad antes de agregados, fecha demo fija 2026-12-04 09:00. Dinero entero en centavos. Fuentes verificadas `usuarios/views.py:692–931` y cuatro templates originales; no KPI nuevo.
- Escenarios default/empty/error; error tipado y recuperable. Fallos de login sin sesión anterior no autentican; credenciales nunca aparecen en Session.
- Generación de operaciones invalida dashboard desde **invocación** logout/cambio de cuenta, incluso antes de terminar latencia. Errores de respuestas obsoletas también se convierten a UNAUTHENTICATED. Login pendiente no resucita sesión tras logout y dos login concurrentes conservan el último.

Referencia de comprobación default:

| Rol | Métricas |
|---|---|
| Administrador | pacientes 5; profesionales 5; hoy 4; proyección 200000 centavos |
| Recepción | hoy 4; pacientes 5; pendientes 5 |
| Fisioterapeuta | hoy propias 2; pacientes distintos atendidos 2; pendientes propias 2 |
| Paciente | pendientes propias 2; completadas propias 2 |

## Verificaciones efectivamente ejecutadas

Desde `frontend/`, Windows:

1. `node --test tests/architecture-functional.test.js` → **21 tests aprobados, 0 fallos, 0 omitidos**. Incluye esquema y límites, cuatro login, invalid/validación, sesión sin credenciales, snapshots, logout/recarga/aislamiento, propiedad, métricas, cambios en fixtures, error/vacío, latencia, DI estructural, dependencias hacia dentro y ausencia de red/almacenamiento.
2. Regresiones ejecutadas en esa suite: dashboard obsoleto por logout; por cambio de cuenta; error obsoleto; login pendiente tras logout; dos login concurrentes.
3. `node --version` → v26.13.1; `npm --version` → 11.20.0.
4. `npm run build` → éxito Vite 8.4.1, 48 módulos, 230 ms en el estado de integración presente durante la ejecución. Dos advertencias MODULE_LEVEL_DIRECTIVE por `"use client"` de React Router existente; no se cambió configuración/dependencias para silenciarlas. No certifica archivos de otros agentes que se terminen después.

No se instalaron dependencias ni ejecutaron Django/tests Python/BD/migraciones. Sin inspección de .env o fixtures privados. No se hizo QA visual/navegador; corresponde a integración/QA posterior. No se declara ejecución de las 483 pruebas históricas.

## Pendientes y límites

Auth/Dashboard/Navegación integran los exports publicados en paralelo. QA debe probar teclado/responsive/rutas en navegador y recompilar estado final. Guardas mock solo UX, no seguridad real. API real sigue pendiente de responsable backend y contratos; infraestructura HTTP no transferida ni implementada. Ningún formulario de negocio nuevo ni modificación de templates.
