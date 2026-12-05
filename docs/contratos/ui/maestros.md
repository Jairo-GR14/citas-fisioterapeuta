# UI maestros — API estable v1

Fecha: 2026-12-04. Propietario: 03-ui. Publicado antes de implementación.
Consume plan maestros, su contrato técnico con enmienda vigente y verificación CRUD.
No cambia validaciones, permisos, datos, servicios ni contratos de autenticación.

## FormField (export existente desde shared/ui/index.js)

```jsx
FormField({
  name, label, type = 'text', value, onChange, onBlur, required = false,
  maxLength, autoComplete, placeholder, helperText, error, disabled = false,
  inputRef, control = 'input', min, max, step, rows = 4, inputMode,
  readOnly = false, checked,
})
```

- `control`: `'input' | 'textarea' | 'checkbox'`; omisión mantiene input actual.
- `name`, `label` obligatorios por consumidor; `label`, `helperText`, `error`
  son contenido React (texto recomendado). `error` es mensaje ya validado, no regla.
- `value`: string de entrada controlada; textarea también usa `value`, nunca children.
- Checkbox usa `checked` booleano y `onChange(event)` → `event.target.checked`.
  No recibe `value` textual; `type` no lo convierte en otro control.
- Input/textarea `onChange(event)` → `event.target.value` string sin normalizar.
  `onBlur(event)` se transmite sin transformar. No parseFloat/valueAsNumber.
- `min`, `max`: string o número, solo input; `step`: string o número, solo input.
  Son atributos HTML provenientes del esquema, no validadores nuevos.
- `rows`: número, solo textarea; defecto 4. `maxLength`: número, input/textarea.
- `inputMode`, `autoComplete`: atributos HTML, input/textarea.
- `placeholder`: input/textarea; `type`: input exclusivamente, defecto text.
- `required`, `disabled`, `readOnly`: booleanos; `inputRef`: ref objeto o callback
  al nodo nativo (input/textarea/checkbox). Checkbox nativo no soporta readOnly:
  no usarlo para impedir cambios; emplear disabled o presentación textual.
- Todos conservan ID mediante useId, etiqueta htmlFor, ayuda/error por
  aria-describedby y aria-invalid. Required incluye texto «(obligatorio)».
- No admite select, opciones, validadores, roles, servicios, render HTML ni props
  arbitrarias. Omitir límites no declarados (undefined), no inventarlos.

```jsx
<FormField name="descripcion" label="Descripción" control="textarea"
  value={values.descripcion} onChange={handleChange} />
<FormField name="precio_base" label="Precio base (MXN)" type="number"
  min="0.01" max="999999.99" step="0.01" inputMode="decimal"
  value={values.precio_base} onChange={handleChange} />
<FormField name="activo" label="Servicio activo" control="checkbox"
  checked={values.activo} onChange={handleChange} />
```

Valores/límites de ejemplos proceden del contrato maestros; UI no los incorpora.
CRUD conserva precio string exacto, pasa errores del esquema, enfoca primer error
con inputRef y gestiona novalidate/resumen/envío/éxito desde su propio formulario.

## Reutilización sin nuevas obligaciones

Button, Card, Badge, Alert, PageState y ConfirmationModal mantienen API existente.
No se añade DataTable, helper obligatorio ni otra confirmación. ConfirmationModal
no tiene prop pending: para escritura asíncrona usar confirmación de página con
Button disabled gestionado por consumidor; no asumir bloqueo de doble envío.
Alert no anuncia automáticamente cambios: el consumidor proporciona región viva
para éxito/error cuando corresponda. FormField no anuncia cada pulsación.

Estilo compartido teal/stone, Montserrat heredada, ancho fluido, foco visible,
checkbox nativo con área de etiqueta pulsable y textarea redimensionable vertical.
No animaciones nuevas; se conserva prefers-reduced-motion.

Fuentes HTML inspeccionadas en solo lectura: las 17 referencias de pacientes,
fisioterapeutas y precios (labels, errores, controles, estado y ayuda). Gestión de
horarios e historial no se deriva de esa inspección; enmienda vigente prevalece.
