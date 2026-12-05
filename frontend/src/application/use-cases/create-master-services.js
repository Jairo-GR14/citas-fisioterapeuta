import { AppError } from '../../domain/errors.js';
import { REFERENCE_DATE } from '../../domain/dashboard.js';
import { validatePatientCreate, validatePatientEdit } from '../../domain/schemas/patients.js';
import { validatePhysiotherapistCreate, validatePhysiotherapistEdit } from '../../domain/schemas/physiotherapists.js';
import { validateServiceInput } from '../../domain/schemas/services.js';

const A = 'ADMINISTRADOR'; const R = 'RECEPCIONISTA'; const F = 'FISIOTERAPEUTA'; const P = 'PACIENTE';
const fail = (code, message, fields) => { throw new AppError(code, message, fields); };
const select = (value, keys) => Object.fromEntries(keys.filter((k) => Object.hasOwn(value, k)).map((k) => [k, value[k]]));
const general = ['id', 'nombre', 'apellidos', 'username', 'email', 'telefono', 'activo'];
const professional = ['id', 'nombre', 'apellidos', 'especialidad', 'cedula_profesional', 'activo'];
const service = ['id', 'nombre', 'descripcion', 'precioBaseCents', 'duracion_minutos', 'activo'];
const displayName = (row) => `${row.nombre} ${row.apellidos}`.trim();
const envelope = (item) => ({ item, mode: 'mock', referenceDate: REFERENCE_DATE });
const listEnvelope = (items) => ({ items, mode: 'mock', referenceDate: REFERENCE_DATE });
const sort = (a, b) => a.nombre.localeCompare(b.nombre) || a.id.localeCompare(b.id);

