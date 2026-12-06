import { AppError } from '../../domain/errors.js';

// Django conserva las cookies HttpOnly; no almacenar contraseñas ni sesiones en el navegador.
const VALID_ROLES = new Set(['ADMINISTRADOR', 'RECEPCIONISTA', 'FISIOTERAPEUTA', 'PACIENTE']);

export function createDjangoSessionRepository({ fetchImpl = globalThis.fetch, basePath = '/api/v1' } = {}) {
  if (typeof fetchImpl !== 'function') throw new TypeError('Se requiere fetch para la API.');
  if (basePath !== '/api/v1') throw new TypeError('La API debe usar la ruta relativa /api/v1.');
  let csrfToken = null;

  async function request(path, { method = 'GET', body, csrf = false } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (csrf) {
      if (!csrfToken) await updateCsrf();
      headers['X-CSRFToken'] = csrfToken;
    }
    let response;
    try {
      response = await fetchImpl(`${basePath}${path}`, {
        method, credentials: 'same-origin', headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new AppError('NETWORK_ERROR', 'No se pudo conectar con Django. Comprueba que el servidor esté activo.');
    }
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new AppError('BAD_RESPONSE', 'La API no devolvió JSON válido. Comprueba el proxy de Vite.');
    }
    if (!response.ok) {
      const code = payload?.error?.code ?? (response.status === 401 ? 'UNAUTHENTICATED' : 'API_ERROR');
      const message = typeof payload?.error?.message === 'string' ? payload.error.message : 'La solicitud no pudo completarse.';
      throw new AppError(code, message);
    }
    return payload;
  }

  async function updateCsrf() {
    const payload = await request('/auth/csrf/');
    if (typeof payload?.csrfToken !== 'string' || !payload.csrfToken) {
      throw new AppError('BAD_RESPONSE', 'Django no entregó un token CSRF válido.');
    }
    csrfToken = payload.csrfToken;
  }

  function sessionFrom(payload) {
    const user = payload?.user;
    if (!user || !VALID_ROLES.has(user.role) || !user.activo || !Number.isSafeInteger(user.id) || typeof user.username !== 'string') {
      throw new AppError('BAD_RESPONSE', 'La API no devolvió una identidad activa y válida.');
    }
    return { mode: 'api', user: {
      id: String(user.id), username: user.username,
      displayName: user.displayName || user.username,
      role: user.role,
      patientId: user.patientId ?? null,
      physiotherapistId: user.physiotherapistId ?? null,
    } };
  }

  return {
    async login({ username, password }) {
      await updateCsrf();
      const payload = await request('/auth/login/', {
        method: 'POST', csrf: true, body: { username, password },
      });
      // Django rota el token en el login; conservar el nuevo valor.
      if (typeof payload?.csrfToken === 'string') csrfToken = payload.csrfToken;
      return sessionFrom(payload);
    },
    async logout() {
      try {
        // Recuperarlo antes de cerrar: otra pestaña pudo haber rotado la cookie.
        await updateCsrf();
        await request('/auth/logout/', { method: 'POST', csrf: true });
      } finally {
        csrfToken = null;
      }
      return null;
    },
    async getSession() {
      try {
        return sessionFrom(await request('/auth/me/'));
      } catch (error) {
        if (error?.code === 'UNAUTHENTICATED') return null;
        throw error;
      }
    },
  };
}
