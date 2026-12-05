import { field } from './master-fields.js';
export const PATIENT_DEACTIVATE_SCHEMA = Object.freeze([
  field('pacienteId', 'Paciente', { required: true, control: 'context', rule: 'ID del contexto; solo desactivar' }),
]);
export const PHYSIOTHERAPIST_STATUS_SCHEMA = Object.freeze([
  field('fisioterapeutaId', 'Fisioterapeuta', { required: true, control: 'context', rule: 'ID del contexto' }),
  field('activo', 'Activar / Desactivar', { required: true, control: 'action', rule: 'Destino booleano; expectedActive evita doble inversión' }),
]);
