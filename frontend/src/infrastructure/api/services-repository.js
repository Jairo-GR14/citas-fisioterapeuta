import { AppError } from '../../domain/errors.js';

const PATH = '/servicios/';
const EDITABLE = ['nombre', 'descripcion', 'precio_base', 'duracion_minutos'];
const invalid = (message) => { throw new AppError('VALIDATION_ERROR', message); };
const malformed = () => { throw new AppError('BAD_RESPONSE', 'Django devolvió un servicio inválido.'); };
const validId = (id) => (typeof id === 'string' && /^[1-9][0-9]*$/.test(id)) || (Number.isSafeInteger(id) && id > 0);
const detail = (id) => validId(id) ? `${PATH}${id}/` : invalid('Identificador de servicio inválido.');
function dto(item) {
  if (!item || !validId(item.id) || typeof item.nombre !== 'string' || typeof item.descripcion !== 'string'
    || !Number.isSafeInteger(item.precioBaseCents) || item.precioBaseCents < 1 || item.precioBaseCents > 99999999
    || !Number.isInteger(item.duracion_minutos) || item.duracion_minutos < 15 || item.duracion_minutos > 480
    || typeof item.activo !== 'boolean') malformed();
  const { id, nombre, descripcion, precioBaseCents, duracion_minutos, activo } = item;
  return { id: String(id), nombre, descripcion, precioBaseCents, duracion_minutos, activo };
}
function body(data, creating) {
  const allowed = creating ? [...EDITABLE, 'activo'] : EDITABLE;
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length
    || Object.keys(data).some((key) => !allowed.includes(key))) invalid('Campos de servicio no permitidos.');
  const result = { ...data };
  if (Object.hasOwn(result, 'precio_base')) {
    if (typeof result.precio_base !== 'string') invalid('Envía el precio como cadena decimal.');
    result.precio_base = result.precio_base.trim();
  }
  if (Object.hasOwn(result, 'activo') && typeof result.activo !== 'boolean') invalid('Estado inválido.');
  return result;
}
export function createServiceRepository(sessionRepository) {
  if (typeof sessionRepository?.request !== 'function') throw new TypeError('Se requiere el transporte Django.');
  const request = (path, options) => sessionRepository.request(path, options);
  const one = async (path, options) => ({ item: dto((await request(path, options))?.item), mode: 'api', referenceDate: null });
  return Object.freeze({
    async listServices({ buscar = '' } = {}) {
      if (typeof buscar !== 'string') invalid('Búsqueda inválida.');
      const term = buscar.trim();
      const payload = await request(term ? `${PATH}?${new URLSearchParams({ buscar: term })}` : PATH);
      if (!Array.isArray(payload?.items)) malformed();
      return { items: payload.items.map(dto), mode: 'api', referenceDate: null };
    },
    getService: ({ id }) => one(detail(id)),
    createService: ({ data }) => one(PATH, { method: 'POST', body: body(data, true) }),
    updateService: ({ id, data }) => one(detail(id), { method: 'PATCH', body: body(data, false) }),
    setServiceActive: ({ id, activo }) => {
      if (typeof activo !== 'boolean') invalid('Estado inválido.');
      return one(`${detail(id)}estado/`, { method: 'PATCH', body: { activo } });
    },
  });
}
