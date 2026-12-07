// server.js
// Express server that serves /api/parse-scorecard alongside Vite (dev) or built static assets (prod).

import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import parseScorecardHandler from './api/parse-scorecard.js';
import pushRouter from './api/_pushCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.all('/api/parse-scorecard', express.json({ limit: '15mb' }), parseScorecardHandler);
  app.use('/api/push', express.json({ limit: '64kb' }), pushRouter);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Heater & Freezer server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
