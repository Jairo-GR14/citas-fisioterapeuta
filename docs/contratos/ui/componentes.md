# Contrato UI — catálogo técnico

Estado: dirección visual **provisional**, derivada de `templates/base/base.html`,
`navbar.html` y `sidebar.html`; no equivale a aprobación de marca. Conserva la
nomenclatura FisioWeb de los templates dentro del proyecto Fisio-Citas, teal,
stone, tarjetas blancas y bordes suaves. No cambia los templates.

Territorio acordado: `frontend/src/shared/ui/**`, `frontend/src/styles.css`.
Export principal nombrado: `SharedComponentsPreview`, sin props obligatorias.
Los componentes se exportan desde `frontend/src/shared/ui/index.js`.

## Props y eventos

| Export | Props | Comportamiento |
| --- | --- | --- |
| `Button` | `variant`: primary (defecto), secondary, danger; `children`; props nativas de button | `type=button` por defecto; `onClick`, `disabled`, `aria-*` nativos; no red/persistencia |
| `Card` | `title` opcional, `children`, `className` opcional | Contenedor de presentación con título h3 opcional; no interacción implícita |
| `Badge` | `tone`: neutral (defecto), info, success, warning, danger; `children` | Texto estático; color no es el único significado |
| `Alert` | `tone`: info (defecto), success, warning, danger; `title`, `children` | Aviso estático, sin anuncio automático ni foco; el consumidor decide región viva |
| `InterfaceState` | `kind`: loading, empty (defecto), error, forbidden, success; `action` opcional (ReactNode) | Estado ilustrativo con título/descripción explícitos, sin reglas ni permisos |
| `ConfirmationModal` | `open` boolean, `title`, `children`, `onCancel`, `onConfirm`, `confirmLabel` (defecto: Confirmar) | `dialog` nativo modal; Escape cancela; foco inicial en Cancelar; foco contenido por navegador y retorno al disparador; callbacks no ejecutan negocio |
| `SharedComponentsPreview` | ninguna | Catálogo con roles de `ROLE_CATALOG`, estados con selector técnico y confirmación sin persistencia |

`ConfirmationModal` requiere navegador con soporte de `HTMLDialogElement.showModal`.
El padre debe cerrar `open` en ambos callbacks. Cancelación y confirmación se distinguen;
no se cierra al pulsar el fondo. No anidar diálogos. No usar para operaciones de
negocio hasta que existan contratos aprobados. `Button` admite `ref` nativo React 19.

## Tokens y accesibilidad

- Teal 700 `#0f766e` para acción principal y texto de marca; hover teal 800.
- Stone 100 `#f5f5f4`, blanco, texto stone 800 `#292524`, secundario stone 600.
- Estados: teal/azul/ámbar/rojo con texto explícito, no semántica basada solo en color.
- Montserrat con fallback system-ui; iconos Material Icons únicamente decorativos,
  con texto equivalente siempre visible y sin dependencia del icono para comprender.
- Espaciado base 4px, radios 10/16/24px, contenido máximo 1160px.
- Distribución móvil de una columna; dos columnas desde 760px; roles desde 580px.
- Foco visible, enlace de salto, orden DOM natural, botones nativos, etiquetas
  de controles visibles. Animación de entrada breve y desactivación con
  `prefers-reduced-motion`. No campos de dominio ni validaciones duplicadas.

Consumidores deben mantener jerarquía de encabezados, nombres accesibles y gestión
de anuncios dinámicos según contexto. Los estados del catálogo no representan
peticiones, permisos ni datos reales. No se consume API ni se crea sesión.
