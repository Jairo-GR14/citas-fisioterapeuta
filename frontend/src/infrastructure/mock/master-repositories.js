import { AppError } from '../../domain/errors.js';
import { REFERENCE_DATE } from '../../domain/dashboard.js';
import { pythonLength } from '../../domain/password-policy.js';

const clone = (v) => structuredClone(v);
const fail = (code, message, fields = {}) => { throw new AppError(code, message, fields); };
const lower = (v) => (v ?? '').toLowerCase();
export function createMasterRepositories({ store, wait }) {
  let serial = 0;
  const get = (rows, id) => rows.find((r) => r.id === id) ?? fail('NOT_FOUND', 'Recurso no disponible.');
  const blocked = (type, id) => store.appointments.some((a) =>
    a[type === 'patients' ? 'patientId' : 'physiotherapistId'] === id
    && (a.status === 'EN_PROCESO' || (['PROGRAMADA', 'CONFIRMADA'].includes(a.status) && a.date >= REFERENCE_DATE)));
  function duplicates(type, data, current) {
    if (type === 'services') {
      if (store.services.some((r) => r.id !== current?.id && lower(r.nombre) === lower(data.nombre))) {
        fail('CONFLICT', 'Ya existe un servicio con ese nombre.', { nombre: 'Ya existe un servicio con ese nombre.' });
      }
      return;
    }
    if (store.accounts.some((a) => a.id !== current?.userId && lower(a.email) === lower(data.email))) {
      fail('CONFLICT', 'Este correo ya está registrado.', { email: 'Este correo ya está registrado.' });
    }
    if (data.username && store.accounts.some((a) => lower(a.username.normalize('NFKC')) === lower(data.username.normalize('NFKC')))) {
      fail('CONFLICT', 'Este nombre de usuario ya existe.', { username: 'Este nombre de usuario ya existe.' });
    }
    if (type === 'physiotherapists' && data.cedula_profesional && store.physiotherapists.some(
      (r) => r.id !== current?.id && lower(r.cedula_profesional) === lower(data.cedula_profesional))) {
      fail('CONFLICT', 'Esta cédula ya está registrada.', { cedula_profesional: 'Esta cédula ya está registrada.' });
    }
  }
  const syncAccount = (row, values) => {
    const account = get(store.accounts, row.userId);
    Object.assign(account, values);
  };
  const port = (type, role) => ({
    async list() { await wait(); return clone(store[type]); },
    async get(id) { await wait(); return clone(get(store[type], id)); },
    async create(data, assertCurrent) {
      await wait(); assertCurrent();
      duplicates(type, data);
      const id = `${type === 'patients' ? 'patient' : type === 'physiotherapists' ? 'physio' : 'service'}-new-${++serial}`;
      let row;
      if (type === 'services') {
        row = { ...data, id, duracion_minutos: data.duracion_minutos ?? 60 };
      } else {
        const username = data.username.normalize('NFKC');
        if (pythonLength(username) > 150) fail('VALIDATION_ERROR', 'El nombre de usuario normalizado supera 150 caracteres.', { username: 'Usa como máximo 150 caracteres tras normalizar.' });
        row = { ...data, username, id, userId: `user-${id}`, profileId: `profile-${id}`,
          activo: true, fecha_registro: `${REFERENCE_DATE}T09:00:00-06:00`,
          ...(type === 'patients' ? { antecedentes_medicos: '' } : {}) };
        store.accounts.push({ id: row.userId, username, email: data.email, role,
          activo: true, profileActivo: true, patientId: type === 'patients' ? id : null,
          physiotherapistId: type === 'physiotherapists' ? id : null });
      }
      store[type].push(row);
      return clone(row);
    },
    async update(id, data, assertCurrent) {
      await wait(); assertCurrent();
      const row = get(store[type], id);
      duplicates(type, data, row);
      const next = type === 'services' ? { ...data, duracion_minutos: data.duracion_minutos ?? row.duracion_minutos } : data;
      Object.assign(row, next);
      if (type !== 'services') row.name = `${row.nombre} ${row.apellidos}`.trim();
      if (type !== 'services') syncAccount(row, { email: row.email, displayName: `${row.nombre} ${row.apellidos}` });
      return clone(row);
    },
    async deactivate(id, assertCurrent) {
      await wait(); assertCurrent();
      const row = get(store[type], id);
      if (blocked(type, id)) fail('CONFLICT', 'No se puede desactivar: tiene citas activas o futuras.');
      row.activo = false;
      syncAccount(row, { activo: false, profileActivo: false });
      return clone(row);
    },
    async setActive(id, activo, expectedActive, assertCurrent) {
      await wait(); assertCurrent();
      const row = get(store[type], id);
      if (row.activo !== expectedActive) fail('CONFLICT', 'El estado cambió. Vuelve a consultar el registro.');
      if (!activo && blocked(type, id)) fail('CONFLICT', 'No se puede desactivar: tiene citas activas o futuras.');
      row.activo = activo;
      syncAccount(row, { activo, profileActivo: activo });
      return clone(row);
    },
    async getSchedule(id) {
      await wait();
      return clone(store.schedules.filter((r) => r.fisioterapeutaId === id && r.activo)
        .sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio)));
    },
  });
  return { patientRepository: port('patients', 'PACIENTE'),
    physiotherapistRepository: port('physiotherapists', 'FISIOTERAPEUTA'),
    serviceRepository: port('services') };
}
