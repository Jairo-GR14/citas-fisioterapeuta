import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createServices, services } from '../src/di/container.js';
import { createUseCases } from '../src/application/use-cases/create-services.js';
import { LOGIN_SCHEMA, validateLogin } from '../src/domain/schemas/login.js';
import { ROLES } from '../src/domain/roles.js';
import { DEMO_ACCOUNTS, MOCK_FIXTURES } from '../src/infrastructure/mock/fixtures.js';
import { deriveDashboard } from '../src/domain/dashboard.js';

const fast = () => createServices({ sleep: async () => {} });
const credentials = (index) => ({ username: DEMO_ACCOUNTS[index].username, password: DEMO_ACCOUNTS[index].password });
const code = (expected) => (error) => {
  assert.equal(error.code, expected);
  assert.ok(error.message);
  return true;
};
const metricMap = (dashboard) => Object.fromEntries(dashboard.metrics.map(({ id, value }) => [id, value]));

test('stable DI singleton and four exact role IDs', () => {
  assert.equal(services, services);
  assert.deepEqual(Object.values(ROLES), ['ADMINISTRADOR', 'RECEPCIONISTA', 'FISIOTERAPEUTA', 'PACIENTE']);
  // The approved masters phase extends this public contract; retain the four
  // original callable methods without prohibiting approved additional use cases.
  for (const name of ['login', 'logout', 'getSession', 'getDashboard']) {
    assert.equal(typeof services[name], 'function', name);
  }
  for (const name of ['registerPatient', 'getOwnProfile', 'updateOwnProfile', 'changeOwnPassword']) {
    assert.equal(typeof services[name], 'function', name);
  }
  assert.ok(Object.isFrozen(services));
  for (const [name, value] of Object.entries(services)) {
    assert.equal(typeof value, 'function', `Only public use cases, not state: ${name}`);
    // Operacion autorizada, no exposicion de credenciales.
    if (name !== 'changeOwnPassword') {
      assert.doesNotMatch(name, /password|credential|token|repository|store|fixture|account/i);
    }
  }
});

test('schema has complete metadata; normalization preserves password and input', () => {
  for (const field of LOGIN_SCHEMA) {
    for (const key of ['name', 'label', 'control', 'required', 'min', 'max', 'pattern', 'rule', 'placeholder', 'helperText', 'errorMessages', 'autocomplete']) {
      assert.ok(Object.hasOwn(field, key), `${field.name}.${key}`);
    }
    assert.ok(Object.isFrozen(field));
  }
  const input = { username: '  paciente.demo  ', password: ' x ' };
  const result = validateLogin(input);
  assert.equal(result.valid, true);
  assert.deepEqual(result.values, { username: 'paciente.demo', password: ' x ' });
  assert.equal(input.username, '  paciente.demo  ');
  assert.equal(validateLogin({ username: 'a', password: 'x' }).valid, true, 'No min8 for login');
  assert.equal(validateLogin({ username: 'a', password: ' '.repeat(3) }).valid, true);
  assert.equal(validateLogin({ username: 'a', password: 'x'.repeat(1000) }).valid, true);
  assert.equal(validateLogin({ username: 'a'.repeat(150), password: 'x' }).valid, true);
  assert.equal(validateLogin({ username: 'a'.repeat(151), password: 'x' }).errors.username, LOGIN_SCHEMA[0].errorMessages.max);
  assert.equal(validateLogin({ username: '  ', password: '' }).errors.username, LOGIN_SCHEMA[0].errorMessages.required);
  assert.equal(validateLogin({ username: 1, password: false }).errors.password, LOGIN_SCHEMA[1].errorMessages.type);
  assert.equal(validateLogin(null).valid, false);
});

