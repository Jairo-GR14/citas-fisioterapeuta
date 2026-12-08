import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
process.env.VITE_AUTH_MODE = 'api';
const server = await createServer({
  root,
  envDir: process.env.QA_REC_RUN_DIR,
  server: {
    host: '127.0.0.1',
    port: 5188,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:8018', changeOrigin: false } },
  },
});
await server.listen();
server.printUrls();
