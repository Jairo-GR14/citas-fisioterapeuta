import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

if (process.env.VITE_AUTH_MODE !== 'api') {
  throw new Error('QA requires explicit VITE_AUTH_MODE=api.');
}
const original = resolve(process.cwd(), 'vite.config.js');
const { default: base } = await import(pathToFileURL(original).href);
const proxy = base?.server?.proxy?.['/api'];
if (proxy?.target !== 'http://127.0.0.1:8000' || proxy.changeOrigin !== false) {
  throw new Error('Unexpected baseline Vite API proxy; abort QA startup.');
}

const target = 'http://127.0.0.1:8018';
console.info(`[QA] VITE_AUTH_MODE=api, /api -> ${target}, Host preserved`);
export default {
  ...base,
  cacheDir: fileURLToPath(new URL('./vite-cache-8018/', import.meta.url)),
  server: {
    ...base.server,
    proxy: {
      ...base.server.proxy,
      '/api': { ...proxy, target, changeOrigin: false },
    },
  },
};