for (let index = 0; index < DEMO_ACCOUNTS.length; index++) {
  test(`login ${DEMO_ACCOUNTS[index].role}, isolated snapshots, no credentials in Session`, async () => {
    const app = fast();
    assert.equal(await app.getSession(), null);
    const result = await app.login(credentials(index));
    assert.equal(result.user.role, DEMO_ACCOUNTS[index].role);
    assert.equal(result.user.id, DEMO_ACCOUNTS[index].id);
    assert.equal(result.mode, 'mock');
    assert.deepEqual(Object.keys(result).sort(), ['mode', 'user']);
    assert.deepEqual(Object.keys(result.user).sort(), ['displayName', 'id', 'patientId', 'physiotherapistId', 'role', 'username']);
    assert.equal(JSON.stringify(result).includes('Demo123!'), false);
    result.user.id = 'tampered';
    assert.equal((await app.getSession()).user.id, DEMO_ACCOUNTS[index].id);
    assert.equal(await app.logout(), null);
    assert.equal(await app.getSession(), null);
    await assert.rejects(app.getDashboard(), code('UNAUTHENTICATED'));
  });
}

test('invalid credentials and validation never establish an absent session', async () => {
  const app = fast();
  await assert.rejects(app.login({ username: 'paciente.demo', password: 'bad' }), (error) => {
    assert.equal(error.code, 'INVALID_CREDENTIALS');
    assert.equal(error.message, 'Usuario o contraseña incorrectos, o cuenta no disponible.');
    assert.deepEqual(error.fieldErrors, {});
    assert.equal(JSON.stringify(error).includes('bad'), false);
    return true;
  });
  assert.equal(await app.getSession(), null);
  await assert.rejects(app.login({ username: 'PACIENTE.DEMO', password: 'Demo123!' }), code('INVALID_CREDENTIALS'));
  await assert.rejects(app.login({ username: 'paciente.demo', password: ' Demo123! ' }), code('INVALID_CREDENTIALS'));
  await assert.rejects(app.login({ username: '', password: '' }), (error) => {
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.deepEqual(Object.keys(error.fieldErrors), ['username', 'password']);
    return true;
  });
  assert.equal(await app.getSession(), null);
  await app.login({ username: ' paciente.demo ', password: 'Demo123!' });
  assert.equal((await app.getSession()).user.id, 'demo-patient');
});

test('independent composition roots model reload logout and fixture immutability', async () => {
  const first = fast();
  await first.login(credentials(0));
  const nextPage = fast();
  assert.equal(await nextPage.getSession(), null);
  const dashboard = await first.getDashboard();
  dashboard.appointments[0].patientName = 'mutated';
  assert.notEqual((await first.getDashboard()).appointments[0].patientName, 'mutated');
  assert.ok(Object.isFrozen(MOCK_FIXTURES.appointments[0]));
});

test('admin metrics are fixture-derived and ordered, not paid revenue', async () => {
  const app = fast();
  await app.login(credentials(0));
  const dashboard = await app.getDashboard();
  assert.deepEqual(metricMap(dashboard), {
    total_pacientes: 5, total_fisioterapeutas: 5, citas_hoy: 4, ingreso_estimado: 200000,
  });
  assert.equal(dashboard.metrics.find((m) => m.id === 'ingreso_estimado').format, 'currency');
  assert.match(dashboard.metrics.find((m) => m.id === 'ingreso_estimado').helperText, /no son pagos/);
  assert.equal(dashboard.appointments.length, 10);
  assert.equal(dashboard.appointments[0].id, 'appointment-10');
  assert.equal(dashboard.referenceDate, '2026-12-04');
  assert.equal(dashboard.referenceTime, '09:00');
  assert.equal(dashboard.nextAppointment, null);
});

test('reception metrics and daily list exclude cancellations', async () => {
  const app = fast();
  await app.login(credentials(1));
  const dashboard = await app.getDashboard();
  assert.deepEqual(metricMap(dashboard), { citas_hoy: 4, total_pacientes: 5, citas_pendientes: 5 });
  assert.equal(dashboard.appointments.length, 4);
  assert.ok(dashboard.appointments.every((c) => c.date === dashboard.referenceDate && c.status !== 'CANCELADA'));
  assert.deepEqual(dashboard.appointments.map((c) => c.time), ['08:00', '09:00', '10:00', '11:00']);
});

