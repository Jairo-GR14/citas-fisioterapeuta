import test from 'node:test';
import assert from 'node:assert/strict';
import { createServices } from '../src/di/container.js';
import { createDjangoSessionRepository } from '../src/infrastructure/api/session-repository.js';
import { createServiceRepository } from '../src/infrastructure/api/services-repository.js';
import { featureLinksForSession, MASTER_ROUTES } from '../src/features/navigation/routes.js';
const item = { id: '18', nombre: 'Terapia', descripcion: '', precioBaseCents: 42550, duracion_minutos: 45, activo: true };
const json = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
test('modo API conecta catálogo, búsqueda, detalle, alta, edición y estado con CSRF', async () => {
  const calls = [];
  const app = createServices({ mode: 'api', fetchImpl: async (url, opts) => {
    calls.push([url, opts]);
    if (url.endsWith('/auth/csrf/')) return json({ csrfToken: 'test-token' });
    if (opts.method === 'GET' && url.includes('?')) return json({ items: [item] });
    return json({ item });
  }});
  assert.deepEqual((await app.listServices({ buscar: ' terapia & hombro ' })).items, [item]);
  assert.equal(calls[0][0], '/api/v1/servicios/?buscar=terapia+%26+hombro');
  assert.deepEqual((await app.getService({ id: '18' })).item, item);
  await app.createService({ data: { nombre: 'Terapia', precio_base: '425.50', activo: true } });
  await app.updateService({ id: '18', data: { precio_base: '430.05' } });
  await app.setServiceActive({ id: '18', activo: false });
  const writes = calls.filter(([, opts]) => opts.method !== 'GET');
  assert.deepEqual(writes.map(([url, opts]) => [url, opts.method, JSON.parse(opts.body)]), [
    ['/api/v1/servicios/', 'POST', { nombre: 'Terapia', precio_base: '425.50', activo: true }],
    ['/api/v1/servicios/18/', 'PATCH', { precio_base: '430.05' }],
    ['/api/v1/servicios/18/estado/', 'PATCH', { activo: false }],
  ]);
  assert.ok(writes.every(([, opts]) => opts.headers['X-CSRFToken'] === 'test-token' && opts.credentials === 'same-origin'));
});
test('no envía campos de estado en edición, números como precio ni IDs inválidos', () => {
  const repo = createServiceRepository({ request: () => assert.fail('No debe solicitar') });
  assert.throws(() => repo.updateService({ id: '18', data: { activo: false } }), { code: 'VALIDATION_ERROR' });
  assert.throws(() => repo.updateService({ id: '18', data: {} }), { code: 'VALIDATION_ERROR' });
  assert.throws(() => repo.createService({ data: { precio_base: 425.5 } }), { code: 'VALIDATION_ERROR' });
  assert.throws(() => repo.getService({ id: '../citas' }), { code: 'VALIDATION_ERROR' });
});
test('rechaza DTO inválido sin recurrir a mock', async () => {
  const repo = createServiceRepository({ request: async () => ({ items: [{ ...item, precioBaseCents: '42550' }] }) });
  await assert.rejects(repo.listServices(), { code: 'BAD_RESPONSE' });
});
test('propaga conflicto de nombre y 403 HTML', async () => {
  const session = createDjangoSessionRepository({ fetchImpl: async (url) => url.endsWith('/csrf/')
    ? json({ csrfToken: 'test' }) : json({ error: { code: 'CONFLICT', message: 'Duplicado', fieldErrors: { nombre: 'Duplicado' } } }, 409) });
  const repo = createServiceRepository(session);
  await assert.rejects(repo.createService({ data: { nombre: 'Terapia', precio_base: '425.50' } }), { code: 'CONFLICT', fieldErrors: { nombre: 'Duplicado' } });
  const html = createDjangoSessionRepository({ fetchImpl: async () => ({ ok: false, status: 403, json: async () => { throw Error('HTML'); } }) });
  await assert.rejects(createServiceRepository(html).listServices(), { code: 'FORBIDDEN' });
});
test('catálogo accesible por cuatro roles, edición solo administrador', () => {
  for (const role of ['ADMINISTRADOR', 'RECEPCIONISTA', 'FISIOTERAPEUTA', 'PACIENTE']) {
    assert.ok(featureLinksForSession({ user: { role } }, 'api').some(({ to }) => to === '/servicios'));
  }
  const routes = MASTER_ROUTES.filter(({ path }) => path.startsWith('/servicios'));
  assert.equal(routes.length, 4); assert.ok(routes.every(({ api }) => api));
  for (const route of routes.filter(({ mode }) => mode)) assert.deepEqual(route.roles, ['ADMINISTRADOR']);
});
