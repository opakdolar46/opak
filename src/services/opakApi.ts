import { OpakDolarDashboardData } from '../types/dashboard';

export async function checkServerDefaultConfig(): Promise<{
  hasDefaultScriptUrl: boolean;
}> {
  try {
    const res = await fetch('/api/config');
    if (!res.ok) return { hasDefaultScriptUrl: false };
    return (await res.json()) as { hasDefaultScriptUrl: boolean };
  } catch {
    return { hasDefaultScriptUrl: false };
  }
}

export function validateAppsScriptUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Masukkan URL Web App Apps Script Anda.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format URL Apps Script tidak valid.');
  }
  if (
    parsed.protocol !== 'https:' ||
    (!parsed.hostname.endsWith('script.google.com') &&
      !parsed.hostname.endsWith('script.googleusercontent.com'))
  ) {
    throw new Error(
      'URL harus berasal dari Google Apps Script resmi (https://script.google.com/...).'
    );
  }
  return `${parsed.origin}${parsed.pathname}`;
}

async function readJsonSafe(res: Response): Promise<Record<string, any>> {
  const raw = await res.text();
  try {
    return JSON.parse(raw) as Record<string, any>;
  } catch {
    const preview = raw.trim().slice(0, 140);
    throw new Error(
      preview
        ? `Respons server bukan JSON (HTTP ${res.status}): ${preview}`
        : `Respons server kosong (HTTP ${res.status}).`
    );
  }
}

export async function fetchDashboardBos(
  scriptUrl: string,
  cabang = 'SEMUA'
): Promise<OpakDolarDashboardData> {
  const params = new URLSearchParams({
    action: 'getDashboardBos',
    cabang,
  });
  if (scriptUrl.trim()) {
    params.set('url', validateAppsScriptUrl(scriptUrl));
  }

  const res = await fetch(`/api/apps-script?${params.toString()}`);
  const body = await readJsonSafe(res);

  if (!res.ok) {
    throw new Error(
      body?.error ?? `Gagal memuat data Apps Script (status ${res.status}).`
    );
  }
  if (body?.status === 'error') {
    throw new Error(body?.message ?? 'Apps Script mengembalikan error.');
  }
  if (body?.status !== 'success' || !body?.data) {
    throw new Error(
      'Respons Apps Script tidak sesuai format OPak Dolar v3.0 (getDashboardBos).'
    );
  }

  const d = body.data;
  return {
    cabangAktif: cabang,
    ringkasan: d.ringkasan,
    stok_bahan: d.stok_bahan ?? {
      cabang,
      singkong_kupas_kg: 0,
      singkong_rebus_siap_kg: 0,
      jagung_rebus_siap_kg: 0,
    },
    cabang_list: Array.isArray(d.cabang_list) ? d.cabang_list : [],
    users_list: Array.isArray(d.users_list) ? d.users_list : [],
    penjualan_list: Array.isArray(d.penjualan_list) ? d.penjualan_list : [],
    pengeluaran_list: Array.isArray(d.pengeluaran_list) ? d.pengeluaran_list : [],
    kasbon_list: Array.isArray(d.kasbon_list) ? d.kasbon_list : [],
    riwayat_batch: Array.isArray(d.riwayat_batch) ? d.riwayat_batch : [],
    persiapan_list: Array.isArray(d.persiapan_list) ? d.persiapan_list : [],
    rekap_upah_karyawan: Array.isArray(d.rekap_upah_karyawan)
      ? d.rekap_upah_karyawan
      : [],
    payroll_list: Array.isArray(d.payroll_list) ? d.payroll_list : [],
  };
}

export async function executeAppsScriptPost(
  scriptUrl: string,
  payload: Record<string, unknown>
): Promise<{ message: string; data?: unknown }> {
  const qs = scriptUrl.trim()
    ? `?url=${encodeURIComponent(validateAppsScriptUrl(scriptUrl))}`
    : '';
  const res = await fetch(`/api/apps-script${qs}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await readJsonSafe(res);
  if (!res.ok) {
    throw new Error(body?.error ?? `Gagal menyimpan data (status ${res.status}).`);
  }
  if (body?.status === 'error') {
    throw new Error(body?.message ?? 'Operasi ditolak oleh Apps Script.');
  }
  return {
    message: body?.message ?? 'Berhasil disimpan',
    data: body?.data,
  };
}
