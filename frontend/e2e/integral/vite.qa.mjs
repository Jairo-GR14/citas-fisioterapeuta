import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env.QA_INT_FRONTEND_PORT || 5189);
process.env.VITE_AUTH_MODE = 'api';
const server = await createServer({ root, envDir: process.env.QA_INT_RUN_DIR, server: { host: '127.0.0.1', port, strictPort: true,
  proxy: { '/api': { target: 'http://127.0.0.1:8019', changeOrigin: false } } } });
await server.listen();
server.printUrls();
