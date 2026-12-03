import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = http.createServer(app);
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

function resolveAppsScriptUrl(rawQueryUrl: string): URL {
  const candidate =
    rawQueryUrl.trim() || String(process.env.APPS_SCRIPT_URL || '').trim();
  if (!candidate) {
    throw new Error('URL Apps Script belum diisi.');
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Format URL Apps Script tidak valid.');
  }
  if (
    parsed.protocol !== 'https:' ||
    (!parsed.hostname.endsWith('script.google.com') &&
      !parsed.hostname.endsWith('script.googleusercontent.com'))
  ) {
    throw new Error(
      'URL harus berasal dari domain resmi Google Apps Script (https://script.google.com/...).'
    );
  }
  return parsed;
}

app.get('/api/config', (_req, res) => {
  const defaultUrl = String(process.env.APPS_SCRIPT_URL || '').trim();
  res.json({
    hasDefaultScriptUrl: Boolean(defaultUrl),
  });
});

app.get('/api/apps-script', async (req, res) => {
  let targetUrl: URL;
  try {
    targetUrl = resolveAppsScriptUrl(String(req.query.url ?? ''));
  } catch (err) {
    return res.status(400).json({
      error:
        err instanceof Error ? err.message : 'URL Apps Script tidak valid.',
    });
  }

  if (typeof req.query.action === 'string' && req.query.action.trim()) {
    targetUrl.searchParams.set('action', req.query.action.trim());
  }
  if (typeof req.query.cabang === 'string' && req.query.cabang.trim()) {
    targetUrl.searchParams.set('cabang', req.query.cabang.trim());
  }

  try {
    const upstream = await fetch(targetUrl.toString(), { redirect: 'follow' });
    const text = await upstream.text();

    if (
      upstream.url.includes('accounts.google.com') ||
      text.trim().startsWith('<!DOCTYPE') ||
      text.trim().startsWith('<html')
    ) {
      return res.status(403).json({
        error:
          'Apps Script meminta login atau belum disetel ke "Anyone". Di Apps Script, pilih Deploy -> Kelola deployment -> Who has access: Anyone.',
      });
    }

    const json = JSON.parse(text);
    return res.json(json);
  } catch (err) {
    return res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'Gagal membaca JSON dari endpoint Apps Script.',
    });
  }
});

app.post('/api/apps-script', async (req, res) => {
  let targetUrl: URL;
  try {
    targetUrl = resolveAppsScriptUrl(String(req.query.url ?? ''));
  } catch (err) {
    return res.status(400).json({
      error:
        err instanceof Error ? err.message : 'URL Apps Script tidak valid.',
    });
  }

  try {
    const postEndpoint = `${targetUrl.origin}${targetUrl.pathname}`;
    const upstream = await fetch(postEndpoint, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req.body ?? {}),
    });

    const text = await upstream.text();
    if (
      upstream.url.includes('accounts.google.com') ||
      text.trim().startsWith('<!DOCTYPE') ||
      text.trim().startsWith('<html')
    ) {
      return res.status(403).json({
        error:
          'Apps Script meminta login atau belum disetel ke "Anyone". Periksa pengaturan Deploy Web App.',
      });
    }

    const json = JSON.parse(text);
    return res.json(json);
  } catch (err) {
    return res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'Gagal mengirim aksi ke Apps Script.',
    });
  }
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