test('physiotherapist filters ownership before list, next appointment and aggregates', async () => {
  const app = fast();
  await app.login(credentials(2));
  const dashboard = await app.getDashboard();
  assert.deepEqual(metricMap(dashboard), { citas_hoy: 2, pacientes_atendidos: 2, citas_pendientes: 2 });
  assert.ok(dashboard.appointments.every((c) => c.physiotherapistId === 'physio-1'));
  assert.equal(dashboard.nextAppointment.id, 'appointment-1');
  assert.equal(dashboard.nextAppointment.physiotherapistId, 'physio-1');
});

test('patient filters ownership before metrics/list/next and does not accept identity input', async () => {
  const app = fast();
  await app.login(credentials(3));
  const dashboard = await app.getDashboard({ user: { role: 'ADMINISTRADOR' }, patientId: 'patient-2' });
  assert.equal(dashboard.role, 'PACIENTE');
  assert.deepEqual(metricMap(dashboard), { citas_pendientes: 2, citas_completadas: 2 });
  assert.ok(dashboard.appointments.every((c) => c.patientId === 'patient-1'));
  assert.equal(dashboard.nextAppointment.id, 'appointment-1');
});

test('pure projection recomputes after fixture change, excludes past and includes exact reference boundary', () => {
  const fixtures = structuredClone(MOCK_FIXTURES);
  fixtures.appointments = fixtures.appointments.filter((c) => c.id !== 'appointment-10');
  const admin = { role: ROLES.ADMINISTRADOR };
  const result = deriveDashboard(fixtures, admin);
  assert.equal(metricMap(result).citas_hoy, 3);
  assert.equal(metricMap(result).ingreso_estimado, 165000);
  fixtures.appointments.push({ ...MOCK_FIXTURES.appointments[0], id: 'past', time: '08:59' });
  assert.equal(metricMap(deriveDashboard(fixtures, admin)).ingreso_estimado, 165000);
  assert.throws(() => deriveDashboard(fixtures, { role: 'ADMIN' }), code('FORBIDDEN'));
});

test('empty/error scenarios are deterministic for every role; error does not log out', async () => {
  for (let index = 0; index < 4; index++) {
    const app = fast();
    await app.login(credentials(index));
    const empty = await app.getDashboard({ scenario: 'empty' });
    assert.equal(empty.scenario, 'empty');
    assert.deepEqual(empty.appointments, []);
    assert.equal(empty.nextAppointment, null);
    assert.ok(empty.metrics.every((m) => m.value === 0));
    await assert.rejects(app.getDashboard({ scenario: 'error' }), code('MOCK_ERROR'));
    await assert.rejects(app.getDashboard({ scenario: 'unknown' }), code('VALIDATION_ERROR'));
    assert.equal((await app.getSession()).user.id, DEMO_ACCOUNTS[index].id);
    assert.ok((await app.getDashboard()).metrics.some((m) => m.value > 0));
  }
});

function controlled() {
  const pending = [];
  return { pending, app: createServices({ sleep: () => new Promise((resolve) => pending.push(resolve)) }) };
}
async function startLogin(control, index) {
  const promise = control.app.login(credentials(index));
  control.pending.shift()();
  await promise;
}
async function startDashboard(control, options) {
  const promise = control.app.getDashboard(options);
  // getSession is an async port, so advance the first await only.
  await Promise.resolve();
  assert.equal(control.pending.length, 1);
  return { promise };
}

test('stale dashboard rejects on logout before logout latency completes', async () => {
  const control = controlled();
  await startLogin(control, 3);
  const { promise } = await startDashboard(control);
  const checked = assert.rejects(promise, code('UNAUTHENTICATED'));
  const logout = control.app.logout();
  control.pending.shift()();
  await checked;
  assert.equal(await control.app.getSession(), null);
  control.pending.shift()();
  await logout;
});

