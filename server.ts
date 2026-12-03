import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getDefaultAppsScriptConfig,
  proxyAppsScriptGet,
  proxyAppsScriptPost,
} from './api/_appsScriptProxy';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = http.createServer(app);
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

app.get('/api/config', (_req, res) => {
  res.json(getDefaultAppsScriptConfig());
});

app.get('/api/apps-script', async (req, res) => {
  const result = await proxyAppsScriptGet({
    rawUrl: String(req.query.url ?? ''),
    action: typeof req.query.action === 'string' ? req.query.action : undefined,
    cabang: typeof req.query.cabang === 'string' ? req.query.cabang : undefined,
  });
  return res.status(result.status).json(result.body);
});

app.post('/api/apps-script', async (req, res) => {
  const result = await proxyAppsScriptPost({
    rawUrl: String(req.query.url ?? ''),
    payload: req.body ?? {},
  });
  return res.status(result.status).json(result.body);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: ['.run.app', 'localhost', '127.0.0.1'],
        ws: { server: httpServer },
        hmr:
          process.env.DISABLE_HMR === 'true'
            ? false
            : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
