// Texto exclusivamente ficticio. El profesional decide el contenido; no se genera consejo clínico.
const validDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
  && !Number.isNaN(Date.parse(`${d}T12:00:00Z`))
  && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;
const fields = (input, spec) => {
  const errors = {}; const values = {};
  if (!input || Array.isArray(input) || typeof input !== 'object') return { valid: false, errors: { formulario: 'Formato inválido.' } };
  for (const key of Object.keys(input)) if (!Object.hasOwn(spec, key)) errors[key] = 'Campo no permitido.';
  for (const [key, rule] of Object.entries(spec)) {
    const v = input[key];
    if (rule.type === 'choice') {
      if (!rule.values.includes(v)) errors[key] = 'Selecciona una opción válida.';
      else values[key] = v;
    } else if (rule.type === 'date') {
      if (v !== '' && v !== null && v !== undefined && !validDate(v)) errors[key] = 'Fecha inválida.';
      else values[key] = v || null;
    } else if (typeof v !== 'string') errors[key] = 'Introduce texto válido.';
    else {
      const clean = v.trim();
      if ([...clean].length < rule.min || [...clean].length > rule.max || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(clean)) errors[key] = `Debe contener de ${rule.min} a ${rule.max} caracteres válidos.`;
      else values[key] = clean;
    }
  }
  return { valid: !Object.keys(errors).length, errors, values };
};
export const validateIndication = (input) => fields(input, {
  tipo: { type: 'choice', values: ['INDICACION', 'RECETA'] },
  titulo: { min: 3, max: 120 }, contenido: { min: 8, max: 3000 },
  recomendaciones: { min: 0, max: 1500 }, proxima_revision: { type: 'date' },
});
export const validateRating = (input) => fields(input, {
  puntuacion: { type: 'choice', values: [1, 2, 3, 4, 5] },
  comentario: { min: 0, max: 500 },
});
