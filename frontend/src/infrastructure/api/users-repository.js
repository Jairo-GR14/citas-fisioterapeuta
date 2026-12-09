import { AppError } from '../../domain/errors.js';

const ROLES = new Set(['ADMINISTRADOR', 'RECEPCIONISTA', 'FISIOTERAPEUTA', 'PACIENTE']);
const CREATION_FIELDS = ['username', 'password', 'first_name', 'last_name', 'email', 'telefono', 'rol', 'cedula_profesional'];
const EDIT_FIELDS = ['first_name', 'last_name', 'email', 'telefono', 'rol'];

function safeId(id) {
  const number = Number(id);
  if (!Number.isSafeInteger(number) || number <= 0 || String(number) !== String(id)) {
    throw new AppError('VALIDATION_ERROR', 'Identificador de usuario inválido.');
  }
  return number;
}

function allowedFields(input, fields) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new AppError('VALIDATION_ERROR', 'Los datos del formulario no son válidos.');
  }
  if (Object.keys(input).some((key) => !fields.includes(key))) {
    throw new AppError('VALIDATION_ERROR', 'El formulario contiene campos no permitidos.');
  }
  return Object.fromEntries(fields.filter((key) => Object.hasOwn(input, key)).map((key) => [key, input[key]]));
}

function assertUser(value) {
  if (!value || !Number.isSafeInteger(value.id) || value.id <= 0 ||
      typeof value.username !== 'string' || !ROLES.has(value.role) ||
      typeof value.activo !== 'boolean') {
    throw new AppError('BAD_RESPONSE', 'Django devolvió un usuario inválido.');
  }
  return value;
}

// Solo usar en el mismo origen, bajo el proxy /api de Vite.
export function createDjangoUsersRepository({ fetchImpl = globalThis.fetch, basePath = '/api/v1' } = {}) {
  if (basePath !== '/api/v1') throw new TypeError('La API debe usar una ruta relativa del mismo origen.');
  if (typeof fetchImpl !== 'function') throw new TypeError('Se requiere una función de red.');

  async function request(path, { method = 'GET', body, signal, csrf = false } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (csrf) {
      const csrfResponse = await request('/auth/csrf/', { signal });
      if (typeof csrfResponse?.csrfToken !== 'string' || !csrfResponse.csrfToken) {
        throw new AppError('BAD_RESPONSE', 'No se recibió el token CSRF de Django.');
      }
      headers['X-CSRFToken'] = csrfResponse.csrfToken;
    }
    let response;
    try {
      response = await fetchImpl(`${basePath}${path}`, {
        method, credentials: 'same-origin', headers, signal,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch (cause) {
      if (cause?.name === 'AbortError') throw cause;
      throw new AppError('NETWORK_ERROR', 'No se pudo conectar con Django.');
    }
    let json;
    try {
      json = await response.json();
    } catch {
      throw new AppError('BAD_RESPONSE', 'Django no respondió con JSON válido.');
    }
    if (!response.ok) {
      const code = json?.error?.code || (response.status === 401 ? 'UNAUTHENTICATED' : response.status === 403 ? 'FORBIDDEN' : 'API_ERROR');
      const message = typeof json?.error?.message === 'string' ? json.error.message : 'No fue posible completar la operación.';
      throw new AppError(code, message);
    }
    return json;
  }

  return {
    async list({ signal } = {}) {
      const data = await request('/usuarios/', { signal });
      if (!Array.isArray(data?.items) || !Number.isSafeInteger(data.limit)) {
        throw new AppError('BAD_RESPONSE', 'Listado de usuarios inválido.');
      }
      return { items: data.items.map(assertUser), limit: data.limit };
    },
    async get(id, { signal } = {}) {
      const data = await request(`/usuarios/${safeId(id)}/`, { signal });
      return assertUser(data?.user);
    },
    async create(input) {
      const fields = allowedFields(input, CREATION_FIELDS);
      const data = await request('/usuarios/', { method: 'POST', csrf: true, body: fields });
      return assertUser(data?.user);
    },
    async update(id, input) {
      const fields = allowedFields(input, EDIT_FIELDS);
      if (Object.keys(fields).length === 0) throw new AppError('VALIDATION_ERROR', 'No hay cambios para guardar.');
      const data = await request(`/usuarios/${safeId(id)}/`, { method: 'PATCH', csrf: true, body: fields });
      return assertUser(data?.user);
    },
    async setActive(id, activo) {
      if (typeof activo !== 'boolean') throw new AppError('VALIDATION_ERROR', 'El estado debe ser verdadero o falso.');
      const data = await request(`/usuarios/${safeId(id)}/estado/`, { method: 'PATCH', csrf: true, body: { activo } });
      return assertUser(data?.user);
    },
  };
}

export const djangoUsers = createDjangoUsersRepository();
