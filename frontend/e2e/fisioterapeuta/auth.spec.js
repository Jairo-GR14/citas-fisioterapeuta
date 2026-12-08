import { test, expect, login, api, manifest } from './fixtures.js';

test('FIS-AUTH-01 login correcto fisioterapeuta y redirección a panel', async ({page}) => {
  const r = await login(page);
  expect(r.status()).toBe(200);
  await expect(page).toHaveURL('/panel/fisioterapeuta');
  await expect(page.locator('body')).toContainText(/fisioterapeuta|Mi panel|agenda|citas/i);
});

test('FIS-AUTH-02 credencial incorrecta rechazada', async ({page}) => {
  const r = await login(page, manifest.physioUsername, 'clave-incorrecta-QA');
  expect(r.status()).toBe(401);
  await expect(page).toHaveURL('/login');
  await expect(page.locator('body')).toContainText(/incorrect|inválid|error/i);
});

test('FIS-AUTH-03 sesión persiste tras recarga', async ({physio:page}) => {
  await page.reload();
  await expect(page).toHaveURL('/panel/fisioterapeuta');
  const me = await api(page,'GET','auth/me/');
  expect(me.status).toBe(200);
  expect(me.body.user.role).toBe('FISIOTERAPEUTA');
});

test('FIS-AUTH-04 logout bloquea acceso protegido', async ({physio:page}) => {
  await page.getByRole('button',{name:/Cerrar sesión/i}).click();
  await expect(page).toHaveURL('/login');
  await page.goto('/clinica');
  await expect(page).toHaveURL('/login');
  expect((await api(page,'GET','dashboard/')).status).toBe(401);
});
