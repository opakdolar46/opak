import process from 'node:process';

interface VercelRequestLike {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string | string[]) => void;
}

function getQueryParam(req: VercelRequestLike, key: string): string {
  const fromQuery = req.query?.[key];
  if (Array.isArray(fromQuery)) {
    return String(fromQuery[0] ?? '');
  }
  if (typeof fromQuery === 'string') {
    return fromQuery;
  }
  if (req.url) {
    try {
      const parsed = new URL(req.url, 'https://localhost');
      return parsed.searchParams.get(key) ?? '';
    } catch {
      return '';
    }
  }
  return '';
}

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

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
) {
  const method = (req.method || 'GET').toUpperCase();

  if (method !== 'GET' && method !== 'POST') {
    res.setHeader?.('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  let targetUrl: URL;
  try {
    targetUrl = resolveAppsScriptUrl(getQueryParam(req, 'url'));
  } catch (err) {
    return res.status(400).json({
      error:
        err instanceof Error ? err.message : 'URL Apps Script tidak valid.',
    });
  }

  if (method === 'GET') {
    const action = getQueryParam(req, 'action').trim();
    const cabang = getQueryParam(req, 'cabang').trim();
    if (action) {
      targetUrl.searchParams.set('action', action);
    }
    if (cabang) {
      targetUrl.searchParams.set('cabang', cabang);
    }

    try {
      const upstream = await fetch(targetUrl.toString(), {
        redirect: 'follow',
      });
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

      const json = JSON.parse(text) as Record<string, unknown>;
      return res.status(200).json(json);
    } catch (err) {
      return res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Gagal membaca JSON dari endpoint Apps Script.',
      });
    }
  }

  let payload: unknown = req.body ?? {};
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload);
    } catch {
      payload = {};
    }
  }

  try {
    const postEndpoint = `${targetUrl.origin}${targetUrl.pathname}`;
    const upstream = await fetch(postEndpoint, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload ?? {}),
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

    const json = JSON.parse(text) as Record<string, unknown>;
    return res.status(200).json(json);
  } catch (err) {
    return res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'Gagal mengirim aksi ke Apps Script.',
    });
  }
}