test('stale dashboard rejects on account switch before new login completes', async () => {
  const control = controlled();
  await startLogin(control, 3);
  const { promise } = await startDashboard(control);
  const checked = assert.rejects(promise, code('UNAUTHENTICATED'));
  const login = control.app.login(credentials(0));
  control.pending.shift()();
  await checked;
  control.pending.shift()();
  await login;
  assert.equal((await control.app.getSession()).user.role, 'ADMINISTRADOR');
});

test('stale dashboard error is replaced by session change, not returned to a new account', async () => {
  const control = controlled();
  await startLogin(control, 3);
  const { promise } = await startDashboard(control, { scenario: 'error' });
  const checked = assert.rejects(promise, code('UNAUTHENTICATED'));
  const logout = control.app.logout();
  control.pending.shift()();
  await checked;
  control.pending.shift()();
  await logout;
});

test('pending login cannot resurrect a logged-out session; later login wins', async () => {
  const control = controlled();
  const login = control.app.login(credentials(0));
  const checked = assert.rejects(login, code('UNAUTHENTICATED'));
  const logout = control.app.logout();
  control.pending.shift()();
  await checked;
  control.pending.shift()();
  await logout;
  assert.equal(await control.app.getSession(), null);
  const first = control.app.login(credentials(0));
  const rejected = assert.rejects(first, code('UNAUTHENTICATED'));
  const second = control.app.login(credentials(3));
  control.pending.shift()();
  await rejected;
  control.pending.shift()();
  await second;
  assert.equal((await control.app.getSession()).user.role, 'PACIENTE');
});

test('controlled mock latency is 300–600 ms, fixed at 400 by default', async () => {
  const delays = [];
  const app = createServices({ sleep: async (ms) => { delays.push(ms); } });
  await app.login(credentials(0));
  await app.getSession();
  await app.getDashboard();
  await app.logout();
  assert.deepEqual(delays, [400, 400, 400]);
  assert.throws(() => createServices({ latency: 0 }), RangeError);
  assert.throws(() => createServices({ latency: 601 }), RangeError);
  assert.doesNotThrow(() => createServices({ latency: 300 }));
  assert.doesNotThrow(() => createServices({ latency: 600 }));
});

test('use cases support structural repository injection without concrete adapter imports', async () => {
  let current = null;
  const app = createUseCases({
    sessionRepository: {
      async login() { current = { user: { id: 'injected', role: 'PACIENTE', patientId: 'none' }, mode: 'mock' }; return current; },
      async logout() { current = null; return null; },
      async getSession() { return current; },
    },
    dashboardRepository: { async getSnapshot() { return { patients: [], physiotherapists: [], appointments: [] }; } },
  });
  await app.login({ username: 'injected', password: 'x' });
  assert.equal((await app.getDashboard()).role, 'PACIENTE');
});

async function jsFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = await Promise.all(entries.map((entry) => entry.isDirectory()
    ? jsFiles(new URL(`${entry.name}/`, directory))
    : entry.name.endsWith('.js') ? [new URL(entry.name, directory)] : []));
  return paths.flat();
}

test('internal layers have inward imports and no network or browser storage access', async () => {
  for (const layer of ['domain', 'application', 'infrastructure', 'di']) {
    const files = await jsFiles(new URL(`../src/${layer}/`, import.meta.url));
    for (const path of files) {
      const source = await readFile(path, 'utf8');
      assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|localStorage|sessionStorage)\s*[.(]/, path.href);
      if (layer === 'domain' || layer === 'application') {
        assert.doesNotMatch(source, /(?:from|import)\s*['"][^'"]*(?:infrastructure|\/di\/|react|tailwind)/, path.href);
      }
    }
  }
});
