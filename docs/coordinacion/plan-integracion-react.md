# Plan de integración incremental — Fisio-Citas

## Autorización y límites

El usuario autorizó continuar el desarrollo en una carpeta independiente y eligió
**mocks primero** en la consulta previa a React. La API real y su responsable backend
quedan pendientes de designación antes de integrar. No se autoriza modificar Django,
base de datos ni templates.

Esta primera entrega se limita a estructura y componentes compartidos. No implementa
formularios de negocio mientras sus tablas sigan incompletas ni sustituye funciones
existentes por pantallas de demostración.

## Evidencias recuperadas

- `docs/qa/validacion-local.md`: ejecución histórica en Linux de 483 pruebas aprobadas.
  No equivale a una ejecución en esta sesión.
- `docs/coordinacion/ESTADO_INICIAL.md`: frontend operativo Django Templates; no
  acredita una modernización React previa.
- En el inventario inicial de `docs/` no aparecieron informes de auditorías previas.
  No se pueden declarar recuperadas auditorías que no estén disponibles.

## Encargos y propiedad

| Responsable | Territorio | Entrega |
| --- | --- | --- |
| Arquitectura | `docs/reportes/auditoria-arquitectura.md`, contrato frontend, base `frontend/` excepto territorio UI | Auditoría, capas, arranque, dependencias del stack y compilación |
| Navegación | `docs/reportes/auditoria-navegacion.md` | Inventario Django y mapa de migración propuesto |
| Integración API | `docs/reportes/auditoria-integracion-api.md` | Endpoints existentes, seguridad, brechas y plan de conexión |
| UI, tras contrato de Arquitectura | `frontend/src/shared/ui/`, `frontend/src/styles.css`, su reporte | Componentes compartidos y catálogo técnico accesible |
| Orquestación | Este plan y reporte final | Aceptación, bloqueos y evidencias |

No se traspasa `frontend/src/infrastructure/http/` al integrador: esta fase es de
auditoría, no de conexión a una API real.

## Secuencia

1. Auditar arquitectura, navegación e integración sin repetir las otras especialidades.
2. Publicar contrato de estructura e interfaz del catálogo antes del trabajo UI.
3. Crear `frontend/` con React, Vite, Tailwind CSS, React Router, Animate.css,
   Montserrat e iconos Google. No introducir librerías ajenas al stack sin aprobación.
4. Construir componentes genéricos y estados de interfaz, sin datos clínicos,
   indicadores ficticios, sesión simulada ni operaciones de negocio.
5. Ejecutar instalación y compilación desde `frontend/`; registrar resultados reales.
6. Revisar diferencias para asegurar que el código Django, sus pruebas, templates y
   configuración de datos permanecen intactos.

## Integración posterior, todavía no implementada

- Completar y aprobar las tablas de formularios desde el código vigente.
- Consolidar trazabilidad de todas las funciones y pantallas para Administrador,
  Recepcionista, Fisioterapeuta y Paciente.
- Designar responsable backend y acordar contratos reales: sesión, CSRF, permisos
  por rol y recurso, errores, paginación, disponibilidad y transiciones de citas.
- Conservar Django como sistema operativo durante la migración; no redirigir
  tráfico ni sustituir templates en esta entrega.
- Implementar módulos por contrato aprobado, primero con repositorios ficticios
  explícitos y luego con adaptadores reales intercambiables.
- Verificar paridad funcional y regresión del backend usando exclusivamente una
  base de pruebas aislada. No ejecutar migraciones sobre la base existente.
- No retirar ni reescribir las 483 pruebas. Su aprobación histórica se conserva
  como referencia; cualquier nueva ejecución requiere evidencia propia.

## Aceptación de esta etapa

- Compilación React efectivamente ejecutada y resultado documentado.
- Separación física de `frontend/`; sin cambios en Django, base ni templates.
- Catálogo identificado como prototipo sin conexión, no aplicación funcional completa.
- API propuesta claramente diferenciada de endpoints confirmados.
- Limitaciones explícitas: pruebas históricas no reejecutadas, validación visual no
  asumida y skill `ui-ux-pro-max` no disponible en este entorno.
