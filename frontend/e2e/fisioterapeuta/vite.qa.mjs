import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env.QA_FISIO_FRONTEND_PORT || 5187);
process.env.VITE_AUTH_MODE = 'api';
const server = await createServer({ root, envDir: process.env.QA_FISIO_RUN_DIR, server: { host: '127.0.0.1', port, strictPort: true,
  proxy: { '/api': { target: 'http://127.0.0.1:8017', changeOrigin: false } } } });
await server.listen();
server.printUrls();
