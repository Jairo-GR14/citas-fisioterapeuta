// Identificadores estables de la suite. No se añaden atributos al código funcional:
// se usan los nombres accesibles y las rutas reales ya publicadas por la interfaz.
export const SEL = Object.freeze({
  searchPatients: 'Buscar pacientes',
  searchPhysios: 'Buscar fisioterapeutas',
  searchServices: 'Buscar servicios',
  searchAppointments: 'Buscar nombre o servicio',
  date: 'Fecha',
  state: /^Estado/,
  bookingTime: /^Hora disponible/,
  bookingPatient: /^Paciente/,
  bookingPhysio: /^Fisioterapeuta/,
  bookingService: /^Servicio/,
  bookingReason: /^Motivo de consulta/,
  scheduleDay: /^Día/,
  scheduleStart: 'Hora de inicio',
  scheduleEnd: 'Hora de fin',
  agendaDate: 'Consultar fecha',
});
