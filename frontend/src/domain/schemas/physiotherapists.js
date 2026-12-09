import { field, personalFields, credentialFields, validateFields } from './master-fields.js';
export const PHYSIOTHERAPIST_EDIT_SCHEMA = Object.freeze([...personalFields,
  field('especialidad', 'Especialidad', { max: 150 }),
  field('cedula_profesional', 'Cédula profesional', { required: true, max: 50, rule: 'Obligatoria y única, sin distinguir mayúsculas' }),
  field('descripcion', 'Descripción', { control: 'textarea' }),
]);
export const PHYSIOTHERAPIST_CREATE_SCHEMA = Object.freeze([...PHYSIOTHERAPIST_EDIT_SCHEMA, ...credentialFields]);
export const PHYSIOTHERAPIST_INITIAL_VALUES = Object.freeze(Object.fromEntries(PHYSIOTHERAPIST_CREATE_SCHEMA.map((f) => [f.name, ''])));
export const validatePhysiotherapistCreate = (input, options) => validateFields(input, PHYSIOTHERAPIST_CREATE_SCHEMA, { ...options, credentials: true });
export const validatePhysiotherapistEdit = (input, options) => validateFields(input, PHYSIOTHERAPIST_EDIT_SCHEMA, options);
