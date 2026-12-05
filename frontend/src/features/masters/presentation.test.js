import test from 'node:test';
import assert from 'node:assert/strict';
import { canManage, fieldProps, formValues, clearPasswords, errorPresentation } from './presentation.js';
import { SERVICE_SCHEMA } from '../../domain/schemas/services.js';
import { PATIENT_CREATE_SCHEMA } from '../../domain/schemas/patients.js';
test('gestión visual respeta enmienda recepción', () => {
  assert.equal(canManage('patient', 'RECEPCIONISTA'), true);
  assert.equal(canManage('physio', 'RECEPCIONISTA'), false);
  for (const role of ['FISIOTERAPEUTA', 'PACIENTE']) {
    for (const kind of ['patient', 'physio', 'service']) assert.equal(canManage(kind, role), false);
  }
});
test('mapeo FormField no convierte reglas numéricas en longitudes', () => {
  const price = fieldProps(SERVICE_SCHEMA.find((f) => f.name === 'precio_base'));
  assert.equal(price.control, 'input'); assert.equal(price.type, 'number');
  assert.equal(price.maxLength, undefined); assert.equal(price.max, 999999.99);
  assert.equal(fieldProps({ name: 'descripcion', control: 'textarea' }).control, 'textarea');
  assert.equal(fieldProps({ name: 'activo', control: 'checkbox' }).control, 'checkbox');
});
test('proyección formulario allowlist sin clínica ni identidades', () => {
  const values = formValues(PATIENT_CREATE_SCHEMA, { id: 'x', antecedentes_medicos: 'privado', nombre: 'Ejemplo' });
  assert.equal(values.nombre, 'Ejemplo'); assert.equal(Object.hasOwn(values, 'antecedentes_medicos'), false);
  assert.equal(Object.hasOwn(values, 'id'), false);
});
test('centavos exactos y false conservado', () => {
  const values = formValues(SERVICE_SCHEMA, { precioBaseCents: 10001, activo: false, duracion_minutos: 90 });
  assert.equal(values.precio_base, '100.01'); assert.equal(values.activo, false);
  assert.equal(values.duracion_minutos, '90');
});
test('claves descartables y errores diferenciados sin filtrar existencia', () => {
  assert.deepEqual(clearPasswords({ nombre: 'A', password1: 'secreto', password2: 'secreto' }),
    { nombre: 'A', password1: '', password2: '' });
  assert.equal(errorPresentation({ code: 'NOT_FOUND' }).title, 'Registro no encontrado');
  assert.equal(errorPresentation({ code: 'FORBIDDEN' }).kind, 'forbidden');
});
