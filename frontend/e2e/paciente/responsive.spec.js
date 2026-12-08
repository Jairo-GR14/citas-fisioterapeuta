import { test, expect } from '@playwright/test';
import { login } from './fixtures.js';

test.describe.configure({ mode: 'serial' });

const scenarios = [
  { name: 'móvil', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'escritorio', width: 1280, height: 800 },
];
const pages = [
  { route: '/panel/paciente', text: 'Tu próxima sesión', key: 'dashboard' },
  { route: '/citas', text: 'Mis citas', key: 'appointments' },
  { route: '/mi-progreso', text: 'Mi progreso', key: 'clinical' },
];

for (const viewport of scenarios) {
  for (const target of pages) {
    test(`[RESP-${viewport.name}-${target.key}] ${viewport.width}x${viewport.height} ${target.route}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await login(page);
      await page.goto(target.route);
      await expect(page.locator('body')).toContainText(target.text);
      const dimensions = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        height: window.innerHeight,
      }));
      expect(Math.max(dimensions.document, dimensions.body)).toBeLessThanOrEqual(dimensions.viewport + 2);
      await testInfo.attach('captura-responsive', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
    });
  }
}
