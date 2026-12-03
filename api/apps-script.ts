import { proxyAppsScriptGet, proxyAppsScriptPost } from './_appsScriptProxy';

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const result = await proxyAppsScriptGet({
    rawUrl: searchParams.get('url') ?? '',
    action: searchParams.get('action') ?? '',
    cabang: searchParams.get('cabang') ?? '',
  });
  return Response.json(result.body, { status: result.status });
}

export async function POST(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  let payload: unknown = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }
  const result = await proxyAppsScriptPost({
    rawUrl: searchParams.get('url') ?? '',
    payload,
  });
  return Response.json(result.body, { status: result.status });
}
