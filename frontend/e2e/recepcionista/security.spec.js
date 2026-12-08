import { test, expect, api, manifest, businessSnapshot } from './fixtures.js';

const deniedRoutes = [
  '/panel/administrador', '/panel/fisioterapeuta', '/panel/paciente',
  '/usuarios', '/usuarios/nuevo', '/reportes',
  '/clinica', `/clinica/citas/${manifest.appointments.EN_PROCESO}`,
  '/mi-progreso', '/mis-calificaciones', '/mis-indicaciones',
  `/indicaciones/citas/${manifest.appointments.EN_PROCESO}`,
  '/fisioterapeutas/nuevo', `/fisioterapeutas/${manifest.physio}/editar`,
  '/servicios/nuevo', `/servicios/${manifest.service}/editar`,
  `/pacientes/${manifest.patient}/desactivar`,
];

for (const route of deniedRoutes) {
  test(`REC-H01 ruta React denegada ${route}`, async ({ recepcionista: page }) => {
    await page.goto(route);
    await expect(page).toHaveURL('/acceso-denegado');
    await expect(page.getByRole('heading', { name: 'Acceso denegado', exact: true })).toBeVisible();
    await expect(page.locator('main')).not.toContainText('QA_PRIVATE_CLINICAL_SENTINEL');
  });
}

test('REC-H02 usuarios y reportes reservados a administración', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  const userPayload = {
    username: 'qa.security.intento', password: 'Ficticio-QA-2026!x', first_name: 'QA',
    last_name: 'Intento', email: 'qa.security.intento@example.invalid', telefono: '5550112299',
    rol: 'RECEPCIONISTA',
  };
  for (const [method, route, data] of [
    ['GET', 'usuarios/'], ['POST', 'usuarios/', userPayload], ['GET', 'reportes/resumen/'],
  ]) {
    const response = await api(page, method, route, data);
    expect(response.status, `${method} ${route}`).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  }
  expect(businessSnapshot()).toEqual(before);
});

test('REC-H03a estado de paciente reservado', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  const response = await api(page, 'PATCH', `pacientes/${manifest.patient}/estado/`, { activo: false });
  expect(response.status).toBe(403);
  expect(response.body.error.code).toBe('FORBIDDEN');
  expect((await api(page, 'GET', `pacientes/${manifest.patient}/`)).body.item.activo).toBe(true);
  expect(businessSnapshot()).toEqual(before);
});

test('REC-H03b fisioterapeutas reservados', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  const payload = manifest.validPayloads.physioCreate;
  for (const [method, route, data] of [
    ['POST', 'fisioterapeutas/', payload],
    ['PATCH', `fisioterapeutas/${manifest.physio}/`, manifest.validPayloads.physioEdit],
    ['PATCH', `fisioterapeutas/${manifest.physio}/estado/`, { activo: false }],
  ]) {
    const response = await api(page, method, route, data);
    expect(response.status, `${method} ${route}`).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  }
  expect((await api(page, 'GET', `fisioterapeutas/${manifest.physio}/`)).body.item.activo).toBe(true);
  expect(businessSnapshot()).toEqual(before);
});

test('REC-H03c servicios reservados', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  for (const [method, route, data] of [
    ['POST', 'servicios/', manifest.validPayloads.serviceCreate],
    ['PATCH', `servicios/${manifest.service}/`, manifest.validPayloads.serviceEdit],
    ['PATCH', `servicios/${manifest.service}/estado/`, { activo: false }],
  ]) {
    const response = await api(page, method, route, data);
    expect(response.status, `${method} ${route}`).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  }
  expect((await api(page, 'GET', `servicios/${manifest.service}/`)).body.item.activo).toBe(true);
  expect(businessSnapshot()).toEqual(before);
});

test('REC-H03d horarios reservados', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  const schedule = manifest.schedule;
  for (const [method, route, data] of [
    ['POST', `fisioterapeutas/${manifest.physio}/horarios/`, manifest.validPayloads.scheduleCreate],
    ['PATCH', `fisioterapeutas/${manifest.physio}/horarios/${schedule}/`, manifest.validPayloads.scheduleEdit],
    ['PATCH', `fisioterapeutas/${manifest.physio}/horarios/${schedule}/estado/`, { activo: false }],
  ]) {
    const response = await api(page, method, route, data);
    expect(response.status, `${method} ${route}`).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  }
  expect(businessSnapshot()).toEqual(before);
});

