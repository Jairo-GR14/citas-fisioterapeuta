import { AppError } from '../../domain/errors.js';

// Django conserva las cookies HttpOnly; no almacenar contraseñas ni sesiones en el navegador.
const VALID_ROLES = new Set(['ADMINISTRADOR', 'RECEPCIONISTA', 'FISIOTERAPEUTA', 'PACIENTE']);

export function createDjangoSessionRepository({ fetchImpl = globalThis.fetch, basePath = '/api/v1' } = {}) {
  if (typeof fetchImpl !== 'function') throw new TypeError('Se requiere fetch para la API.');
  if (basePath !== '/api/v1') throw new TypeError('La API debe usar la ruta relativa /api/v1.');
  let csrfToken = null;

  async function request(path, { method = 'GET', body, signal } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      if (!csrfToken) await updateCsrf();
      headers['X-CSRFToken'] = csrfToken;
    }
    let response;
    try {
      response = await fetchImpl(`${basePath}${path}`, {
        method, credentials: 'same-origin', headers, signal,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      throw new AppError('NETWORK_ERROR', 'No se pudo conectar con Django. Comprueba que el servidor esté activo.');
    }
    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      if (response.ok) throw new AppError('BAD_RESPONSE', 'La API no devolvió JSON válido. Comprueba el proxy de Vite.');
    }
    if (!response.ok) {
      const byStatus = { 400: 'VALIDATION_ERROR', 401: 'UNAUTHENTICATED', 403: 'FORBIDDEN',
        404: 'NOT_FOUND', 409: 'CONFLICT', 422: 'VALIDATION_ERROR', 429: 'RATE_LIMITED' };
      const code = payload?.error?.code ?? byStatus[response.status] ?? 'API_ERROR';
      // Disponibilidad usa {ok:false,error:"..."}; nunca propagar HTML de Django.
      const detail = payload?.error?.message ?? payload?.error;
      const message = typeof detail === 'string' ? detail : 'La solicitud no pudo completarse.';
      const fields = payload?.error?.fieldErrors ?? payload?.error?.fields;
      const fieldErrors = fields && typeof fields === 'object' && !Array.isArray(fields)
        ? Object.fromEntries(Object.entries(fields).filter(([key]) =>
          !['__proto__', 'constructor', 'prototype'].includes(key)).map(([key,value]) => [key,
          typeof value === 'string' ? value : Array.isArray(value) ? value.map(item => item?.message).filter(message => typeof message === 'string').join(' ') : '',
        ]).filter(([,value]) => value)) : {};
      throw new AppError(code, message, fieldErrors);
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
    request,
    async login({ username, password }) {
      await updateCsrf();
      const payload = await request('/auth/login/', {
        method: 'POST', body: { username, password },
      });
      // Django rota el token en el login; conservar el nuevo valor.
      if (typeof payload?.csrfToken === 'string') csrfToken = payload.csrfToken;
      return sessionFrom(payload);
    },
    async logout() {
      try {
        // Recuperarlo antes de cerrar: otra pestaña pudo haber rotado la cookie.
        await updateCsrf();
        await request('/auth/logout/', { method: 'POST' });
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
