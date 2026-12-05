export const MASTER_CONFIG = Object.freeze({
  patient: { path: '/pacientes', title: 'Pacientes', singular: 'paciente',
    list: 'listPatients', get: 'getPatient', create: 'createPatient', update: 'updatePatient' },
  physio: { path: '/fisioterapeutas', title: 'Fisioterapeutas', singular: 'fisioterapeuta',
    list: 'listPhysiotherapists', get: 'getPhysiotherapist', create: 'createPhysiotherapist', update: 'updatePhysiotherapist' },
  service: { path: '/servicios', title: 'Servicios', singular: 'servicio',
    list: 'listServices', get: 'getService', create: 'createService', update: 'updateService' },
});
export const canManage = (kind, role) => role === 'ADMINISTRADOR'
  || (kind === 'patient' && role === 'RECEPCIONISTA');
export function fieldProps(field) {
  const control = ['textarea', 'checkbox'].includes(field.control) ? field.control : 'input';
  const numeric = field.control === 'number';
  return { name: field.name, label: field.label, control, type: control === 'input' ? field.control : undefined,
    required: field.required, maxLength: !numeric ? field.max ?? undefined : undefined,
    min: numeric || field.control === 'date' ? field.min ?? undefined : undefined,
    max: numeric || field.control === 'date' ? field.max ?? undefined : undefined,
    step: field.step, rows: field.rows, inputMode: field.inputMode,
    placeholder: field.placeholder, helperText: field.helperText,
    autoComplete: field.control === 'password' ? 'new-password' : field.autocomplete };
}
export function formValues(schema, item = {}) {
  return Object.fromEntries(schema.map((f) => [f.name, f.control === 'checkbox'
    ? item[f.name] ?? true
    : f.name === 'precio_base' && item.precioBaseCents !== undefined
      ? `${Math.floor(item.precioBaseCents / 100)}.${String(item.precioBaseCents % 100).padStart(2, '0')}`
      : item[f.name] == null ? '' : String(item[f.name])]));
}
export const clearPasswords = (values) => Object.fromEntries(Object.entries(values).map(
  ([key, value]) => [key, key === 'password1' || key === 'password2' ? '' : value]));
export const money = (cents) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(cents / 100);
export function errorPresentation(error) {
  if (error?.code === 'NOT_FOUND') return { kind: 'empty', title: 'Registro no encontrado', description: 'No existe o no está disponible para tu cuenta.' };
  if (['FORBIDDEN', 'UNAUTHENTICATED', 'POLICY_REQUIRED'].includes(error?.code)) return {
    kind: 'forbidden', title: 'Acceso no permitido', description: error.message };
  return { kind: 'error', title: 'No se pudo completar la operación', description: error?.message || 'Inténtalo de nuevo.' };
}
