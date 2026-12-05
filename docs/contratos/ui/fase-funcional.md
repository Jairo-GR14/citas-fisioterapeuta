# UI — contrato fase funcional v1

Publicado antes de implementación el 2026-12-04. Consume contrato y plan de fase funcional y tabla LOGIN; identidad teal/stone, Montserrat y Tailwind existente aprobada. Sin librerías nuevas. Skill `ui-ux-pro-max` no disponible: no utilizada.

## Import estable

`import { FormField, PageState, Button, Alert, Card, Badge } from '../../shared/ui/index.js'` (ajustar ruta).

Todos los exports anteriores se conservan, incluido `InterfaceState`, que sigue reservado al catálogo técnico.

## FormField

Props exactas: `{name,label,type='text',value,onChange,onBlur,required=false,maxLength,autoComplete,placeholder,helperText,error,disabled=false,inputRef}`.

- Input controlado: `value` string; `onChange(event)` y `onBlur(event)` reciben el evento React/DOM del input, nunca solo el valor.
- `inputRef` referencia objeto o callback al input para que el consumidor enfoque el primer error.
- `useId` genera un id único estable durante el montaje; label asociado mediante `htmlFor`. No asumir `id === name`.
- `helperText` y `error` son textos externos; ayuda y error pueden coexistir, referenciados por `aria-describedby`. `aria-invalid` refleja presencia de error.
- `required`, `maxLength`, `autoComplete`, tipo y textos proceden del esquema; no hay normalización, trim, validación ni reglas de dominio locales.
- Obligatorio se indica con texto visible. Disabled usa atributo nativo.
- Clases propias `ui-field*`; ancho adaptable, control mínimo 48px, foco azul visible, borde de control con contraste y error identificado también mediante texto.

## PageState

Props: `{kind:'loading'|'empty'|'error'|'forbidden',title,description,action}`.

- `title` y `description` opcionales con defaults genéricos de pantalla, no textos técnicos del catálogo.
- `action` ReactNode opcional (p. ej. Button de reintento o enlace de salida); no invoca servicios ni navega internamente.
- Título h2; icono decorativo oculto a lectores. Texto en región `role=status`, `aria-live=polite`, `aria-atomic=true`; acción fuera de la región viva para mantener interacción estable.
- Carga con indicador CSS decorativo; reduced motion desactiva animación global. Errores/permisos se distinguen por icono, título y texto, no solo color.
- Clases propias `ui-page-state*`; se puede anidar en Card, sin ancho fijo y con texto que se ajusta a móvil.

## Compatibilidad y responsabilidad

Button mantiene variantes primary/secondary/danger, `type=button` predeterminado y props HTML; el consumidor define `type=submit` y disabled durante solicitudes. Alert mantiene tone/title/children sin introducir anuncios automáticos que dupliquen las regiones de Auth. Card y Badge conservan contratos vigentes.

Cada feature conserva su CSS/layout y sus reglas; UI no modifica rutas, DI, App, sesión ni datos. Dashboard/Auth son responsables de mensajes de negocio, descarte de respuestas obsoletas y foco al cambiar de pantalla.

## Fuentes

PDF presentado leído, pp.4 y 7–11: acceso usuario/contraseña y separación de roles/propiedad. `templates_originales/usuarios/login.html`: etiquetas, autocomplete y maxlength 150 de usuario. `dashboard/dashboard_paciente.html`: tarjetas, agenda y vacío sin citas. El contrato funcional gobierna las métricas y limita las acciones a las implementadas: no trasladar links pendientes de templates.
