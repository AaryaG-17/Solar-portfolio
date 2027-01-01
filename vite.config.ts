import { writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Dev server only: lets the on-site editor write src/data/layout.json.
const layoutSaver = (): Plugin => ({
  name: 'layout-saver',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__save-layout', (req, res) => {
      if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) {
        res.statusCode = 400;
        return res.end();
      }
      req.setEncoding('utf8');
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        try {
          const file = new URL('./src/data/layout.json', import.meta.url);
          writeFileSync(file, JSON.stringify(JSON.parse(body), null, 2) + '\n');
        } catch {
          res.statusCode = 500;
        }
        res.end();
      });
    });
  },
  handleHotUpdate({ file }) {
    if (file.endsWith('/src/data/layout.json')) return []; // don't reload mid-edit
  },
});

export default defineConfig({ plugins: [react(), layoutSaver()] });
