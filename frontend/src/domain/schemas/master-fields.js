import { REFERENCE_DATE } from '../dashboard.js';
import { pythonLength, pythonStrip, isPythonWord, validatePassword } from '../password-policy.js';

export const field = (name, label, { control = 'text', required = false, min = null, max = null,
  rule = 'Texto', placeholder = '', helperText = '', ...extra } = {}) => Object.freeze({
  name, label, control, required, min, max, pattern: null, rule, placeholder, helperText,
  errorMessages: Object.freeze({ required: `Completa ${label.toLowerCase()}.`,
    type: 'Usa un valor del tipo indicado.', max: `Usa como máximo ${max} caracteres.`,
    format: 'Introduce un valor válido.', ...extra.errorMessages }), ...extra,
});
export const personalFields = Object.freeze([
  field('nombre', 'Nombre', { required: true, max: 150 }),
  field('apellidos', 'Apellidos', { required: true, max: 150 }),
  field('email', 'Correo electrónico', { required: true, max: 254, control: 'email', rule: 'Email único sin distinguir mayúsculas' }),
  field('telefono', 'Teléfono', { max: 20 }),
]);
export const credentialFields = Object.freeze([
  field('username', 'Nombre de usuario', { required: true, max: 150, rule: 'UnicodeUsernameValidator; único',
    helperText: 'Solo demostración. El alta no habilita un nuevo acceso.' }),
  field('password1', 'Contraseña', { required: true, min: 8, control: 'password', rule: 'Cuatro validadores Django',
    helperText: 'Mínimo 8; no común, solo numérica ni similar a tus datos. No uses contraseñas reales.' }),
  field('password2', 'Confirmar contraseña', { required: true, control: 'password', rule: 'Coincidencia exacta tras limpieza' }),
]);
function validEmail(value) {
  // Django-compatible common email grammar, quoted local parts and IDN domains.
  const at = value.lastIndexOf('@');
  if (at < 1) return false;
  const local = value.slice(0, at); const domain = value.slice(at + 1);
  if (!/^(?:[-!#$%&'*+/=?^_`{}|~0-9A-Z]+(?:\.[-!#$%&'*+/=?^_`{}|~0-9A-Z]+)*|"(?:[^"\\\r\n]|\\.)+")$/i.test(local)) return false;
  if (domain === 'localhost') return true;
  try {
    const host = new URL(`http://${domain}`).hostname;
    return !/[/:?#\s]/u.test(domain) && host.includes('.') && host.split('.').every(
      (label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
  } catch { return false; }
}
export function validateFields(input, schema, { today = REFERENCE_DATE, credentials = false, partial = false } = {}) {
  const errors = {}; const values = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) input = {};
  for (const key of Object.keys(input)) {
    if (!schema.some((f) => f.name === key)) errors[key] = 'Este campo no pertenece al formulario.';
  }
  for (const f of schema) {
    if (partial && !Object.hasOwn(input, f.name)) continue;
    let v = input[f.name];
    if (v === null || v === undefined) v = '';
    if (typeof v === 'string') v = pythonStrip(v);
    if (f.control === 'checkbox') {
      if (typeof v !== 'boolean') errors[f.name] = f.errorMessages.type;
      else values[f.name] = v;
      continue;
    }
    if (v === '') {
      if (f.required) errors[f.name] = f.errorMessages.required;
      else values[f.name] = f.control === 'date' || f.control === 'number' ? null : '';
      continue;
    }
    if (typeof v !== 'string' && !(f.name === 'duracion_minutos' && typeof v === 'number')) {
      errors[f.name] = f.errorMessages.type; continue;
    }
    if (typeof v === 'string' && (v.includes('\0') || (['text', 'email', 'password', 'textarea'].includes(f.control) && f.max !== null && pythonLength(v) > f.max))) {
      errors[f.name] = v.includes('\0') ? 'No se permiten caracteres nulos.' : f.errorMessages.max; continue;
    }
    if (f.name === 'email') {
      v = v.toLowerCase();
      if (!validEmail(v)) errors[f.name] = 'Introduce un correo electrónico válido.';
    }
    if (f.name === 'username' && !Array.from(v).every((c) => isPythonWord(c) || '.@+-'.includes(c))) {
      errors[f.name] = 'Usa letras, números o los caracteres @ . + - _.';
    }
    if (f.control === 'date') {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(v);
      const date = match ? new Date(`${v}T12:00:00Z`) : null;
      if (!date || Number.isNaN(+date) || date.toISOString().slice(0, 10) !== v || v < '0001-01-01') errors[f.name] = 'Introduce una fecha válida.';
      else if (v > today) errors[f.name] = 'La fecha de nacimiento no puede ser futura.';
    }
    if (f.name === 'duracion_minutos') {
      if (!/^\d+$/u.test(String(v)) || !Number.isInteger(Number(v)) || Number(v) < 15 || Number(v) > 480) {
        errors[f.name] = 'La duración debe ser un entero entre 15 y 480 minutos.';
      } else v = Number(v);
    }
    if (f.name === 'precio_base') {
      const m = /^(\d{1,6})(?:\.(\d{1,2}))?$/u.exec(v);
      if (!m) errors[f.name] = 'Introduce un importe de hasta 999999.99 con máximo dos decimales.';
      else {
        const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
        if (cents < 1) errors[f.name] = 'El precio debe ser mayor que cero.';
        else values.precioBaseCents = cents;
      }
      continue;
    }
    values[f.name] = v;
  }
  if (credentials && values.password1 && values.password2) {
    if (values.password1 !== values.password2) errors.password2 = 'Las contraseñas no coinciden.';
    else if (!errors.password1) {
      const failures = validatePassword(values.password1, { username: values.username,
        first_name: values.nombre, last_name: values.apellidos, email: values.email });
      if (failures.length) errors.password1 = failures[0].message;
    }
  }
  return { valid: !Object.keys(errors).length, values, errors };
}
