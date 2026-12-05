// Catálogo de referencia; no asigna permisos ni representa una sesión.
export const ROLES = Object.freeze({
  ADMINISTRADOR: 'ADMINISTRADOR',
  RECEPCIONISTA: 'RECEPCIONISTA',
  FISIOTERAPEUTA: 'FISIOTERAPEUTA',
  PACIENTE: 'PACIENTE',
});

export const ROLE_CATALOG = Object.freeze([
  Object.freeze({ value: ROLES.ADMINISTRADOR, label: 'Administrador' }),
  Object.freeze({ value: ROLES.RECEPCIONISTA, label: 'Recepcionista' }),
  Object.freeze({ value: ROLES.FISIOTERAPEUTA, label: 'Fisioterapeuta' }),
  Object.freeze({ value: ROLES.PACIENTE, label: 'Paciente' }),
]);