test('REC-H04 módulos clínicos y calificaciones reservados', async ({ recepcionista: page }) => {
  const before = businessSnapshot();
  const consultation = manifest.consultation;
  const treatment = manifest.treatment;
  const attempts = [
    ['GET', 'consultas/'],
    ['GET', `consultas/${consultation}/`],
    ['PATCH', `consultas/${consultation}/valoracion/`, manifest.validPayloads.valoracion],
    ['POST', `consultas/${consultation}/finalizar/`, { costoFinal: '321.45' }],
    ['POST', `consultas/${consultation}/tratamientos/`, manifest.validPayloads.treatment],
    ['PATCH', `tratamientos/${treatment}/`, { ...manifest.validPayloads.treatment,
      expectedRevision: manifest.treatmentRevision }],
    ['POST', `consultas/${consultation}/progreso/`, manifest.validPayloads.progress],
    ['PATCH', `consultas/${consultation}/progreso/`, { ...manifest.validPayloads.progress,
      expectedRevision: manifest.progressRevision }],
    ['POST', `recetas/consulta/${consultation}/`, manifest.validPayloads.recipe],
    ['GET', 'recetas/me/'],
    ['GET', 'calificaciones/me/'],
    ['POST', `citas/${manifest.appointments.FINALIZADA}/calificacion/`, manifest.validPayloads.rating],
  ];
  for (const [method, route, data] of attempts) {
    const response = await api(page, method, route, data);
    expect.soft(response.status, `${method} ${route}`).toBe(403);
    if (response.status === 403) expect.soft(response.body.error.code).toBe('FORBIDDEN');
    expect.soft(JSON.stringify(response.body)).not.toContain('QA_PRIVATE_CLINICAL_SENTINEL');
  }
  expect(businessSnapshot()).toEqual(before);
});

test('REC-H05 CSRF real rechaza escritura sin token', async ({ recepcionista: page }) => {
  // Usar una escritura autorizada para el rol: un 403 por permisos no prueba CSRF.
  const route = `pacientes/${manifest.patient}/`;
  const original = await api(page, 'GET', route);
  expect(original.status).toBe(200);
  const telefono = '5550997711';
  expect(original.body.item.telefono).not.toBe(telefono);
  const before = businessSnapshot();
  const status = await page.evaluate(async ({ route, telefono }) => (await fetch(`/api/v1/${route}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ telefono }),
  })).status, { route, telefono });
  expect(status).toBe(403);
  const after = await api(page, 'GET', route);
  expect(after.status).toBe(200);
  expect(after.body.item.telefono).toBe(original.body.item.telefono);
  expect(businessSnapshot()).toEqual(before);
});

test('REC-H06 lecturas sin datos clínicos ni secretos', async ({ recepcionista: page }) => {
  for (const route of ['/panel/recepcionista', '/pacientes', `/pacientes/${manifest.patient}`, '/fisioterapeutas',
    `/fisioterapeutas/${manifest.physio}`, '/servicios', `/servicios/${manifest.service}`, '/citas',
    `/citas/${manifest.appointments.PROGRAMADA}`, '/notificaciones']) {
    await page.goto(route);
    await expect(page.locator('main')).not.toContainText('QA_PRIVATE_CLINICAL_SENTINEL');
    await expect(page.locator('main')).not.toContainText('Diagnóstico ficticio privado');
  }
  for (const route of ['dashboard/', 'pacientes/', `pacientes/${manifest.patient}/`,
    'fisioterapeutas/', `fisioterapeutas/${manifest.physio}/`, 'servicios/', `servicios/${manifest.service}/`,
    'citas/', `citas/${manifest.appointments.PROGRAMADA}/`, 'notificaciones/']) {
    const response = await api(page, 'GET', route);
    expect(response.status, route).toBe(200);
    expect(JSON.stringify(response.body), route).not.toContain('QA_PRIVATE_CLINICAL_SENTINEL');
  }
  const patient = await api(page, 'GET', `pacientes/${manifest.patient}/`);
  for (const key of ['antecedentes_medicos', 'valoracion_inicial', 'diagnostico']) {
    expect(patient.body.item).not.toHaveProperty(key);
  }
  // Divergencia documentada: la API entrega contacto profesional que la interfaz oculta.
  const physio = await api(page, 'GET', `fisioterapeutas/${manifest.physio}/`);
  expect(physio.body.item.contacto).toBeTruthy();
  await page.goto(`/fisioterapeutas/${manifest.physio}`);
  await expect(page.locator('main')).not.toContainText('qa.physio@example.invalid');
});

test('REC-H07 identidad del panel no manipulable', async ({ recepcionista: page }) => {
  const own = await api(page, 'GET', 'dashboard/');
  expect(own.status).toBe(200);
  expect(own.body.role).toBe('RECEPCIONISTA');
  const manipulated = await api(page, 'GET', 'dashboard/?role=PACIENTE');
  expect(manipulated.status).toBe(400);
  expect(manipulated.body.error.code).toBe('VALIDATION_ERROR');
});
