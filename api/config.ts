import { getDefaultAppsScriptConfig } from './_appsScriptProxy';

export async function GET(): Promise<Response> {
  return Response.json(getDefaultAppsScriptConfig());
}