export function createMasterUseCases({ patientRepository, physiotherapistRepository, serviceRepository,
  sessionRepository, masterContextRepository, getGeneration }) {
  async function actor() {
    const generation = getGeneration();
    const session = await sessionRepository.getSession();
    if (!session) fail('UNAUTHENTICATED', 'Inicia sesión para consultar los registros.');
    const user = session.user;
    const assertCurrent = () => {
      if (generation !== getGeneration()) fail('UNAUTHENTICATED', 'La sesión cambió. Vuelve a consultar.');
      masterContextRepository.assertSession(user.id);
    };
    assertCurrent();
    if (![A, R, F, P].includes(user.role)) fail('FORBIDDEN', 'Rol no autorizado.');
    return { user, assertCurrent };
  }
  const allow = (ctx, roles) => {
    if (!roles.includes(ctx.user.role)) fail('FORBIDDEN', 'No tienes permiso para esta operación.');
  };
  async function read(ctx, operation) {
    try { const value = await operation(); ctx.assertCurrent(); return value; }
    catch (error) { ctx.assertCurrent(); throw error; }
  }
  const account = (row) => masterContextRepository.getAccount(row.userId);
  const active = (row) => { const a = account(row); return row.activo && a?.activo && a?.profileActivo; };
  function patientVisible(row, ctx, own = true) {
    const u = ctx.user;
    return [A, R].includes(u.role) || (u.role === P && own && u.patientId === row.id)
      || (u.role === F && masterContextRepository.getRelations().some(
        (a) => a.patientId === row.id && a.physiotherapistId === u.physiotherapistId));
  }
  function physioVisible(row, ctx) { return ctx.user.role === A || active(row); }
  function patientDTO(row, ctx, detail) {
    const dto = { ...select(row, general), displayName: displayName(row) };
    if (detail) {
      Object.assign(dto, select(row, ['fecha_nacimiento', 'direccion', 'contacto_emergencia', 'telefono_emergencia']));
      if ([F, P].includes(ctx.user.role)) dto.antecedentes_medicos = row.antecedentes_medicos;
    }
    return dto;
  }
  function physioDTO(row, ctx, detail) {
    const dto = { ...select(row, professional), displayName: displayName(row) };
    if (detail) {
      Object.assign(dto, select(row, ['descripcion', 'fecha_registro']));
      if (ctx.user.role === A || (ctx.user.role === F && ctx.user.physiotherapistId === row.id)) {
        Object.assign(dto, select(row, ['email', 'telefono']));
      }
      if (ctx.user.role === A) dto.username = row.username;
    }
    return dto;
  }
  function validation(data, validate, ctx, patient = false) {
    if (patient && data && Object.hasOwn(data, 'antecedentes_medicos')) {
      fail(ctx.user.role === A ? 'POLICY_REQUIRED' : 'FORBIDDEN', 'No está autorizado modificar antecedentes médicos.');
    }
    const result = validate(data);
    if (!result.valid) fail('VALIDATION_ERROR', 'Revisa los campos.', result.errors);
    // Credentials are transient input-only, never cross repository boundary.
    const { password1: _p1, password2: _p2, ...safe } = result.values;
    return safe;
  }
  function visible(row, condition) {
    if (!condition) fail('NOT_FOUND', 'Recurso no disponible.');
    return row;
  }
  const query = (rows, buscar, keys) => {
    if (typeof buscar !== 'string') fail('VALIDATION_ERROR', 'La búsqueda debe ser texto.');
    const term = buscar.trim().toLowerCase();
    return rows.filter((r) => keys.some((k) => String(r[k] ?? '').toLowerCase().includes(term))).sort(sort);
  };
  return Object.freeze({
    async listPatients({ buscar = '' } = {}) {
      const ctx = await actor(); allow(ctx, [A, R, F]);
      const rows = await read(ctx, () => patientRepository.list());
      return listEnvelope(query(rows.filter((r) => patientVisible(r, ctx, false)), buscar,
        ['nombre', 'apellidos', 'username', 'email', 'telefono']).map((r) => patientDTO(r, ctx, false)));
    },
    async getPatient({ id }) {
      const ctx = await actor();
      const row = await read(ctx, () => patientRepository.get(id));
      visible(row, patientVisible(row, ctx));
      return envelope(patientDTO(row, ctx, true));
    },
    async createPatient({ data }) {
      const ctx = await actor(); allow(ctx, [A, R]);
      const safe = validation(data, validatePatientCreate, ctx, true);
      return envelope(patientDTO(await read(ctx, () => patientRepository.create(safe, ctx.assertCurrent)), ctx, true));
    },
    async updatePatient({ id, data }) {
      const ctx = await actor(); allow(ctx, [A, R]);
      const safe = validation(data, validatePatientEdit, ctx, true);
      return envelope(patientDTO(await read(ctx, () => patientRepository.update(id, safe, ctx.assertCurrent)), ctx, true));
    },
    async deactivatePatient({ id }) {
      const ctx = await actor(); allow(ctx, [A]);
      return envelope(patientDTO(await read(ctx, () => patientRepository.deactivate(id, ctx.assertCurrent)), ctx, true));
    },
    async listPhysiotherapists({ buscar = '' } = {}) {
      const ctx = await actor();
      const rows = await read(ctx, () => physiotherapistRepository.list());
      return listEnvelope(query(rows.filter((r) => physioVisible(r, ctx)), buscar,
        ['nombre', 'apellidos', 'especialidad', 'cedula_profesional']).map((r) => physioDTO(r, ctx, false)));
    },
    async getPhysiotherapist({ id }) {
      const ctx = await actor();
      const row = await read(ctx, () => physiotherapistRepository.get(id));
      visible(row, physioVisible(row, ctx));
      return envelope(physioDTO(row, ctx, true));
    },
    async getPhysiotherapistSchedule({ id }) {
      const ctx = await actor();
      const row = await read(ctx, () => physiotherapistRepository.get(id));
      visible(row, physioVisible(row, ctx));
      const rows = await read(ctx, () => physiotherapistRepository.getSchedule(id));
      return listEnvelope(rows.map((r) => select(r, ['id', 'dia_semana', 'hora_inicio', 'hora_fin', 'activo'])));
    },
    async createPhysiotherapist({ data }) {
      const ctx = await actor(); allow(ctx, [A]);
      const safe = validation(data, validatePhysiotherapistCreate, ctx);
      return envelope(physioDTO(await read(ctx, () => physiotherapistRepository.create(safe, ctx.assertCurrent)), ctx, true));
    },
    async updatePhysiotherapist({ id, data }) {
      const ctx = await actor(); allow(ctx, [A]);
      const safe = validation(data, validatePhysiotherapistEdit, ctx);
      return envelope(physioDTO(await read(ctx, () => physiotherapistRepository.update(id, safe, ctx.assertCurrent)), ctx, true));
    },
    async setPhysiotherapistActive({ id, activo, expectedActive }) {
      const ctx = await actor(); allow(ctx, [A]);
      if (typeof activo !== 'boolean' || typeof expectedActive !== 'boolean') fail('VALIDATION_ERROR', 'Indica el estado esperado y el nuevo estado.');
      return envelope(physioDTO(await read(ctx, () => physiotherapistRepository.setActive(id, activo, expectedActive, ctx.assertCurrent)), ctx, true));
    },
    async listServices({ buscar = '' } = {}) {
      const ctx = await actor();
      const rows = await read(ctx, () => serviceRepository.list());
      return listEnvelope(query(rows.filter((r) => ctx.user.role === A || r.activo), buscar,
        ['nombre', 'descripcion']).map((r) => select(r, service)));
    },
    async getService({ id }) {
      const ctx = await actor();
      const row = await read(ctx, () => serviceRepository.get(id));
      visible(row, ctx.user.role === A || row.activo);
      return envelope(select(row, service));
    },
    async createService({ data }) {
      const ctx = await actor(); allow(ctx, [A]);
      const safe = validation(data, validateServiceInput, ctx);
      return envelope(select(await read(ctx, () => serviceRepository.create(safe, ctx.assertCurrent)), service));
    },
    async updateService({ id, data }) {
      const ctx = await actor(); allow(ctx, [A]);
      const safe = validation(data, validateServiceInput, ctx);
      return envelope(select(await read(ctx, () => serviceRepository.update(id, safe, ctx.assertCurrent)), service));
    },
  });
}
