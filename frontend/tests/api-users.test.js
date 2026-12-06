import assert from 'node:assert/strict';
import test from 'node:test';
import { createDjangoUsersRepository } from '../src/infrastructure/api/users-repository.js';

const u = (id = 1, activo = true) => ({ id, username: `usuario${id}`, role: 'RECEPCIONISTA', activo,
  first_name: 'Prueba', last_name: 'Local', email: `u${id}@example.test`, telefono: '' });
const response = (body, status = 200) => ({ status, ok: status >= 200 && status < 300, async json() { return body; } });

function server() {
  const calls = [];
  const fetchImpl = async (path, options) => {
    calls.push({ path, options });
    if (path.endsWith('/auth/csrf/')) return response({ csrfToken: 'csrf-demo' });
    if (path.endsWith('/usuarios/') && options.method === 'GET') return response({ items: [u()], limit: 100 });
    if (path.endsWith('/usuarios/') && options.method === 'POST') return response({ user: u(2) }, 201);
    if (path.endsWith('/usuarios/1/') && options.method === 'GET') return response({ user: u() });
    if (path.endsWith('/usuarios/1/') && options.method === 'PATCH') return response({ user: u() });
    if (path.endsWith('/usuarios/1/estado/')) return response({ user: u(1, false) });
    throw Error('Ruta inesperada: ' + path);
  };
  return { calls, fetchImpl };
}

test('lista y detalle solo usan rutas reales y cookie de mismo origen', async () => {
  const { calls, fetchImpl } = server();
  const api = createDjangoUsersRepository({ fetchImpl });
  const page = await api.list();
  assert.equal(page.items[0].username, 'usuario1');
  assert.equal(page.limit, 100);
  assert.equal((await api.get(1)).id, 1);
  assert.deepEqual(calls.map((x) => x.path), ['/api/v1/usuarios/', '/api/v1/usuarios/1/']);
  assert.ok(calls.every((x) => x.options.credentials === 'same-origin'));
});

test('alta manda los campos admitidos y CSRF, nunca pone contraseña en la URL', async () => {
  const { calls, fetchImpl } = server();
  const api = createDjangoUsersRepository({ fetchImpl });
  const user = await api.create({ username: 'prueba', password: 'clave-solo-test', first_name: 'A', last_name: 'B', email: 'a@b.com', telefono: '', rol: 'PACIENTE' });
  assert.equal(user.id, 2);
  assert.deepEqual(calls.map((x) => x.path), ['/api/v1/auth/csrf/', '/api/v1/usuarios/']);
  assert.equal(calls[1].options.method, 'POST');
  assert.equal(calls[1].options.headers['X-CSRFToken'], 'csrf-demo');
  assert.equal(JSON.parse(calls[1].options.body).password, 'clave-solo-test');
  assert.ok(calls.every((x) => !x.path.includes('clave-solo-test')));
});

test('edición usa PATCH y nunca acepta contraseña ni rol elevado arbitrario', async () => {
  const { calls, fetchImpl } = server();
  const api = createDjangoUsersRepository({ fetchImpl });
  await api.update(1, { first_name: 'Editado' });
  assert.equal(calls[1].options.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[1].options.body), { first_name: 'Editado' });
  await assert.rejects(api.update(1, { password: 'nueva' }), { code: 'VALIDATION_ERROR' });
  await assert.rejects(api.update(1, { is_superuser: true }), { code: 'VALIDATION_ERROR' });
  await assert.rejects(api.update(1, {}), { code: 'VALIDATION_ERROR' });
});

test('desactivar usa booleano y el endpoint de estado sin borrado', async () => {
  const { calls, fetchImpl } = server();
  const api = createDjangoUsersRepository({ fetchImpl });
  const changed = await api.setActive(1, false);
  assert.equal(changed.activo, false);
  assert.equal(calls[1].path, '/api/v1/usuarios/1/estado/');
  assert.deepEqual(JSON.parse(calls[1].options.body), { activo: false });
  await assert.rejects(api.setActive(1, 'false'), { code: 'VALIDATION_ERROR' });
});

test('rechaza ids no válidos antes de hacer solicitudes', async () => {
  const { calls, fetchImpl } = server();
  const api = createDjangoUsersRepository({ fetchImpl });
  await assert.rejects(api.get('../admin'), { code: 'VALIDATION_ERROR' });
  await assert.rejects(api.update('1/x', { email: 'a@b.com' }), { code: 'VALIDATION_ERROR' });
  assert.equal(calls.length, 0);
});

test('403 y conflictos del servidor se preservan; no se inventa permiso', async () => {
  const denied = createDjangoUsersRepository({ fetchImpl: async () => response({ error: { code: 'FORBIDDEN', message: 'Acceso exclusivo del administrador.' } }, 403) });
  await assert.rejects(denied.list(), { code: 'FORBIDDEN' });
  const conflict = createDjangoUsersRepository({ fetchImpl: async (path) => path.endsWith('/csrf/') ? response({ csrfToken: 'demo' }) : response({ error: { code: 'CONFLICT', message: 'Citas pendientes.' } }, 409) });
  await assert.rejects(conflict.setActive(1, false), { code: 'CONFLICT' });
});

test('errores HTML, de red y respuestas inválidas no simulan usuarios', async () => {
  const malformed = createDjangoUsersRepository({ fetchImpl: async () => response({ items: [{ username: 'sin rol' }], limit: 100 }) });
  await assert.rejects(malformed.list(), { code: 'BAD_RESPONSE' });
  const html = createDjangoUsersRepository({ fetchImpl: async () => ({ ok: true, async json() { throw Error('HTML'); } }) });
  await assert.rejects(html.list(), { code: 'BAD_RESPONSE' });
  const offline = createDjangoUsersRepository({ fetchImpl: async () => { throw Error('offline'); } });
  await assert.rejects(offline.list(), { code: 'NETWORK_ERROR' });
});

test('el destino de API no acepta otro dominio', () => {
  assert.throws(() => createDjangoUsersRepository({ basePath: 'http://otro-servidor/api/v1' }), /ruta relativa/);
});
