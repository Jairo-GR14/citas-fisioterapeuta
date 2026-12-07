import { AppError } from '../../domain/errors.js';

const PATH = '/consultas/';
const NOTES = ['valoracionInicial', 'diagnostico', 'informacionAtencion', 'observaciones'];
const IDS = ['id', 'appointmentId', 'patientId', 'physiotherapistId', 'serviceId'];
const TEXT = ['patientName', 'physiotherapistName', 'serviceName', 'date', 'time', 'status', 'consultationStatus'];
const DATES = ['startedAt', 'finishedAt', 'createdAt', 'updatedAt'];
const STATES = ['PROGRAMADA', 'CONFIRMADA', 'EN_PROCESO', 'FINALIZADA', 'CANCELADA'];
const fail = (message) => { throw new AppError('VALIDATION_ERROR', message); };
const bad = () => { throw new AppError('BAD_RESPONSE', 'Django devolvió una consulta inválida.'); };
const validId = (id) => (typeof id === 'string' && /^[1-9][0-9]*$/.test(id)) || (Number.isSafeInteger(id) && id > 0);
const idString = (id) => validId(id) ? String(id) : fail('Identificador inválido.');
const detail = (id) => `${PATH}${idString(id)}/`;
const cents = (value) => Number.isSafeInteger(value) && value >= 0;
const nullableText = (value) => value === null || typeof value === 'string';

function dto(item) {
  if (!item || IDS.some(k => !validId(item[k])) || TEXT.some(k => typeof item[k] !== 'string')
    || DATES.some(k => !nullableText(item[k])) || !nullableText(item.motivo)
    || !STATES.includes(item.status) || !['EN_PROCESO', 'FINALIZADA'].includes(item.consultationStatus)
    || typeof item.clinicalNotesRestricted !== 'boolean' || !cents(item.estimatedCostCents)
    || !(item.finalCostCents === null || cents(item.finalCostCents)) || !nullableText(item.finalCost)) bad();
  const result = Object.fromEntries([...IDS, ...TEXT, ...DATES, 'motivo', 'estimatedCostCents', 'finalCostCents', 'finalCost', 'clinicalNotesRestricted'].map(k => [k, item[k]]));
  for (const k of IDS) result[k] = String(result[k]);
  // Never retain clinical notes when the server marks the projection as restricted.
  if (!item.clinicalNotesRestricted) {
    if (NOTES.some(k => !nullableText(item[k]))) bad();
    for (const k of NOTES) result[k] = item[k] ?? '';
  }
  return result;
}

export function createConsultationRepository(sessionRepository) {
  if (typeof sessionRepository?.request !== 'function') throw new TypeError('Se requiere el transporte Django.');
  const request = (path, options) => sessionRepository.request(path, options);
  const one = async (path, options) => ({ item: dto((await request(path, options))?.item), mode: 'api', referenceDate: null });
  return Object.freeze({
    async listConsultations({ estado = '', buscar = '' } = {}) {
      if (typeof buscar !== 'string' || typeof estado !== 'string' || (estado && !STATES.includes(estado))) fail('Filtro inválido.');
      const query = new URLSearchParams();
      if (estado) query.set('estado', estado);
      if (buscar.trim()) query.set('buscar', buscar.trim());
      const payload = await request(query.size ? `${PATH}?${query}` : PATH);
      if (!Array.isArray(payload?.items)) bad();
      return { items: payload.items.map(dto), mode: 'api', referenceDate: null };
    },
    getConsultation: ({ id }) => one(detail(id)),
    startConsultation: ({ appointmentId }) => one(PATH, { method: 'POST', body: { appointmentId: idString(appointmentId) } }),
    saveAssessment: ({ id, data }) => {
      if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length
        || Object.keys(data).some(k => !NOTES.includes(k) || !nullableText(data[k]))) fail('Campos de valoración inválidos.');
      return one(`${detail(id)}valoracion/`, { method: 'PATCH', body: { ...data } });
    },
    finishConsultation: ({ id, finalCostCents }) => {
      if (!cents(finalCostCents)) fail('Costo final inválido.');
      return one(`${detail(id)}finalizar/`, { method: 'POST', body: { costoFinalCents: finalCostCents } });
    },
  });
}
