import { ROLES } from './roles.js';
import { AppError } from './errors.js';

export const REFERENCE_DATE = '2026-12-04';
export const REFERENCE_TIME = '09:00';
const pending = (c) => ['PROGRAMADA', 'CONFIRMADA'].includes(c.status)
  && `${c.date}T${c.time}` >= `${REFERENCE_DATE}T${REFERENCE_TIME}`;
const byTime = (a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`);

// Pure projection of authorized fictitious data; no clinical content.
export function deriveDashboard(snapshot, user, scenario = 'default') {
  if (!Object.values(ROLES).includes(user.role)) throw new AppError('FORBIDDEN', 'Rol no autorizado.');
  const own = snapshot.appointments.filter((c) => {
    if (user.role === ROLES.PACIENTE) return c.patientId === user.patientId;
    if (user.role === ROLES.FISIOTERAPEUTA) return c.physiotherapistId === user.physiotherapistId;
    return true;
  });
  const today = own.filter((c) => c.date === REFERENCE_DATE && c.status !== 'CANCELADA').sort(byTime);
  const future = own.filter(pending).sort(byTime);
  const completed = own.filter((c) => c.status === 'FINALIZADA');
  const metrics = [];
  const metric = (id, label, value, helperText, format = 'number') =>
    metrics.push({ id, label, value, format, helperText });
  const todayMetric = () => metric('citas_hoy', 'Citas de hoy', today.length, 'Fecha de demostración; excluye canceladas.');
  const patientsMetric = () => metric('total_pacientes', 'Pacientes', snapshot.patients.length, 'Registros ficticios del catálogo.');
  const pendingMetric = () => metric('citas_pendientes', 'Citas pendientes', future.length, 'Programadas o confirmadas desde la hora de referencia.');
  let appointments = today;
  let nextAppointment = null;
  switch (user.role) {
    case ROLES.ADMINISTRADOR:
      patientsMetric();
      metric('total_fisioterapeutas', 'Fisioterapeutas', snapshot.physiotherapists.length, 'Registros ficticios del catálogo.');
      todayMetric();
      metric('ingreso_estimado', 'Proyección estimada', future.reduce((n, c) => n + c.estimatedCostCents, 0),
        'Estimación de citas futuras; no son pagos cobrados.', 'currency');
      appointments = [...own].sort((a, b) => b.createdOrder - a.createdOrder).slice(0, 10);
      break;
    case ROLES.RECEPCIONISTA:
      todayMetric(); patientsMetric(); pendingMetric();
      break;
    case ROLES.FISIOTERAPEUTA:
      todayMetric();
      metric('pacientes_atendidos', 'Pacientes atendidos', new Set(completed.map((c) => c.patientId)).size,
        'Pacientes distintos con citas propias finalizadas.');
      pendingMetric(); nextAppointment = future[0] ?? null;
      break;
    case ROLES.PACIENTE:
      pendingMetric();
      metric('citas_completadas', 'Citas completadas', completed.length, 'Citas propias finalizadas.');
      appointments = future; nextAppointment = future[0] ?? null;
      break;
  }
  return { role: user.role, mode: 'mock', referenceDate: REFERENCE_DATE,
    referenceTime: REFERENCE_TIME, metrics, appointments, nextAppointment, scenario };
}
