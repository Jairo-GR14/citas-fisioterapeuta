import { test, expect, manifest } from './fixtures.js';

test('REC-J01 geometría de formularios sin superposición', async ({ recepcionista: page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const route of ['/pacientes/nuevo', `/pacientes/${manifest.patient}/editar`, '/citas/nueva']) {
      await page.goto(route);
      await expect(page.locator('main form')).toBeVisible();
      const blocked = await page.locator('main input:not([type=hidden]), main button, main select, main textarea').evaluateAll((elements) =>
        elements.filter((e) => {
          const r = e.getBoundingClientRect();
          if (!r.width || !r.height || r.top < 0 || r.bottom > innerHeight || r.right > innerWidth || r.left < 0) return false;
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return top && top !== e && !e.contains(top);
        }).map((e) => ({ tag: e.tagName, label: e.getAttribute('name') || e.textContent.slice(0, 50) })));
      expect.soft(blocked, `${width} ${route}`).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect.soft(overflow, `${width} ${route}`).toBeLessThanOrEqual(0);
    }
  }
});

test('REC-J02 menú móvil abre, navega y devuelve el foco', async ({ recepcionista: page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Abrir menú', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
  const nav = page.getByRole('navigation');
  await expect(nav.getByRole('link', { name: 'Pacientes', exact: true })).toBeVisible();
  await nav.getByRole('link', { name: 'Pacientes', exact: true }).click();
  await expect(page).toHaveURL('/pacientes');
  await expect(page.locator('main table')).toBeVisible();
  await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Abrir menú', exact: true })).toBeFocused();
});
