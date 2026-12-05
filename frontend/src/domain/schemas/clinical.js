// Referencias de formularios: consultas/motivo_consulta.html,
// tratamientos/registrar_tratamiento.html y progreso/registrar_progreso.html.
// Solo describe datos ficticios; no emite diagnósticos ni recomendaciones de salud.
const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;

function fields(input, spec) {
  const errors = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { valid: false, errors: { formulario: 'Formato inválido.' } };
  for (const key of Object.keys(input)) if (!hasOwn(spec, key)) errors[key] = 'Campo no permitido.';
  const values = {};
  for (const [key, rule] of Object.entries(spec)) {
    const value = input[key];
    if (rule.type === 'boolean') {
      if (typeof value !== 'boolean') errors[key] = 'Selecciona un estado válido.';
      else values[key] = value;
      continue;
    }
    if (rule.type === 'integer') {
      if (!Number.isInteger(value) || value < rule.min || value > rule.max) errors[key] = `Indica un número entero de ${rule.min} a ${rule.max}.`;
      else values[key] = value;
      continue;
    }
    if (rule.type === 'date') {
      if ((!value && rule.required) || (value && !validDate(value))) errors[key] = 'Indica una fecha válida (AAAA-MM-DD).';
      else values[key] = value || null;
      continue;
    }
    if (typeof value !== 'string') { errors[key] = 'Introduce texto válido.'; continue; }
    const clean = value.trim();
    if (clean.length < (rule.min ?? 0) || [...clean].length > (rule.max ?? 1500)) {
      errors[key] = `Usa entre ${rule.min ?? 0} y ${rule.max ?? 1500} caracteres.`;
    } else values[key] = clean;
  }
  return { valid: !Object.keys(errors).length, values, errors };
}
const text = (min, max = 1600) => ({ type: 'text', min, max });
export function validateConsultation(input) {
  return fields(input, {
    valoracion_inicial: text(5, 3000), diagnostico: text(3, 1600),
    informacion_atencion: text(5, 3000), observaciones: text(0, 2500),
  });
}
export function validateTreatment(input) {
  const result = fields(input, {
    nombre: text(3, 140), descripcion: text(5, 2500), objetivo: text(3, 1600),
    fecha_inicio: { type: 'date', required: true }, fecha_fin: { type: 'date', required: false },
    activo: { type: 'boolean' },
  });
  if (result.valid && result.values.fecha_fin && result.values.fecha_fin < result.values.fecha_inicio) {
    result.errors.fecha_fin = 'La fecha de finalización no puede ser anterior al inicio.';
    result.valid = false;
  }
  return result;
}
export function validateProgress(input) {
  return fields(input, {
    movilidad: text(3, 1600), nivel_dolor: { type: 'integer', min: 0, max: 10 },
    ejercicios_realizados: text(3, 2500), avances: text(3, 2500),
    observaciones: text(0, 1600), recomendaciones: text(0, 2500),
  });
}
