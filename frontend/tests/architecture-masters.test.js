import test from 'node:test';
import assert from 'node:assert/strict';
import { createServices } from '../src/di/container.js';
import { MOCK_FIXTURES, DEMO_ACCOUNTS } from '../src/infrastructure/mock/fixtures.js';
import { PATIENT_CREATE_SCHEMA, PATIENT_EDIT_SCHEMA, validatePatientCreate, validatePatientEdit } from '../src/domain/schemas/patients.js';
import { PHYSIOTHERAPIST_CREATE_SCHEMA, PHYSIOTHERAPIST_EDIT_SCHEMA, validatePhysiotherapistEdit } from '../src/domain/schemas/physiotherapists.js';
import { SERVICE_SCHEMA, validateServiceInput } from '../src/domain/schemas/services.js';
import { PATIENT_DEACTIVATE_SCHEMA, PHYSIOTHERAPIST_STATUS_SCHEMA } from '../src/domain/schemas/master-status.js';
import { createMockStore } from '../src/infrastructure/mock/store.js';
import { createMasterRepositories } from '../src/infrastructure/mock/master-repositories.js';

const code = (c) => (e) => { assert.equal(e.code, c); assert.ok(e.message); return true; };
const credentials = (i) => ({ username: DEMO_ACCOUNTS[i].username, password: DEMO_ACCOUNTS[i].password });
const data = (extra = {}) => ({ nombre: 'Nombre ficticio', apellidos: 'Prueba', email: 'nuevo@example.invalid', telefono: '', ...extra });
const patientData = (extra = {}) => data({ fecha_nacimiento: '', direccion: '', contacto_emergencia: '', telefono_emergencia: '', ...extra });
const physioData = (extra = {}) => data({ especialidad: '', cedula_profesional: 'QA-CED-NUEVA', descripcion: '', ...extra });
const keys = { username: 'cuenta.nueva', password1: 'Zorro!972Luna', password2: 'Zorro!972Luna' };
const serviceData = (extra = {}) => ({ nombre: 'Servicio nuevo', descripcion: '', precio_base: '19.99', duracion_minutos: '', activo: true, ...extra });
async function appAs(i = 0, options = {}) {
  const app = createServices({ sleep: async () => {}, ...options });
  await app.login(credentials(i));
  return app;
}

test('all approved schemas have complete immutable metadata, no admin clinical fields', () => {
  for (const schema of [PATIENT_CREATE_SCHEMA, PATIENT_EDIT_SCHEMA, PHYSIOTHERAPIST_CREATE_SCHEMA,
    PHYSIOTHERAPIST_EDIT_SCHEMA, SERVICE_SCHEMA, PATIENT_DEACTIVATE_SCHEMA, PHYSIOTHERAPIST_STATUS_SCHEMA]) {
    assert.ok(Object.isFrozen(schema));
    for (const f of schema) {
      assert.ok(Object.isFrozen(f));
      for (const k of ['name', 'label', 'control', 'required', 'min', 'max', 'pattern', 'rule', 'placeholder', 'helperText', 'errorMessages']) assert.ok(Object.hasOwn(f, k));
    }
    assert.ok(!schema.some((f) => f.name === 'antecedentes_medicos'));
  }
});

test('patient validation: optional nulls, Unicode length, no phone regex, future/calendar/type/extra rejection', () => {
  assert.equal(validatePatientEdit(patientData({ telefono: 'extensión X' })).valid, true);
  assert.equal(validatePatientEdit(patientData({ nombre: '😀'.repeat(150) })).valid, true);
  assert.ok(validatePatientEdit(patientData({ nombre: 'x'.repeat(151) })).errors.nombre);
  assert.ok(validatePatientEdit(patientData({ nombre: '   ' })).errors.nombre);
  assert.ok(validatePatientEdit(patientData({ nombre: {} })).errors.nombre);
  for (const fecha_nacimiento of ['2026-12-05', '2026-02-30', '0000-01-01', 'not-date']) {
    assert.ok(validatePatientEdit(patientData({ fecha_nacimiento })).errors.fecha_nacimiento);
  }
  assert.equal(validatePatientEdit(patientData()).values.fecha_nacimiento, null);
  assert.ok(validatePatientEdit(patientData({ rol: 'ADMINISTRADOR' })).errors.rol);
  assert.ok(validatePatientCreate(patientData({ ...keys, password2: 'other' })).errors.password2);
  assert.equal(validatePatientCreate(patientData({ ...keys, password1: ` ${keys.password1} `, password2: keys.password2 })).valid, true);
});

