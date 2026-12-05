import { field, personalFields, credentialFields, validateFields } from './master-fields.js';
import { REFERENCE_DATE } from '../dashboard.js';
export const PATIENT_EDIT_SCHEMA = Object.freeze([...personalFields,
  field('fecha_nacimiento', 'Fecha de nacimiento', { control: 'date', max: REFERENCE_DATE, rule: 'Fecha no futura' }),
  field('direccion', 'Dirección', { max: 255 }),
  field('contacto_emergencia', 'Contacto de emergencia', { max: 150 }),
  field('telefono_emergencia', 'Teléfono de emergencia', { max: 20 }),
]);
export const PATIENT_CREATE_SCHEMA = Object.freeze([...PATIENT_EDIT_SCHEMA, ...credentialFields]);
export const PATIENT_INITIAL_VALUES = Object.freeze(Object.fromEntries(PATIENT_CREATE_SCHEMA.map((f) => [f.name, ''])));
export const validatePatientCreate = (input, options) => validateFields(input, PATIENT_CREATE_SCHEMA, { ...options, credentials: true });
export const validatePatientEdit = (input, options) => validateFields(input, PATIENT_EDIT_SCHEMA, options);
