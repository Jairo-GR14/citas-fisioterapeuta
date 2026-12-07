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
export const canWriteSchedule = (mode, role) => mode === 'api' && role === 'ADMINISTRADOR';
export function canOpenProfessional(mode, user, id) {
  return mode !== 'api' || user?.role !== 'FISIOTERAPEUTA' || String(user.physiotherapistId) === String(id);
}
export function professionalContact(item, user) {
  if (user?.role !== 'ADMINISTRADOR' &&
      !(user?.role === 'FISIOTERAPEUTA' && String(user.physiotherapistId) === String(item.id))) return null;
  return item.contacto ?? (Object.hasOwn(item, 'email') ? item : null);
}
// Django validates birth dates with timezone.localdate() in this clinic.
export const clinicToday = (now = new Date()) => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(now);
export function apiField(field, today) {
  if (field.name === 'fecha_nacimiento') return { ...field, max: today };
  if (field.name === 'username') return { ...field, helperText: 'Nombre único para iniciar sesión.' };
  if (field.name === 'password1') return { ...field, helperText: 'Al menos 8 caracteres. Evita contraseñas comunes, solo numéricas o similares a los datos de la cuenta.' };
  return field;
}
// API PATCH is partial; omission preserves an unchanged field. Intentionally
// clearing an optional field still sends the empty value.
export const changedFields = (values, initial) => Object.fromEntries(
  Object.entries(values).filter(([name, value]) => value !== initial[name]));
export function fieldProps(field) {
  const control = ['textarea', 'checkbox'].includes(field.control) ? field.control : 'input';
  const numeric = field.control === 'number';
  return { name: field.name, label: field.label, control, type: control === 'input' ? field.control : undefined,
    required: field.required, maxLength: ['text', 'email', 'password', 'textarea'].includes(field.control) ? field.max ?? undefined : undefined,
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