test('physiotherapist email final254, required cédula/free description and no credential edit', () => {
  const email254 = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(61)}`;
  assert.equal(email254.length, 254);
  assert.equal(validatePhysiotherapistEdit(physioData({ email: email254 })).valid, true);
  assert.ok(validatePhysiotherapistEdit(physioData({ email: `a${email254}` })).errors.email);
  assert.ok(validatePhysiotherapistEdit(physioData({ cedula_profesional: 'x'.repeat(51) })).errors.cedula_profesional);
  for (const cedula_profesional of ['', '   ', null, undefined]) {
    assert.ok(validatePhysiotherapistEdit(physioData({ cedula_profesional })).errors.cedula_profesional);
  }
  assert.equal(validatePhysiotherapistEdit(physioData({ descripcion: 'x'.repeat(10000) })).valid, true);
  assert.ok(validatePhysiotherapistEdit(physioData({ username: 'bad' })).errors.username);
});

test('decimal cents precision, numeric bounds, duration optional and integer limits', () => {
  for (const [text, cents] of [['0.01', 1], ['19.9', 1990], ['999999.99', 99999999]]) {
    assert.equal(validateServiceInput(serviceData({ precio_base: text })).values.precioBaseCents, cents);
  }
  for (const precio_base of ['0', '0.00', '-1', '1.001', '1000000', 'NaN', 'Infinity', '1e2', '1,00']) assert.equal(validateServiceInput(serviceData({ precio_base })).valid, false);
  for (const duracion_minutos of ['15', 45, '480', '']) assert.equal(validateServiceInput(serviceData({ duracion_minutos })).valid, true);
  for (const duracion_minutos of ['14', '481', '1.5', '45.0', '-1', true]) assert.equal(validateServiceInput(serviceData({ duracion_minutos })).valid, false);
  assert.equal(validateServiceInput(serviceData({ activo: false })).valid, true);
});

test('all new services reject missing session without exposing data', async () => {
  const app = createServices({ sleep: async () => {} });
  for (const name of ['listPatients', 'getPatient', 'createPatient', 'updatePatient', 'deactivatePatient',
    'listPhysiotherapists', 'getPhysiotherapist', 'getPhysiotherapistSchedule', 'createPhysiotherapist',
    'updatePhysiotherapist', 'setPhysiotherapistActive', 'listServices', 'getService', 'createService', 'updateService']) {
    await assert.rejects(app[name]({ id: 'unknown', data: {} }), code('UNAUTHENTICATED'));
  }
});

test('A/R patient management without clinical, F related/P own read-only and no P list', async () => {
  const admin = await appAs(0); const reception = await appAs(1); const physio = await appAs(2); const patient = await appAs(3);
  for (const app of [admin, reception]) {
    assert.equal((await app.listPatients()).items.length, 5);
    assert.ok(!Object.hasOwn((await app.getPatient({ id: 'patient-1' })).item, 'antecedentes_medicos'));
  }
  await assert.rejects(admin.updatePatient({ id: 'patient-1', data: patientData({ antecedentes_medicos: 'x' }) }), code('POLICY_REQUIRED'));
  await assert.rejects(reception.updatePatient({ id: 'patient-1', data: patientData({ antecedentes_medicos: 'x' }) }), code('FORBIDDEN'));
  assert.deepEqual((await physio.listPatients()).items.map((p) => p.id), ['patient-1', 'patient-2']);
  assert.ok((await physio.getPatient({ id: 'patient-1' })).item.antecedentes_medicos);
  await assert.rejects(physio.getPatient({ id: 'patient-3' }), code('NOT_FOUND'));
  assert.ok((await patient.getPatient({ id: 'patient-1' })).item.antecedentes_medicos);
  await assert.rejects(patient.getPatient({ id: 'patient-2' }), code('NOT_FOUND'));
  await assert.rejects(patient.listPatients(), code('FORBIDDEN'));
  for (const app of [physio, patient]) await assert.rejects(app.updatePatient({ id: 'patient-1', data: patientData() }), code('FORBIDDEN'));
});

test('R restricted professional reads: active-only public DTO, management exclusively A', async () => {
  const fixtures = structuredClone(MOCK_FIXTURES); fixtures.physiotherapists[4].activo = false;
  const reception = await appAs(1, { fixtures });
  assert.equal((await reception.listPhysiotherapists()).items.length, 4);
  const item = (await reception.getPhysiotherapist({ id: 'physio-1' })).item;
  for (const key of ['email', 'telefono', 'username', 'userId', 'profileId', 'antecedentes_medicos']) assert.ok(!Object.hasOwn(item, key));
  await assert.rejects(reception.getPhysiotherapist({ id: 'physio-5' }), code('NOT_FOUND'));
  for (const name of ['createPhysiotherapist', 'updatePhysiotherapist', 'setPhysiotherapistActive']) {
    await assert.rejects(reception[name]({ id: 'physio-1', data: physioData(keys), activo: false, expectedActive: true }), code('FORBIDDEN'));
  }
  const physio = await appAs(2);
  assert.ok(Object.hasOwn((await physio.getPhysiotherapist({ id: 'physio-1' })).item, 'email'));
  assert.ok(!Object.hasOwn((await physio.getPhysiotherapist({ id: 'physio-2' })).item, 'email'));
  const admin = await appAs(0, { fixtures });
  assert.equal((await admin.listPhysiotherapists()).items.length, 5);
  assert.ok(Object.hasOwn((await admin.getPhysiotherapist({ id: 'physio-5' })).item, 'email'));
});

test('schedule DTO active-only sorted reference jornadas, no slots nor contact', async () => {
  for (let i = 0; i < 4; i++) {
    const app = await appAs(i);
    const result = await app.getPhysiotherapistSchedule({ id: 'physio-1' });
    assert.equal(result.referenceDate, '2026-12-04');
    assert.deepEqual(result.items.map((j) => j.dia_semana), [1, 5]);
    for (const row of result.items) assert.deepEqual(Object.keys(row), ['id', 'dia_semana', 'hora_inicio', 'hora_fin', 'activo']);
    assert.ok(result.items.every((r) => r.activo && /^\d\d:\d\d$/.test(r.hora_inicio)));
  }
});

test('triple activity affects professional visibility and demos authenticated from live store', async () => {
  for (const flag of ['activo', 'profileActivo']) {
    const fixtures = structuredClone(MOCK_FIXTURES);
    fixtures.accounts = [{ id: 'demo-physio', [flag]: false }];
    const app = await appAs(1, { fixtures });
    await assert.rejects(app.getPhysiotherapist({ id: 'physio-1' }), code('NOT_FOUND'));
    await assert.rejects(app.getPhysiotherapistSchedule({ id: 'physio-1' }), code('NOT_FOUND'));
    await assert.rejects(app.login(credentials(2)), code('INVALID_CREDENTIALS'));
  }
});

test('search only source-backed fields, visibility before search and empty queries', async () => {
  const app = await appAs(0);
  assert.equal((await app.listPatients({ buscar: 'PACIENTE.DEMO' })).items.length, 1);
  assert.equal((await app.listPatients({ buscar: '  ' })).items.length, 5);
  assert.equal((await app.listPhysiotherapists({ buscar: 'DEMO-2' })).items[0].id, 'physio-2');
  assert.equal((await app.listPhysiotherapists({ buscar: 'fisio.demo@example.invalid' })).items.length, 0);
  assert.equal((await app.listServices({ buscar: 'imposible' })).items.length, 0);
});

test('create patient has atomic account/profile, global duplicates, no new login and no password output', async () => {
  const app = await appAs(1);
  const result = await app.createPatient({ data: patientData(keys) });
  assert.ok(result.item.id);
  assert.ok(!JSON.stringify(result).includes(keys.password1));
  assert.ok(!Object.hasOwn(result.item, 'password1'));
  await assert.rejects(app.createPatient({ data: patientData({ ...keys, email: 'other@example.invalid', username: 'CUENTA.NUEVA' }) }), code('CONFLICT'));
  await assert.rejects(app.createPatient({ data: patientData({ ...keys, username: 'other', email: 'NUEVO@EXAMPLE.INVALID' }) }), code('CONFLICT'));
  await assert.rejects(app.login({ username: keys.username, password: keys.password1 }), code('INVALID_CREDENTIALS'));
  await assert.rejects(app.createPatient({ data: patientData({ ...keys, username: 'unique', email: 'admin.demo@example.invalid' }) }), code('CONFLICT'));
});

test('create professional only A and cédula duplicates/exclusion own, reject empty', async () => {
  const app = await appAs(0);
  const { item } = await app.createPhysiotherapist({ data: physioData({ ...keys, cedula_profesional: 'CLAVE-X' }) });
  await app.updatePhysiotherapist({ id: item.id, data: physioData({ cedula_profesional: 'clave-x' }) });
  await assert.rejects(app.createPhysiotherapist({ data: physioData({ ...keys, username: 'another', email: 'another@example.invalid', cedula_profesional: 'CLAVE-X' }) }), code('CONFLICT'));
  await assert.rejects(app.updatePhysiotherapist({ id: item.id, data: physioData({ cedula_profesional: '' }) }), code('VALIDATION_ERROR'));
  await assert.rejects(app.createPhysiotherapist({ data: physioData({ ...keys, cedula_profesional: '' }) }), code('VALIDATION_ERROR'));
});

test('service reads active-only others; editing null duration preserves current and exact price', async () => {
  const app = await appAs(0);
  const { item } = await app.createService({ data: serviceData() });
  assert.equal(item.duracion_minutos, 60);
  assert.equal(item.precioBaseCents, 1999);
  await app.updateService({ id: item.id, data: serviceData({ duracion_minutos: 90 }) });
  assert.equal((await app.updateService({ id: item.id, data: serviceData() })).item.duracion_minutos, 90);
  await assert.rejects(app.createService({ data: serviceData({ nombre: 'SERVICIO NUEVO' }) }), code('CONFLICT'));
  for (let i = 1; i < 4; i++) {
    const reader = await appAs(i);
    assert.equal((await reader.listServices()).items.length, 4);
    await assert.rejects(reader.getService({ id: 'service-5' }), code('NOT_FOUND'));
    await assert.rejects(reader.createService({ data: serviceData() }), code('FORBIDDEN'));
  }
});

for (const [status, date, blocks] of [
  ['EN_PROCESO', '2020-01-01', true], ['PROGRAMADA', '2026-12-04', true],
  ['CONFIRMADA', '2026-12-05', true], ['PROGRAMADA', '2026-12-03', false],
  ['CANCELADA', '2026-12-05', false], ['FINALIZADA', '2026-12-05', false],
]) {
  test(`patient/physio state rule ${status} ${date}, ignores time`, async () => {
    const fixtures = structuredClone(MOCK_FIXTURES);
    fixtures.appointments = [{ ...fixtures.appointments[0], status, date, time: '00:01' }];
    const app = await appAs(0, { fixtures });
    const patient = app.deactivatePatient({ id: 'patient-1' });
    if (blocks) await assert.rejects(patient, code('CONFLICT'));
    else assert.equal((await patient).item.activo, false);
    const physio = app.setPhysiotherapistActive({ id: 'physio-1', activo: false, expectedActive: true });
    if (blocks) await assert.rejects(physio, code('CONFLICT'));
    else {
      assert.equal((await physio).item.activo, false);
      await assert.rejects(app.login(credentials(2)), code('INVALID_CREDENTIALS'));
      await app.setPhysiotherapistActive({ id: 'physio-1', activo: true, expectedActive: false });
      await app.login(credentials(2));
    }
  });
}

test('state no delete/reactivate patient, professional expectedActive conflict and service unrestricted by cita', async () => {
  const fixtures = structuredClone(MOCK_FIXTURES); fixtures.appointments = [];
  const app = await appAs(0, { fixtures });
  await app.setPhysiotherapistActive({ id: 'physio-1', activo: false, expectedActive: true });
  await assert.rejects(app.setPhysiotherapistActive({ id: 'physio-1', activo: false, expectedActive: true }), code('CONFLICT'));
  assert.equal(app.deletePatient, undefined); assert.equal(app.reactivatePatient, undefined);
  await app.deactivatePatient({ id: 'patient-1' });
  assert.equal((await app.listPatients()).items.length, 5);
  await assert.rejects(app.login(credentials(3)), code('INVALID_CREDENTIALS'));
});

test('catalog/dashboard/store shared; logout preserves mutations, reload restores seed and session null', async () => {
  const app = await appAs(0);
  const result = await app.createPatient({ data: patientData(keys) });
  assert.equal((await app.getDashboard()).metrics.find((m) => m.id === 'total_pacientes').value, 6);
  await app.updatePatient({ id: 'patient-1', data: patientData({ nombre: 'Renombrado', email: 'paciente.demo@example.invalid' }) });
  assert.equal((await app.getDashboard()).appointments.find((a) => a.patientId === 'patient-1').patientName, 'Renombrado Prueba');
  const before = (await app.getDashboard()).appointments;
  await app.updateService({ id: 'service-1', data: serviceData({ precio_base: '99.99', duracion_minutos: 480 }) });
  assert.deepEqual((await app.getDashboard()).appointments, before);
  await app.logout(); await app.login(credentials(1));
  assert.equal((await app.getPatient({ id: result.item.id })).item.nombre, result.item.nombre);
  const fresh = createServices({ sleep: async () => {} }); assert.equal(await fresh.getSession(), null);
  await fresh.login(credentials(0)); assert.equal((await fresh.listPatients()).items.length, 5);
});

test('repository commit is atomic on duplicate race and no credential field crosses port', async () => {
  const app = await appAs(0);
  const results = await Promise.allSettled([app.createPatient({ data: patientData(keys) }), app.createPatient({ data: patientData(keys) })]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(results.find((r) => r.status === 'rejected').reason.code, 'CONFLICT');
  assert.equal((await app.listPatients()).items.length, 6);
  const store = createMockStore();
  assert.ok(!JSON.stringify(store).includes('Demo123!'));
  const ports = createMasterRepositories({ store, wait: async () => {} });
  const safe = patientData({ username: 'safe' });
  await ports.patientRepository.create(safe, () => {});
  const last = store.patients.at(-1);
  assert.equal(store.accounts.filter((a) => a.id === last.userId).length, 1);
  assert.ok(!Object.hasOwn(last, 'password1'));
});

test('in-flight mutation after logout has no commit; stale read and error reject UNAUTHENTICATED', async () => {
  for (const method of ['createPatient', 'getPatient']) {
    const queue = [];
    const app = createServices({ sleep: () => new Promise((resolve) => queue.push(resolve)) });
    const login = app.login(credentials(0)); queue.shift()(); await login;
    const pending = app[method]({ id: 'missing', data: patientData(keys) });
    for (let i = 0; i < 4; i++) await Promise.resolve();
    assert.equal(queue.length, 1);
    const rejected = assert.rejects(pending, code('UNAUTHENTICATED'));
    const logout = app.logout(); queue.shift()(); await rejected; queue.shift()(); await logout;
    const relogin = app.login(credentials(0)); queue.shift()(); await relogin;
    const list = app.listPatients();
    for (let i = 0; i < 4; i++) await Promise.resolve();
    queue.shift()();
    assert.equal((await list).items.length, 5);
  }
});

test('same-account ABA invalidates mutation before commit and snapshots cannot mutate store', async () => {
  const queue = [];
  const app = createServices({ sleep: () => new Promise((resolve) => queue.push(resolve)) });
  const login = app.login(credentials(0)); queue.shift()(); await login;
  const create = app.createService({ data: serviceData() });
  for (let i = 0; i < 4; i++) await Promise.resolve();
  const rejected = assert.rejects(create, code('UNAUTHENTICATED'));
  const sameAccount = app.login(credentials(0));
  queue.pop()(); await sameAccount; // Session identity equal, generation different.
  queue.shift()(); await rejected;
  const list = app.listServices();
  for (let i = 0; i < 4; i++) await Promise.resolve();
  queue.shift()();
  const result = await list;
  assert.equal(result.items.length, 5);
  result.items[0].nombre = 'tampered';
  const get = app.getService({ id: result.items[0].id });
  for (let i = 0; i < 4; i++) await Promise.resolve();
  queue.shift()();
  assert.notEqual((await get).item.nombre, 'tampered');
});

test('repository synchronizes three activity flags and preserves clinical payload on general edit', async () => {
  const store = createMockStore({ ...structuredClone(MOCK_FIXTURES), appointments: [] });
  const ports = createMasterRepositories({ store, wait: async () => {} });
  const row = store.patients[0]; const oldClinical = row.antecedentes_medicos;
  await ports.patientRepository.update(row.id, patientData({ email: row.email }), () => {});
  assert.equal(row.antecedentes_medicos, oldClinical);
  await ports.patientRepository.deactivate(row.id, () => {});
  const account = store.accounts.find((a) => a.id === row.userId);
  assert.deepEqual([row.activo, account.activo, account.profileActivo], [false, false, false]);
  const physio = store.physiotherapists[0];
  await ports.physiotherapistRepository.setActive(physio.id, false, true, () => {});
  await ports.physiotherapistRepository.setActive(physio.id, true, false, () => {});
  const pa = store.accounts.find((a) => a.id === physio.userId);
  assert.deepEqual([physio.activo, pa.activo, pa.profileActivo], [true, true, true]);
});
