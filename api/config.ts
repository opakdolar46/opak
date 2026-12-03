import process from 'node:process';

interface VercelRequestLike {
  method?: string;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string | string[]) => void;
}

export default function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
) {
  if (req.method && req.method !== 'GET') {
    res.setHeader?.('Allow', ['GET']);
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const defaultUrl = String(process.env.APPS_SCRIPT_URL || '').trim();
  return res.status(200).json({
    hasDefaultScriptUrl: Boolean(defaultUrl),
  });
}
