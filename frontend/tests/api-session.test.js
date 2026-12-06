import assert from 'node:assert/strict';
import test from 'node:test';
import { createDjangoSessionRepository } from '../src/infrastructure/api/session-repository.js';

const user = { id: 7, username: 'prueba_juan', displayName: 'Juan de prueba',
  role: 'ADMINISTRADOR', activo: true, patientId: null, physiotherapistId: null };
const json = (value, status = 200) => ({ ok: status >= 200 && status < 300, status,
  async json() { return value; } });

function fakeServer() {
  let loggedIn = false;
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith('/auth/csrf/')) return json({ csrfToken: loggedIn ? 'csrf-rotado' : 'csrf-inicial' });
    if (url.endsWith('/auth/login/')) {
      const body = JSON.parse(options.body);
      if (body.password !== 'clave-de-prueba') return json({ error: { code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas.' } }, 401);
      loggedIn = true;
      return json({ user, csrfToken: 'csrf-rotado' });
    }
    if (url.endsWith('/auth/logout/')) {
      assert.equal(options.headers['X-CSRFToken'], 'csrf-rotado');
      loggedIn = false; return json({ ok: true });
    }
    if (url.endsWith('/auth/me/')) return loggedIn ? json({ user })
      : json({ error: { code: 'UNAUTHENTICATED', message: 'Inicia sesión.' } }, 401);
    throw new Error('Ruta inesperada');
  };
  return { fetchImpl, calls };
}

test('bootstrap sin sesión devuelve null, luego reconoce la cookie', async () => {
  const { fetchImpl } = fakeServer();
  const repository = createDjangoSessionRepository({ fetchImpl });
  assert.equal(await repository.getSession(), null);
  const session = await repository.login({ username: 'prueba_juan', password: 'clave-de-prueba' });
  assert.equal(session.mode, 'api');
  assert.equal(session.user.role, 'ADMINISTRADOR');
  assert.equal(session.user.id, '7');
  assert.deepEqual(await repository.getSession(), session);
});

test('el login envía POST JSON con CSRF, cookies del mismo origen y sin URL de contraseña', async () => {
  const { fetchImpl, calls } = fakeServer();
  const repository = createDjangoSessionRepository({ fetchImpl });
  await repository.login({ username: 'prueba_juan', password: 'clave-de-prueba' });
  assert.deepEqual(calls.map((x) => x.url), ['/api/v1/auth/csrf/', '/api/v1/auth/login/']);
  assert.ok(calls.every((x) => x.options.credentials === 'same-origin'));
  assert.equal(calls[1].options.method, 'POST');
  assert.equal(calls[1].options.headers['X-CSRFToken'], 'csrf-inicial');
  assert.equal(calls[1].options.headers['Content-Type'], 'application/json');
  assert.ok(calls.every((x) => !x.url.includes('clave-de-prueba')));
});

test('logout usa token CSRF renovado e invalida sesión del servidor', async () => {
  const { fetchImpl, calls } = fakeServer();
  const repository = createDjangoSessionRepository({ fetchImpl });
  await repository.login({ username: 'prueba_juan', password: 'clave-de-prueba' });
  assert.equal(await repository.logout(), null);
  assert.equal(await repository.getSession(), null);
  assert.equal(calls.at(-2).url, '/api/v1/auth/logout/');
});

test('credenciales inválidas generan error genérico sin autenticar', async () => {
  const { fetchImpl } = fakeServer();
  const repository = createDjangoSessionRepository({ fetchImpl });
  await assert.rejects(repository.login({ username: 'prueba_juan', password: 'mal' }), { code: 'INVALID_CREDENTIALS' });
  assert.equal(await repository.getSession(), null);
});

test('no se acepta un rol de Django desconocido como usuario autenticado', async () => {
  const repo = createDjangoSessionRepository({ fetchImpl: async () => json({ user: { ...user, role: 'INVITADO' } }) });
  await assert.rejects(repo.getSession(), { code: 'BAD_RESPONSE' });
});

test('403 no se interpreta como sesión anónima válida', async () => {
  const repo = createDjangoSessionRepository({ fetchImpl: async () => json({ error: { code: 'FORBIDDEN', message: 'Inactivo.' } }, 403) });
  await assert.rejects(repo.getSession(), { code: 'FORBIDDEN' });
});

test('fallos de red y errores HTML no crean sesiones falsas', async () => {
  const offline = createDjangoSessionRepository({ fetchImpl: async () => { throw new Error('offline'); } });
  await assert.rejects(offline.getSession(), { code: 'NETWORK_ERROR' });
  const html = createDjangoSessionRepository({ fetchImpl: async () => ({ ok: true, status: 200, async json() { throw new Error('html'); } }) });
  await assert.rejects(html.getSession(), { code: 'BAD_RESPONSE' });
});

test('la ruta base debe permanecer en el mismo origen', () => {
  assert.throws(() => createDjangoSessionRepository({ basePath: 'http://localhost:8000/api/v1' }), /relativa/);
});
