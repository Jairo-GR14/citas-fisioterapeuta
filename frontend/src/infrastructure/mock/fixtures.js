import { ROLES } from '../../domain/roles.js';

// PUBLIC demonstration credentials. Not production accounts or secrets.
export const DEMO_ACCOUNTS = Object.freeze([
  { username: 'admin.demo', password: 'Demo123!', id: 'demo-admin', displayName: 'Administración demo', role: ROLES.ADMINISTRADOR, patientId: null, physiotherapistId: null },
  { username: 'recepcion.demo', password: 'Demo123!', id: 'demo-reception', displayName: 'Recepción demo', role: ROLES.RECEPCIONISTA, patientId: null, physiotherapistId: null },
  { username: 'fisio.demo', password: 'Demo123!', id: 'demo-physio', displayName: 'Profesional demo', role: ROLES.FISIOTERAPEUTA, patientId: null, physiotherapistId: 'physio-1' },
  { username: 'paciente.demo', password: 'Demo123!', id: 'demo-patient', displayName: 'Paciente demo', role: ROLES.PACIENTE, patientId: 'patient-1', physiotherapistId: null },
].map(Object.freeze));

const patients = Array.from({ length: 5 }, (_, i) => ({ id: `patient-${i + 1}`, name: `Paciente ficticio ${i + 1}` }));
const physiotherapists = Array.from({ length: 5 }, (_, i) => ({ id: `physio-${i + 1}`, name: `Profesional ficticio ${i + 1}` }));
const rows = [
  [1, 1, '2026-12-04', '10:00', 'CONFIRMADA', 40000],
  [2, 1, '2026-12-04', '11:00', 'PROGRAMADA', 35000],
  [1, 1, '2026-12-03', '10:00', 'FINALIZADA', 35000],
  [1, 2, '2026-12-05', '10:00', 'PROGRAMADA', 50000],
  [3, 2, '2026-12-04', '12:00', 'CANCELADA', 40000],
  [4, 3, '2026-12-04', '08:00', 'EN_PROCESO', 50000],
  [2, 1, '2026-12-02', '11:00', 'FINALIZADA', 35000],
  [5, 4, '2026-12-06', '09:00', 'CONFIRMADA', 40000],
  [1, 1, '2026-12-01', '10:00', 'FINALIZADA', 35000],
  [3, 5, '2026-12-04', '09:00', 'PROGRAMADA', 35000],
];
const appointments = rows.map(([p, f, date, time, status, estimatedCostCents], i) => ({
  id: `appointment-${i + 1}`, patientId: `patient-${p}`, patientName: patients[p - 1].name,
  physiotherapistId: `physio-${f}`, physiotherapistName: physiotherapists[f - 1].name,
  date, time, status, estimatedCostCents, duracion_minutos: estimatedCostCents === 50000 ? 90 : 60, createdOrder: i + 1,
  serviceName: estimatedCostCents === 40000 ? 'Valoración inicial' : estimatedCostCents === 50000 ? 'Terapia especializada' : 'Sesión general',
}));
const services = [
  ['Valoración inicial', 40000, 60], ['Sesión general', 35000, 60],
  ['Terapia especializada', 50000, 90], ['Movilidad de referencia', 25000, 45],
  ['Servicio ficticio inactivo', 30000, 30],
].map(([nombre, precioBaseCents, duracion_minutos], i) => Object.freeze({
  id: `service-${i + 1}`, nombre, descripcion: 'Servicio exclusivamente ficticio de demostración.',
  precioBaseCents, duracion_minutos, activo: i !== 4,
}));
const schedules = physiotherapists.flatMap((p, i) => [
  { id: `schedule-${i + 1}-1`, fisioterapeutaId: p.id, dia_semana: 1, hora_inicio: '09:00', hora_fin: '13:00', activo: true },
  { id: `schedule-${i + 1}-5`, fisioterapeutaId: p.id, dia_semana: 5, hora_inicio: '08:00', hora_fin: '16:00', activo: true },
  { id: `schedule-${i + 1}-6`, fisioterapeutaId: p.id, dia_semana: 6, hora_inicio: '09:00', hora_fin: '13:00', activo: i === 1 },
  ...(i === 3 ? [{ id: 'schedule-4-7', fisioterapeutaId: p.id, dia_semana: 7, hora_inicio: '09:00', hora_fin: '13:00', activo: true }] : []),
].map(Object.freeze));
// Strictly fictional clinical samples for the two historical appointments of the demo patient.
const consultations = [
  { id: 'consultation-1', appointmentId: 'appointment-3', patientId: 'patient-1', physiotherapistId: 'physio-1', fecha: '2026-12-03',
    valoracion_inicial: 'Valoración simulada para capacitación.', diagnostico: 'Ejemplo sin significado clínico.',
    informacion_atencion: 'Actividad de demostración.', observaciones: 'Sin datos de una persona real.', revision: 1 },
  { id: 'consultation-2', appointmentId: 'appointment-9', patientId: 'patient-1', physiotherapistId: 'physio-1', fecha: '2026-12-01',
    valoracion_inicial: 'Ejemplo de valoración anterior.', diagnostico: 'Solo información ficticia.',
    informacion_atencion: 'Atención de prueba.', observaciones: '', revision: 1 },
];
const treatments = [
  { id: 'treatment-1', consultationId: 'consultation-1', patientId: 'patient-1', physiotherapistId: 'physio-1',
    nombre: 'Tratamiento de ejemplo', descripcion: 'Actividad ilustrativa sin prescripción médica.',
    objetivo: 'Mostrar el seguimiento del tratamiento en el prototipo.',
    fecha_inicio: '2026-12-03', fecha_fin: null, activo: true, revision: 1 },
];
const progress = [
  { id: 'progress-1', consultationId: 'consultation-2', patientId: 'patient-1', physiotherapistId: 'physio-1', fecha: '2026-12-01',
    movilidad: 'Movilidad ficticia inicial.', nivel_dolor: 5, ejercicios_realizados: 'Ejemplo de registro previo.',
    avances: 'Primera medición simulada.', observaciones: '', recomendaciones: 'Solo demostración.', revision: 1 },
  { id: 'progress-2', consultationId: 'consultation-1', patientId: 'patient-1', physiotherapistId: 'physio-1', fecha: '2026-12-03',
    movilidad: 'Movilidad ficticia de seguimiento.', nivel_dolor: 3, ejercicios_realizados: 'Ejercicios simulados.',
    avances: 'Evolución ficticia en el prototipo.', observaciones: '', recomendaciones: 'Sin indicación clínica real.', revision: 1 },
];
export const MOCK_FIXTURES = Object.freeze({
  patients: Object.freeze(patients.map(Object.freeze)),
  physiotherapists: Object.freeze(physiotherapists.map(Object.freeze)),
  appointments: Object.freeze(appointments.map(Object.freeze)),
  services: Object.freeze(services),
  schedules: Object.freeze(schedules),
  consultations: Object.freeze(consultations.map(Object.freeze)),
  treatments: Object.freeze(treatments.map(Object.freeze)),
  progress: Object.freeze(progress.map(Object.freeze)),
});
