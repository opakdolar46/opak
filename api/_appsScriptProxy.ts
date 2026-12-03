import process from 'node:process';

export interface ProxyResult {
  status: number;
  body: Record<string, unknown>;
}

export function resolveAppsScriptUrl(rawQueryUrl: string): URL {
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

export function getDefaultAppsScriptConfig(): { hasDefaultScriptUrl: boolean } {
  const defaultUrl = String(process.env.APPS_SCRIPT_URL || '').trim();
  return {
    hasDefaultScriptUrl: Boolean(defaultUrl),
  };
}

export async function proxyAppsScriptGet(params: {
  rawUrl: string;
  action?: string;
  cabang?: string;
}): Promise<ProxyResult> {
  let targetUrl: URL;
  try {
    targetUrl = resolveAppsScriptUrl(params.rawUrl);
  } catch (err) {
    return {
      status: 400,
      body: {
        error:
          err instanceof Error ? err.message : 'URL Apps Script tidak valid.',
      },
    };
  }

  if (params.action && params.action.trim()) {
    targetUrl.searchParams.set('action', params.action.trim());
  }
  if (params.cabang && params.cabang.trim()) {
    targetUrl.searchParams.set('cabang', params.cabang.trim());
  }

  try {
    const upstream = await fetch(targetUrl.toString(), { redirect: 'follow' });
    const text = await upstream.text();

    if (
      upstream.url.includes('accounts.google.com') ||
      text.trim().startsWith('<!DOCTYPE') ||
      text.trim().startsWith('<html')
    ) {
      return {
        status: 403,
        body: {
          error:
            'Apps Script meminta login atau belum disetel ke "Anyone". Di Apps Script, pilih Deploy -> Kelola deployment -> Who has access: Anyone.',
        },
      };
    }

    const json = JSON.parse(text) as Record<string, unknown>;
    return { status: 200, body: json };
  } catch (err) {
    return {
      status: 500,
      body: {
        error:
          err instanceof Error
            ? err.message
            : 'Gagal membaca JSON dari endpoint Apps Script.',
      },
    };
  }
}

export async function proxyAppsScriptPost(params: {
  rawUrl: string;
  payload: unknown;
}): Promise<ProxyResult> {
  let targetUrl: URL;
  try {
    targetUrl = resolveAppsScriptUrl(params.rawUrl);
  } catch (err) {
    return {
      status: 400,
      body: {
        error:
          err instanceof Error ? err.message : 'URL Apps Script tidak valid.',
      },
    };
  }

  try {
    const postEndpoint = `${targetUrl.origin}${targetUrl.pathname}`;
    const upstream = await fetch(postEndpoint, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(params.payload ?? {}),
    });

    const text = await upstream.text();
    if (
      upstream.url.includes('accounts.google.com') ||
      text.trim().startsWith('<!DOCTYPE') ||
      text.trim().startsWith('<html')
    ) {
      return {
        status: 403,
        body: {
          error:
            'Apps Script meminta login atau belum disetel ke "Anyone". Periksa pengaturan Deploy Web App.',
        },
      };
    }

    const json = JSON.parse(text) as Record<string, unknown>;
    return { status: 200, body: json };
  } catch (err) {
    return {
      status: 500,
      body: {
        error:
          err instanceof Error
            ? err.message
            : 'Gagal mengirim aksi ke Apps Script.',
      },
    };
  }
}
