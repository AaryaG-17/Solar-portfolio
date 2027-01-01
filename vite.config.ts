import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-ignore plain JS helper
import { writeBodies } from './dev/writeBodies.mjs';

// Dev server only: saves on-site edits straight into src/data/bodies.ts.
const contentSaver = (): Plugin => {
  let savedAt = 0;
  return {
    name: 'content-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__save-content', (req, res) => {
        if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) {
          res.statusCode = 400;
          return res.end();
        }
        req.setEncoding('utf8');
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', () => {
          try {
            const file = new URL('./src/data/bodies.ts', import.meta.url);
            savedAt = Date.now();
            writeFileSync(file, writeBodies(readFileSync(file, 'utf8'), JSON.parse(body)));
          } catch (error) {
            console.error(error);
            res.statusCode = 500;
          }
          res.end();
        });
      });
    },
    handleHotUpdate({ file }) {
      // Don't reload the page for our own save.
      if (file.endsWith('/src/data/bodies.ts') && Date.now() - savedAt < 1500) return [];
    },
  };
};

export default defineConfig({ plugins: [react(), contentSaver()] });
