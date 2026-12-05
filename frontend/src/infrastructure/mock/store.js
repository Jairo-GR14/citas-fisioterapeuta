import { DEMO_ACCOUNTS, MOCK_FIXTURES } from './fixtures.js';

// One private, instance-local source of truth. Never exported through services.
export function createMockStore(fixtures = MOCK_FIXTURES) {
  const data = structuredClone(fixtures);
  const accounts = DEMO_ACCOUNTS.map(({ password: _discard, ...a }) => ({
    ...a, email: `${a.username}@example.invalid`, activo: true, profileActivo: true,
  }));
  const enrich = (rows, type) => rows.map((row, i) => {
    const userId = type === 'patient' && i === 0 ? 'demo-patient'
      : type === 'physio' && i === 0 ? 'demo-physio' : `user-${row.id}`;
    if (!accounts.some((a) => a.id === userId)) accounts.push({
      id: userId, username: `${type}.ficticio${i + 1}`, email: `${type}${i + 1}@example.invalid`,
      role: type === 'patient' ? 'PACIENTE' : 'FISIOTERAPEUTA', activo: true, profileActivo: true,
      patientId: type === 'patient' ? row.id : null, physiotherapistId: type === 'physio' ? row.id : null,
    });
    const account = accounts.find((a) => a.id === userId);
    return { nombre: row.name ?? 'Persona ficticia', apellidos: `Demo ${i + 1}`,
      username: account.username, email: account.email, telefono: '', activo: true,
      fecha_nacimiento: null, direccion: '', contacto_emergencia: '', telefono_emergencia: '',
      antecedentes_medicos: 'Antecedente de demostración ficticio.',
      especialidad: 'Fisioterapia de demostración', cedula_profesional: `DEMO-${i + 1}`,
      descripcion: '', fecha_registro: '2026-12-01T09:00:00-06:00',
      ...row, userId, profileId: `profile-${row.id}` };
  });
  const store = {
    patients: enrich(data.patients ?? [], 'patient'),
    physiotherapists: enrich(data.physiotherapists ?? [], 'physio'),
    services: data.services ?? [], schedules: data.schedules ?? [],
    appointments: data.appointments ?? [],
    consultations: data.consultations ?? [], treatments: data.treatments ?? [],
    progress: data.progress ?? [], indications: data.indications ?? [], ratings: data.ratings ?? [], accounts,
  };
  // Test fixtures may override account activity without introducing credentials.
  for (const override of data.accounts ?? []) {
    const found = accounts.find((a) => a.id === override.id);
    if (found) Object.assign(found, override);
    else accounts.push(override);
  }
  return store;
}
