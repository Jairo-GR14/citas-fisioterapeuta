import { AppError } from '../../domain/errors.js';

export const TREATMENT_FIELDS = Object.freeze(['nombre', 'descripcion', 'objetivo', 'fecha_inicio', 'fecha_fin', 'activo']);
export const PROGRESS_FIELDS = Object.freeze(['movilidad', 'nivel_dolor', 'ejercicios_realizados', 'avances', 'observaciones', 'recomendaciones']);
const PUBLIC_PROGRESS = PROGRESS_FIELDS.filter(k => k !== 'observaciones');
const fail = message => { throw new AppError('VALIDATION_ERROR', message); };
const bad = () => { throw new AppError('BAD_RESPONSE', 'Django devolvió un seguimiento inválido.'); };
const validId = value => typeof value === 'string' && /^[1-9][0-9]*$/.test(value);
const id = value => validId(value) ? value : fail('Identificador inválido.');
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
// Keep Django's timestamp verbatim, including microseconds and timezone.
const version = value => typeof value === 'string' && value.length <= 80 && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
const pain = value => value === null || (Number.isInteger(value) && value >= 0 && value <= 10);
const fieldValid = (key, value) => key === 'activo' ? typeof value === 'boolean' : key === 'nivel_dolor' ? pain(value) : ['fecha_inicio','fecha_fin'].includes(key) ? value === null || date(value) : typeof value === 'string';
function project(value, fields, {consultationId, recordId} = {}) {
  if (!value || !validId(value.id) || !validId(value.consulta_id) || (consultationId && value.consulta_id !== consultationId) || (recordId && value.id !== recordId)) bad();
  const result = {id:value.id, consulta_id:value.consulta_id};
  for (const key of fields) {
    if (!fieldValid(key, value[key])) bad();
    result[key] = value[key];
  }
  return result;
}
function record(value, fields, dates, scope) {
  const result = project(value, fields, scope);
  for (const key of [...dates, 'fecha_actualizacion', 'revision']) {
    if (!version(value[key])) bad();
    result[key] = value[key];
  }
  if (result.revision !== result.fecha_actualizacion) bad();
  return result;
}
function body(data, fields, expectedRevision) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length || Object.entries(data).some(([key,value]) => !fields.includes(key) || !fieldValid(key,value))) fail('Campos de seguimiento inválidos.');
  if (Object.hasOwn(data,'nombre') && (!data.nombre.trim() || data.nombre.length > 150)) fail('El nombre es obligatorio y admite hasta 150 caracteres.');
  if (data.fecha_inicio && data.fecha_fin && data.fecha_fin < data.fecha_inicio) fail('La fecha de fin no puede ser anterior al inicio.');
  if (expectedRevision !== undefined && !version(expectedRevision)) fail('Revisión inválida. Recarga el registro.');
  return {...data, ...(expectedRevision === undefined ? {} : {expectedRevision})};
}
function updateBody(data, fields, revision) {
  if (!version(revision)) fail('Revisión obligatoria. Recarga el registro.');
  return body(data, fields, revision);
}
export function createFollowupRepository(sessionRepository) {
  const request = (path, options) => sessionRepository.request(path, options);
  const treatmentPath = consultationId => `/consultas/${id(consultationId)}/tratamientos/`;
  const detailPath = treatmentId => `/tratamientos/${id(treatmentId)}/`;
  const progressPath = consultationId => `/consultas/${id(consultationId)}/progreso/`;
  const treatment = (value, scope) => record(value, TREATMENT_FIELDS, ['fecha_creacion'], scope);
  const progress = (value, scope) => record(value, Object.hasOwn(value ?? {},'observaciones') ? PROGRESS_FIELDS : PUBLIC_PROGRESS, ['fecha_registro'], scope);
  const one = async (path, options, mapper, scope) => ({item:mapper((await request(path, options))?.item, scope)});
  return Object.freeze({
    async listApiTreatments({consultationId}) {
      const payload = await request(treatmentPath(consultationId));
      if (!Array.isArray(payload?.items)) bad();
      return {items:payload.items.map(value => treatment(value,{consultationId}))};
    },
    getApiTreatment: ({id:treatmentId}) => one(detailPath(treatmentId), undefined, treatment, {recordId:treatmentId}),
    createApiTreatment: ({consultationId,data}) => one(treatmentPath(consultationId), {method:'POST', body:body(data,TREATMENT_FIELDS)}, treatment, {consultationId}),
    updateApiTreatment: ({id:treatmentId,revision,data}) => one(detailPath(treatmentId), {method:'PATCH',body:updateBody(data,TREATMENT_FIELDS,revision)}, treatment, {recordId:treatmentId}),
    async getApiProgress({consultationId}) {
      try { return await one(progressPath(consultationId), undefined, progress, {consultationId}); }
      catch (error) {
        if (error.code === 'NOT_FOUND' && error.message === 'Progreso no encontrado.') return {item:null};
        throw error;
      }
    },
    createApiProgress: ({consultationId,data}) => one(progressPath(consultationId), {method:'POST',body:body(data,PROGRESS_FIELDS)}, progress, {consultationId}),
    updateApiProgress: ({consultationId,revision,data}) => one(progressPath(consultationId), {method:'PATCH',body:updateBody(data,PROGRESS_FIELDS,revision)}, progress, {consultationId}),
    async getMyApiFollowup() {
      const payload = await request('/pacientes/me/seguimiento/');
      if (!Array.isArray(payload?.items) || !Array.isArray(payload?.treatments)) bad();
      return {items:payload.items.map(value => {
        if (!date(value?.fecha)) bad();
        return {...project(value,PUBLIC_PROGRESS),fecha:value.fecha};
      }), treatments:payload.treatments.map(value => project(value,TREATMENT_FIELDS))};
    },
  });
}
