import { AppError } from '../../domain/errors.js';
export const RECIPE_FIELDS = Object.freeze(['indicaciones', 'ejercicios', 'repeticiones', 'frecuencia', 'duracion', 'recomendaciones', 'restricciones']);
const IDS = ['id', 'consultaId', 'appointmentId'];
const valid = v => typeof v === 'string' && /^[1-9][0-9]*$/.test(v);
const fail = message => { throw new AppError('VALIDATION_ERROR', message); };
const id = v => valid(v) ? v : fail('Identificador inválido.');
function dto(v) {
  if (!v || IDS.some(k => !valid(v[k])) || [...RECIPE_FIELDS, 'fecha_creacion', 'fecha_actualizacion'].some(k => typeof v[k] !== 'string') || !v.fecha_actualizacion) throw new AppError('BAD_RESPONSE', 'Respuesta de receta inválida.');
  return Object.fromEntries([...IDS, ...RECIPE_FIELDS, 'fecha_creacion', 'fecha_actualizacion'].map(k => [k, v[k]]));
}
function fields(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length || Object.entries(data).some(([k,v]) => !RECIPE_FIELDS.includes(k) || typeof v !== 'string')) fail('Campos de receta inválidos.');
  return {...data};
}
export function createRecipesRepository(sessionRepository) {
  const request = (path, options) => sessionRepository.request(path, options);
  const list = async path => { const p = await request(path); if (!Array.isArray(p?.items)) throw new AppError('BAD_RESPONSE', 'Listado de recetas inválido.'); return {items:p.items.map(dto)}; };
  const one = async (path, options) => ({item:dto((await request(path, options))?.item)});
  return Object.freeze({
    listRecipes: ({consultationId}) => list(`/recetas/consulta/${id(consultationId)}/`),
    listMyRecipes: () => list('/recetas/me/'),
    getRecipe: ({id: recipeId}) => one(`/recetas/${id(recipeId)}/`),
    createRecipe: ({consultationId, data}) => one(`/recetas/consulta/${id(consultationId)}/`, {method:'POST', body:fields(data)}),
    updateRecipe: ({id:recipeId, version, data}) => {
      if (typeof version !== 'string' || !version || version.length > 80) fail('Versión de receta inválida.');
      return one(`/recetas/${id(recipeId)}/`, {method:'PATCH', body:{...fields(data), fecha_actualizacion:version}});
    },
  });
}
