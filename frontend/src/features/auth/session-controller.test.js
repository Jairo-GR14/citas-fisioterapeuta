import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthController } from './session-controller.js';
import { createServices } from '../../di/container.js';
import { DEMO_ACCOUNTS } from '../../infrastructure/mock/fixtures.js';

const immediate = () => createServices({ sleep: async () => {}, latency: 400 });

test('bootstrap, four public accounts, incorrect credentials and logout', async () => {
  const services = immediate();
  const auth = createAuthController(services);
  await auth.bootstrap();
  assert.deepEqual(auth.getState(), { session: null, loading: false });
  for (const account of DEMO_ACCOUNTS) {
    const session = await auth.login({ username: ` ${account.username} `, password: account.password });
    assert.equal(session.user.role, account.role);
    assert.equal(auth.getState().session.user.id, account.id);
    assert.equal('password' in session.user, false);
    assert.equal(await auth.logout(), null);
    assert.equal(auth.getState().session, null);
  }
  await assert.rejects(auth.login({ username: 'admin.demo', password: 'incorrecta' }), { code: 'INVALID_CREDENTIALS' });
  assert.equal(auth.getState().loading, false);
  await auth.login(DEMO_ACCOUNTS[0]);
  await assert.rejects(auth.login({ username: 'paciente.demo', password: 'incorrecta' }), { code: 'INVALID_CREDENTIALS' });
  assert.equal(await services.getSession(), null, 'failed account switch clears the old repository identity');
  assert.equal(await immediate().getSession(), null, 'new memory instance has no session');
});

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

test('logout immediately hides session and discards a running login', async () => {
  const gate = deferred();
  const started = deferred();
  let stored = null;
  const auth = createAuthController({
    async login() { started.resolve(); await gate.promise; stored = { user: { id: 'old' } }; return stored; },
    async logout() { stored = null; return null; },
    async getSession() { return stored; },
  });
  const login = auth.login({});
  const rejected = assert.rejects(login, { code: 'UNAUTHENTICATED' });
  await started.promise;
  const logout = auth.logout();
  assert.equal(auth.getState().session, null);
  assert.equal(auth.getState().loading, true);
  gate.resolve();
  await Promise.all([rejected, logout]);
  assert.equal(stored, null);
  assert.deepEqual(auth.getState(), { session: null, loading: false });
});

test('logout barrier precedes newer login; obsolete bootstrap cannot restore identity', async () => {
  const gate = deferred();
  const started = deferred();
  const calls = [];
  const auth = createAuthController({
    async getSession() { started.resolve(); await gate.promise; return { user: { id: 'old' } }; },
    async logout() { calls.push('logout'); return null; },
    async login(credentials) { calls.push(credentials.username); return { user: { id: credentials.username } }; },
  });
  const bootstrap = auth.bootstrap();
  const obsoleteBootstrap = assert.rejects(bootstrap, { code: 'UNAUTHENTICATED' });
  await started.promise;
  const logout = auth.logout();
  const obsoleteLogout = assert.rejects(logout, { code: 'UNAUTHENTICATED' });
  const login = auth.login({ username: 'new' });
  gate.resolve();
  await Promise.all([obsoleteBootstrap, obsoleteLogout, login]);
  assert.deepEqual(calls, ['logout', 'new']);
  assert.equal(auth.getState().session.user.id, 'new');
});

test('unsubscription and invalidation prevent obsolete publication after cleanup', async () => {
  const gate = deferred();
  const started = deferred();
  const auth = createAuthController({
    async getSession() { started.resolve(); return gate.promise; },
  });
  const states = [];
  const unsubscribe = auth.subscribe((state) => states.push(state));
  const bootstrap = auth.bootstrap();
  const obsoleteBootstrap = assert.rejects(bootstrap, { code: 'UNAUTHENTICATED' });
  await started.promise;
  unsubscribe();
  auth.invalidate();
  gate.resolve(null);
  await obsoleteBootstrap;
  assert.equal(states.length, 2);
});
