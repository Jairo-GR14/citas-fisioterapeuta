export const dashboardVariants = Object.freeze({
  ADMINISTRADOR: {
    title: 'Panel de Administración', eyebrow: 'Administración general',
    description: 'Una vista general de la clínica, sus profesionales y su actividad.',
    agendaTitle: 'Citas recientes', agendaDescription: 'Últimas citas registradas, en orden de creación.',
    empty: 'No hay citas registradas.',
    modulesTitle: 'Gestión del sistema',
    modules: ['Usuarios y permisos', 'Pacientes', 'Fisioterapeutas', 'Citas', 'Precios y servicios', 'Reportes'],
  },
  RECEPCIONISTA: {
    title: 'Panel de Recepción', eyebrow: 'Gestión administrativa',
    description: 'Consulta las citas del día y el resumen de pacientes y citas pendientes.',
    agendaTitle: 'Agenda del día', agendaDescription: 'Citas de la fecha de demostración, sin canceladas y ordenadas por hora.',
    empty: 'No hay citas programadas para este día.',
    modulesTitle: 'Gestión de recepción',
    modules: ['Registrar paciente', 'Agendar cita', 'Consultar pacientes'],
  },
  FISIOTERAPEUTA: {
    title: 'Panel del Fisioterapeuta', eyebrow: 'Tu jornada de trabajo',
    description: 'Tus citas del día, pacientes atendidos y próxima atención.',
    agendaTitle: 'Mis citas del día', agendaDescription: 'Solo tus citas de la fecha de demostración, sin canceladas y ordenadas por hora.',
    empty: 'No tienes citas programadas para este día.',
    modulesTitle: 'Gestión clínica',
    modules: ['Mis pacientes', 'Seguimientos', 'Tratamientos'],
  },
  PACIENTE: {
    title: 'Panel del Paciente', eyebrow: 'Tu espacio personal',
    description: 'Consulta tus próximas sesiones y el resumen de tus citas.',
    agendaTitle: 'Mis próximas citas', agendaDescription: 'Tus citas futuras programadas o confirmadas, ordenadas por fecha y hora.',
    empty: 'No tienes próximas citas programadas.',
    modulesTitle: 'Tus próximos módulos',
    modules: ['Agendar cita', 'Mi progreso', 'Mis indicaciones', 'Mis calificaciones'],
  },
});

// Calendar dates are rendered directly: never parsed as UTC or shifted by a timezone.
export function formatLocalDate(value) {
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

export function formatCurrency(cents) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(cents / 100);
}

export function formatMetric(metric) {
  return metric.format === 'currency'
    ? `${formatCurrency(metric.value)} MXN`
    : new Intl.NumberFormat('es-MX').format(metric.value);
}

export const appointmentStates = Object.freeze({
  PROGRAMADA: { label: 'Programada', tone: 'info' },
  CONFIRMADA: { label: 'Confirmada', tone: 'success' },
  EN_PROCESO: { label: 'En proceso', tone: 'warning' },
  FINALIZADA: { label: 'Finalizada', tone: 'neutral' },
  CANCELADA: { label: 'Cancelada', tone: 'danger' },
});
