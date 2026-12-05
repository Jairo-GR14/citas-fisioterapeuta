const field = (rule) => Object.freeze({
  required: true, min: null, max: null, pattern: null,
  ...rule, errorMessages: Object.freeze(rule.errorMessages),
});

export const LOGIN_SCHEMA = Object.freeze([
  field({
    name: 'username', label: 'Usuario', control: 'text', max: 150,
    autocomplete: 'username', rule: 'trim; case-sensitive',
    placeholder: 'Ingresa tu usuario',
    helperText: 'Usa una cuenta de demostración pública.',
    errorMessages: {
      required: 'Ingresa tu usuario.', type: 'El usuario debe ser texto.',
      max: 'Usa como máximo 150 caracteres.',
    },
  }),
  field({
    name: 'password', label: 'Contraseña', control: 'password',
    autocomplete: 'current-password', rule: 'literal; no trim',
    placeholder: 'Ingresa tu contraseña',
    helperText: 'Contraseña de demostración; no uses credenciales reales.',
    errorMessages: {
      required: 'Ingresa tu contraseña.', type: 'La contraseña debe ser texto.',
    },
  }),
]);

export function validateLogin(input = {}) {
  const values = {
    username: typeof input?.username === 'string' ? input.username.trim() : input?.username,
    password: input?.password,
  };
  const errors = {};
  for (const rule of LOGIN_SCHEMA) {
    const value = values[rule.name];
    if (value === '' || value == null) errors[rule.name] = rule.errorMessages.required;
    else if (typeof value !== 'string') errors[rule.name] = rule.errorMessages.type;
    else if (rule.max !== null && [...value].length > rule.max) errors[rule.name] = rule.errorMessages.max;
  }
  return { valid: Object.keys(errors).length === 0, values, errors };
}
