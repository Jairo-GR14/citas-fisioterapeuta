# 05 — Paneles funcionales MOCK

Fecha: 2026-12-04. Territorio exclusivo: `frontend/src/features/dashboard/**` y este informe.

## Entrega y contratos

- `DashboardPage.jsx`: export nombrado `DashboardPage`, sin props. Consume `useAuth` desde `features/auth/AuthProvider.jsx` y `services.getDashboard({scenario})` desde `di/container.js`.
- Cuatro variantes por `session.user.role`: Administración (citas recientes), Recepción (agenda diaria), Fisioterapeuta (agenda propia y próxima atención), Paciente (citas futuras propias y próxima sesión).
- Usa `PageState`, `Card`, `Badge`, `Button`, `Alert` públicos de UI. CSS únicamente local, prefijo `dashboard-`, teal/stone y tipografía heredada. No modifica navegación, auth, DI ni estilos globales.
- Escenarios `default`, `empty`, `error`; carga, error con reintento, vacío con regreso al escenario con datos y sesión no disponible. El reintento repite el escenario seleccionado: el escenario de error seguirá fallando intencionadamente.
- Request ID incremental y cleanup de efecto descartan resoluciones y rechazos después de cambio de escenario, sesión, reintento o desmontaje. La comparación sincrónica de sesión/escenario/intento oculta datos anteriores antes de ejecutar el efecto. El cambio de ID/rol remonta la variante; se comprueba además el rol del snapshot.
- Tablas HTML con caption, encabezados scope, estados con texto y región desplazable enfocables por teclado. Sin motivos clínicos, expedientes, diagnósticos ni contactos. Próxima cita procede exclusivamente de `nextAppointment`, nunca de una selección local.
- Módulos, detalle de cita y apertura de atención figuran como **Pendiente**, sin enlaces ni botones falsos.
- Información identificada como ficticia y MOCK; referencia local fija visible como «Fecha de demostración». No usa reloj del sistema ni parseo UTC. Moneda: centavos divididos entre 100, `Intl.NumberFormat('es-MX')`, MXN explícito.

## Fuentes leídas y trazabilidad de indicadores

Leídos íntegramente `AGENTS.md`, `agents/frontend/05-dashboard.md`, brief, contrato y plan de fase funcional; PDF real `docs/referencias/Actividad_03_Presentada.pdf` (23 páginas) y los cuatro `docs/referencias/templates_originales/dashboard/dashboard_{admin,recepcionista,fisioterapeuta,paciente}.html`. No se trasladó información personal del PDF.

El contrato funcional v1, sección Dashboard, es la fuente exacta del modelo y de las derivaciones; el componente **solo presenta `metrics` devueltas**, sin contar, sumar, filtrar ni reordenar registros, sin fixtures propios, gráficos, tendencias o porcentajes.

| Rol | Indicadores del caso de uso | Referencia original |
| --- | --- | --- |
| Administrador | total_pacientes, total_fisioterapeutas, citas_hoy, ingreso_estimado | admin, líneas 72–114 |
| Recepcionista | citas_hoy, total_pacientes, citas_pendientes | recepcionista, líneas 132–188 |
| Fisioterapeuta | citas_hoy, pacientes_atendidos, citas_pendientes | fisioterapeuta, líneas 129–185 |
| Paciente | citas_pendientes, citas_completadas; próxima cita como tarjeta independiente | paciente, líneas 130–200 |

Etiquetas, valores y ayudas se muestran tal cual los publica el caso de uso. Los helperText especifican alcance y periodo. La proyección administrativa no se presenta como pagos cobrados. Propiedad y agregados corresponden al caso de uso, no a reglas nuevas de UI. PDF pp. 7–11 fundamenta la separación de roles; pp. 13–15, agenda y estados. La fuente de negocio del brief tiene un nombre de PDF distinto; se usó el archivo presentado real indicado por la coordinación.

## Verificaciones efectivamente ejecutadas

Desde `frontend/`:

1. `node --test src/features/dashboard/presentation.test.js`: **4 pruebas, 4 aprobadas**, cero fallos. Cuatro variantes distintas, conversión exacta de centavos, formato de fechas locales sin desplazamientos, etiquetas de los cinco estados.
2. `npm run build`: **correcto**, 48 módulos transformados. Dos advertencias existentes sobre directivas `"use client"` de React Router, no fallos de compilación.

Inspección de código: no `fetch`, fixtures, persistencia ni enlaces de módulos pendientes en el territorio. Contrato de sesión e import público `PageState` contrastados contra los archivos de sus propietarios.

## Limitaciones y pendientes

- No se ejecutó navegador ni lector de pantalla: responsive, interacciones, aislamiento visual entre cuentas y cancelación de respuestas requieren validación integrada de QA; no se certifican a partir del build ni de las cuatro pruebas de formato.
- Para reproducir manualmente: ingresar con cada cuenta pública, verificar encabezado/métricas/agenda propia; seleccionar Sin datos y Error simulado; reintentar; volver a Con datos; alternar escenarios rápidamente y cerrar/cambiar sesión durante la carga. No debe aparecer información anterior ni actualizarse el panel desmontado.
- Navegación integra el export; no se modifican router ni App.
- Sin API, Django, BD, templates ni dependencias nuevas. No hay seguridad real: servidor futuro deberá aplicar rol y propiedad. Definición de endpoints y responsable backend queda fuera de esta entrega.
