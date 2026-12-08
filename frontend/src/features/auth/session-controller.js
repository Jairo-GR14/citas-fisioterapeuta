// Serial mutations protect the repository as well as React from stale logins.
export function createAuthController(services) {
  let state = { session: null, loading: true };
  let generation = 0;
  let queue = Promise.resolve();
  const listeners = new Set();
  const publish = (next) => {
    state = next;
    listeners.forEach((listener) => listener(state));
  };
  const obsolete = () => Object.assign(new Error('La operación de sesión ya no está vigente.'), { code: 'UNAUTHENTICATED' });
  const enqueue = (work) => {
    const result = queue.then(work);
    queue = result.catch(() => {});
    return result;
  };
  async function run(method, credentials) {
    const current = ++generation;
    publish({ session: null, loading: true });
    try {
      const session = await enqueue(async () => {
        // Logout is a barrier: always clear the old repository identity before
        // any newer login, even when its React result has become obsolete.
        if (current !== generation && method !== 'logout') throw obsolete();
        try {
          const result = await services[method](credentials);
          if (method === 'login' && current !== generation) {
            await services.logout();
            throw obsolete();
          }
          return result;
        } catch (error) {
          // A rejected account switch must not leave the previous identity
          // available to other consumers of the shared DI singleton.
          if (method === 'login' && current === generation) await services.logout();
          throw error;
        }
      });
      if (current !== generation) throw obsolete();
      publish({ session: session ?? null, loading: false });
      return session ?? null;
    } catch (error) {
      if (current === generation) publish({ session: null, loading: false });
      throw error;
    }
  }
  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      listener(state);
      return () => listeners.delete(listener);
    },
    bootstrap: () => run('getSession'),
    async refresh() {
      const current = generation;
      const previous = state.session;
      if (!previous || state.loading) throw obsolete();
      const session = await enqueue(() => services.getSession());
      if (current !== generation || !session || session.user.id !== previous.user.id || session.user.role !== previous.user.role) throw obsolete();
      publish({ session, loading: false });
      return session;
    },
    login: (credentials) => run('login', credentials),
    logout: () => run('logout'),
    invalidate() { generation += 1; },
  };
}
