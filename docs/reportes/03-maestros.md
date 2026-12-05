# Entrega UI maestros

Fecha: 2026-12-04. Responsable: 03-ui. **Implementación completa del encargo UI**.

## Contratos y alcance

Leídos íntegros AGENTS, perfil03, brief, plan maestros (decisiones finales),
contrato maestros con enmienda vigente y verificación CRUD. Inspección estática
de las 17 referencias HTML originales mediante búsqueda de controles, etiquetas,
errores, ayudas y estados; no renderizadas ni modificadas. Prevalecen decisiones
aprobadas: UI no añade antecedentes administrativos, gestión profesional R ni
validación propia. No se utilizó skill ui-ux-pro-max (no disponible).

Contrato **publicado antes del código**: `docs/contratos/ui/maestros.md`, API
estable de FormField. No se requiere nuevo helper, tabla ni componente modal.

## Archivos propios

- `frontend/src/shared/ui/FormField.jsx`: mantiene input y props anteriores;
  añade control textarea/checkbox, rows=4, min/max/step/inputMode/readOnly/checked.
  Eventos y refs pasan al nodo nativo. Sin conversión de precio ni validadores.
- `frontend/src/styles.css`: textarea vertical fluida; checkbox teal nativo con
  etiqueta de área mínima 44px, estados disabled/error/focus; labels con ajuste
  de texto y readonly stone. Mantiene tipografía y reduced-motion existentes.
- `frontend/src/shared/ui/FormField.test.mjs`: pruebas SSR con Node, React DOM
  server y Vite ya instalados; sin dependencias añadidas.
- Contrato UI y este reporte.

No se editaron features, App, DI, dominio, fixtures, Django, BD ni configuración.

## Verificaciones ejecutadas

Desde `frontend/`:

```text
node --test src/shared/ui/FormField.test.mjs
5 pruebas aprobadas, 0 fallos
npm run build
OK, 48 módulos transformados
```

Cobertura de marcado: compatibilidad de input, atributos anteriores, required,
textarea value escapado/rows/exclusión de type y límites input, checkbox marcado
y desmarcado sin value textual, límites numéricos y fecha sin parseo, readonly,
disabled, ausencia de descripción vacía, IDs únicos, etiquetas y asociaciones
de ayuda/error por aria-describedby, aria-invalid.

Build emite advertencias no fatales MODULE_LEVEL_DIRECTIVE de React Router
(`use client`); no se modificó esa dependencia.

`git diff --check` ejecutado sin salida; **limitación:** frontend/documentos
están no rastreados en el estado recibido, por lo que ese comando no valida
automáticamente estos archivos nuevos.

## Pendientes y límites de evidencia

No se ejecutó navegador: no se certifican foco real/ref, callbacks de eventos,
teclado, lectura asistida, aspecto móvil ni interacción de checkbox/textarea.
SSR verifica HTML generado, no monta un DOM interactivo. QA debe comprobarlos.
El consumidor controla valores/checked, muestra mensajes del esquema, maneja
foco primer error, anuncios de resultado y bloqueo de doble envío. Modal vigente
no tiene pending; confirmación de página con Button disabled es la composición
segura para escritura asíncrona, como se documenta en contrato.
