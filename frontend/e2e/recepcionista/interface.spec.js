import { test, expect, manifest } from './fixtures.js';

const routes = [
  ['/panel/recepcionista', '.dashboard-metric'],
  ['/pacientes', 'table'],
  ['/pacientes/nuevo', 'form'],
  [`/pacientes/${manifest.patient}`, '.masters-details'],
  ['/fisioterapeutas', 'table'],
  [`/fisioterapeutas/${manifest.physio}`, '.masters-details'],
  [`/fisioterapeutas/${manifest.physio}/horarios`, 'table'],
  ['/servicios', 'table'],
  [`/servicios/${manifest.service}`, '.masters-details'],
  ['/citas', 'table'],
  ['/citas/nueva', 'form'],
  [`/citas/${manifest.appointments.PROGRAMADA}`, '.appointments-details'],
  ['/agenda', '.appointments-day'],
  ['/notificaciones', '.completion-records'],
];

for (const [width, height] of [[1440, 900], [390, 844]]) {
  for (const [route, ready] of routes) {
    test(`REC-I ${width}x${height} ${route}: carga, overflow y errores`, async ({ recepcionista: page }) => {
      const errors = [], failed = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('response', (r) => {
        if (r.url().includes('/api/v1/') && r.status() >= 400) failed.push({ path: new URL(r.url()).pathname, status: r.status() });
      });
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page.locator(`main ${ready}`).first()).toBeVisible();
      await expect(page.getByText(/Preparando la sesión|Cargando registros/)).toHaveCount(0);
      await page.screenshot({ path: test.info().outputPath(`pantalla-${width}.png`), fullPage: true });
      const geometry = await page.evaluate(() => ({
        viewport: innerWidth,
        width: document.documentElement.scrollWidth,
        overflowing: [...document.querySelectorAll('main *')]
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
          .map((e) => ({ tag: e.tagName, class: e.className, right: Math.round(e.getBoundingClientRect().right) }))
          .slice(0, 20),
      }));
      await test.info().attach('geometry', { body: JSON.stringify(geometry, null, 2), contentType: 'application/json' });
      expect.soft(geometry.width).toBeLessThanOrEqual(geometry.viewport);
      await expect(page.locator('main')).not.toContainText('Ã');
      await expect(page.locator('main')).not.toContainText('Â');
      await expect(page.locator('main')).not.toContainText('\uFFFD');
      if (width === 390) {
        await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
        await expect(page.getByRole('navigation').getByRole('link', { name: 'Mi panel', exact: false })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('button', { name: 'Abrir menú', exact: true })).toBeFocused();
      }
      expect.soft(errors).toEqual([]);
      expect.soft(failed).toEqual([]);
    });
  }
}
