import { field, validateFields } from './master-fields.js';
export const SERVICE_SCHEMA = Object.freeze([
  field('nombre', 'Nombre del servicio', { required: true, max: 100, placeholder: 'Nombre del servicio', rule: 'Único sin distinguir mayúsculas' }),
  field('descripcion', 'Descripción', { control: 'textarea', placeholder: 'Describe el servicio' }),
  field('precio_base', 'Precio base (MXN)', { required: true, control: 'number', min: 0.01, max: 999999.99,
    placeholder: '0.00', step: '0.01', rule: 'Decimal exacto entre 0.01 y 999999.99',
    helperText: 'Precio base estimado, no pago ni costo final.' }),
  field('duracion_minutos', 'Duración de la sesión (minutos)', { control: 'number', min: 15, max: 480, step: 1,
    rule: 'Entero entre 15 y 480; vacío alta60, edición conserva', placeholder: 'Ej. 45, 60, 90',
    helperText: 'Entre 15 y 480 minutos. Vacío: 60 en alta; conserva duración en edición.' }),
  field('activo', 'Servicio disponible para agendar citas', { control: 'checkbox', rule: 'Booleano, false permitido' }),
]);
export const validateServiceInput = (input) => validateFields(input, SERVICE_SCHEMA);
export const SERVICE_INITIAL_VALUES = Object.freeze({ nombre: '', descripcion: '', precio_base: '', duracion_minutos: '', activo: true });
