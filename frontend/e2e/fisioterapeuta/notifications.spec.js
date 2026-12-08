import { test, expect, api, manifest, login } from './fixtures.js';

test('FIS-NOT-01 listar notificaciones propias', async ({physio:page}) => {
  await page.goto('/notificaciones');
  const r = await api(page,'GET','notificaciones/');
  expect(r.status).toBe(200);
  expect(Array.isArray(r.body.items)).toBeTruthy();
  expect(JSON.stringify(r.body)).not.toContain('QA aviso admin');
});

test('FIS-NOT-02 marcar una notificación como leída y persistir', async ({physio:page}) => {
  const before = await api(page,'GET','notificaciones/');
  const target = before.body.items.find(i=>String(i.id)===String(manifest.ownNotificationId));
  expect(target).toBeTruthy();
  const r = await api(page,'POST',`notificaciones/${manifest.ownNotificationId}/leer/`,{});
  expect(r.status).toBe(200);
  await page.reload();
  const after = await api(page,'GET','notificaciones/');
  const read = after.body.items.find(i=>String(i.id)===String(manifest.ownNotificationId));
  expect(read.leida).toBe(true);
});

test('FIS-NOT-03 marcar todas como leídas', async ({physio:page}) => {
  const r = await api(page,'POST','notificaciones/leer-todas/',{});
  expect(r.status).toBe(200);
  const after = await api(page,'GET','notificaciones/');
  expect(after.body.unreadCount).toBe(0);
});

test('FIS-NOT-04 notificación ajena no se puede leer', async ({physio:page}) => {
  const r = await api(page,'POST',`notificaciones/${manifest.foreignNotificationId}/leer/`,{});
  expect([403,404]).toContain(r.status);
});
