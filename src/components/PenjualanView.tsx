import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { OpakDolarDashboardData, OpakDolarPenjualan } from '../types/dashboard';
import {
  exportRowsToCsv,
  formatDisplayDate,
  formatIDR,
  formatNumber,
  isWithinDateRange,
  todayYmd,
  toYmd,
} from '../utils/formatters';
import { ConfirmModal } from './ConfirmModal';

interface PenjualanViewProps {
  data: OpakDolarDashboardData;
  startDate: string;
  endDate: string;
  onMutate: (payload: Record<string, unknown>, successMsg?: string) => Promise<void>;
  onOpenPdf?: (cabang: string) => void;
}

export const PenjualanView: React.FC<PenjualanViewProps> = ({
  data,
  startDate,
  endDate,
  onMutate,
  onOpenPdf,
}) => {
  const defaultCabang =
    data.cabangAktif !== 'SEMUA'
      ? data.cabangAktif
      : data.cabang_list[0]?.cabang || '';

  const branchNames = useMemo(
    () =>
      data.cabang_list.length > 0
        ? data.cabang_list.map((c) => c.cabang)
        : defaultCabang
        ? [defaultCabang]
        : [],
    [data.cabang_list, defaultCabang]
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'SEMUA' | 'LUNAS' | 'TEMPO'>(
    'SEMUA'
  );
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [markPaidTarget, setMarkPaidTarget] = useState<OpakDolarPenjualan | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<OpakDolarPenjualan | null>(null);

  const [form, setForm] = useState({
    cabang: defaultCabang,
    tanggal: todayYmd(),
    pembeli: '',
    jumlah_bal: '',
    jumlah_kg_eceran: '',
    harga_per_kg: '',
    status_bayar: 'LUNAS' as 'LUNAS' | 'TEMPO',
    keterangan: '',
  });

  useEffect(() => {
    setForm((prev) =>
      defaultCabang && !branchNames.includes(prev.cabang)
        ? { ...prev, cabang: defaultCabang }
        : prev
    );
  }, [defaultCabang, branchNames]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.penjualan_list.filter((s) => {
      if (!isWithinDateRange(s.tanggal, startDate, endDate)) return false;
      const st = String(s.status_bayar || 'LUNAS').toUpperCase();
      if (statusFilter !== 'SEMUA' && st !== statusFilter) return false;
      if (q) {
        const text = `${s.id_penjualan} ${s.pembeli} ${s.cabang} ${s.keterangan}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [data.penjualan_list, startDate, endDate, statusFilter, search]);

  const summary = useMemo(() => {
    let omzet = 0;
    let lunas = 0;
    let piutang = 0;
    let totalKg = 0;
    filteredSales.forEach((s) => {
      const rp = Number(s.total_rp || 0);
      omzet += rp;
      totalKg += Number(s.total_kg || 0);
      if (String(s.status_bayar || 'LUNAS').toUpperCase() === 'TEMPO') {
        piutang += rp;
      } else {
        lunas += rp;
      }
    });
    return { omzet, lunas, piutang, totalKg };
  }, [filteredSales]);

  const previewKg =
    Math.max(0, Math.floor(Number(form.jumlah_bal || 0))) * 5 +
    Math.max(0, Number(form.jumlah_kg_eceran || 0));
  const previewRp = previewKg * Math.max(0, Number(form.harga_per_kg || 0));

  const handleCreateSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'createSale',
          cabang: form.cabang,
          tanggal: form.tanggal,
          pembeli: form.pembeli || 'Pembeli Umum',
          jumlah_bal: Number(form.jumlah_bal || 0),
          jumlah_kg_eceran: Number(form.jumlah_kg_eceran || 0),
          harga_per_kg: Number(form.harga_per_kg || 0),
          status_bayar: form.status_bayar,
          keterangan: form.keterangan,
          diinput_oleh: 'Bos',
        },
        'Penjualan berhasil dicatat'
      );
      setShowCreate(false);
      setForm({
        cabang: defaultCabang,
        tanggal: todayYmd(),
        pembeli: '',
        jumlah_bal: '',
        jumlah_kg_eceran: '',
        harga_per_kg: '',
        status_bayar: 'LUNAS',
        keterangan: '',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!markPaidTarget) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'markSalePaid',
          id_penjualan: markPaidTarget.id_penjualan,
        },
        'Penjualan ditandai LUNAS'
      );
      setMarkPaidTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSale = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'deleteSale',
          role: 'BOS',
          id_penjualan: deleteTarget.id_penjualan,
        },
        'Penjualan berhasil dihapus'
      );
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = () => {
    exportRowsToCsv(
      `penjualan-opak-dolar-${data.cabangAktif}.csv`,
      [
        'ID',
        'Tanggal',
        'Cabang',
        'Pembeli',
        'Bal',
        'Eceran (kg)',
        'Total (kg)',
        'Harga/kg',
        'Total (Rp)',
        'Status',
        'Keterangan',
      ],
      filteredSales.map((s) => [
        s.id_penjualan,
        toYmd(s.tanggal) || s.tanggal,
        s.cabang,
        s.pembeli,
        s.jumlah_bal,
        s.jumlah_kg_eceran,
        s.total_kg,
        s.harga_per_kg,
        s.total_rp,
        s.status_bayar,
        s.keterangan,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]">
        <div className="grid grid-cols-2 divide-x divide-y divide-stone-200/80 dark:divide-[#222B26] lg:grid-cols-4 lg:divide-y-0">
          <div className="p-4">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Total Omzet ({filteredSales.length} Nota)
            </p>
            <p className="mt-1.5 text-xl font-bold text-stone-900 font-mono-num dark:text-stone-50">
              {formatIDR(summary.omzet)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Volume Terjual
            </p>
            <p className="mt-1.5 text-xl font-bold text-stone-900 font-mono-num dark:text-stone-50">
              {formatNumber(summary.totalKg)} kg{' '}
              <span className="text-xs font-normal text-stone-400">
                ({formatNumber(Math.floor(summary.totalKg / 5))} Bal)
              </span>
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Uang Masuk (Lunas)
            </p>
            <p className="mt-1.5 text-xl font-bold text-emerald-700 font-mono-num dark:text-emerald-400">
              {formatIDR(summary.lunas)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Piutang Tempo
            </p>
            <p className="mt-1.5 text-xl font-bold text-amber-600 font-mono-num dark:text-amber-400">
              {formatIDR(summary.piutang)}
            </p>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200/90 bg-white p-4 dark:border-[#222B26] dark:bg-[#121815] lg:flex-row lg:items-center">
        <div className="inline-flex items-center gap-1 rounded-lg bg-stone-100 p-1 dark:bg-[#0B0F0D]">
          {(['SEMUA', 'LUNAS', 'TEMPO'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                statusFilter === st
                  ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1A241F] dark:text-emerald-300'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pembeli, ID nota, catatan..."
              className="w-56 rounded-lg border border-stone-200 bg-stone-50 py-1.5 pr-3 pl-8 text-xs text-stone-800 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
            />
          </div>
          {onOpenPdf && (
            <button
              type="button"
              onClick={() => onOpenPdf(data.cabangAktif)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-700/10 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-700/15 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                cabang: defaultCabang || prev.cabang,
                tanggal: prev.tanggal || todayYmd(),
              }));
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Catat Penjualan</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-400">
              <tr>
                <th className="px-4 py-3">Tanggal & Nota</th>
                <th className="px-4 py-3">Pembeli</th>
                <th className="px-4 py-3">Cabang</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Harga/kg</th>
                <th className="px-4 py-3 text-right">Total Nominal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-[#222B26]">
              {filteredSales.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-stone-500 dark:text-stone-400"
                  >
                    Belum ada transaksi penjualan pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredSales.map((s) => {
                  const isTempo =
                    String(s.status_bayar || 'LUNAS').toUpperCase() === 'TEMPO';
                  return (
                    <tr
                      key={s.id_penjualan}
                      className="hover:bg-stone-50/70 dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-900 font-mono-num dark:text-stone-50">
                          {formatDisplayDate(s.tanggal)}
                        </p>
                        <p className="text-[11px] text-stone-400 font-mono-num">
                          {s.id_penjualan}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-800 dark:text-stone-100">
                          {s.pembeli || 'Pembeli Umum'}
                        </p>
                        {s.keterangan && (
                          <p className="text-[11px] text-stone-400">
                            {s.keterangan}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-700 dark:text-stone-300">
                        {s.cabang}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-stone-700 dark:text-stone-200">
                        {formatNumber(s.total_kg)} kg
                        <p className="text-[11px] text-stone-400">
                          {s.jumlah_bal} Bal + {s.jumlah_kg_eceran} kg
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-stone-600 dark:text-stone-300">
                        {formatIDR(s.harga_per_kg)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold font-mono-num text-stone-900 dark:text-stone-50">
                        {formatIDR(s.total_rp)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            isTempo
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isTempo ? 'TEMPO' : 'LUNAS'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isTempo && (
                            <button
                              type="button"
                              onClick={() => setMarkPaidTarget(s)}
                              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600"
                            >
                              Lunasi
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-500/10 hover:text-rose-500"
                            title="Hapus penjualan"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Catat Penjualan */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-[#222B26] dark:bg-[#121815]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                Catat Penjualan Opak
              </h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSale} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500">
                    Cabang
                  </span>
                  <select
                    value={form.cabang}
                    onChange={(e) => setForm({ ...form, cabang: e.target.value })}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  >
                    {branchNames.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500">
                    Tanggal
                  </span>
                  <input
                    type="date"
                    required
                    value={form.tanggal}
                    onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-stone-500">
                  Nama Pembeli / Toko *
                </span>
                <input
                  type="text"
                  required
                  value={form.pembeli}
                  onChange={(e) => setForm({ ...form, pembeli: e.target.value })}
                  placeholder="Contoh: Toko Berkah"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                />
              </label>
              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500">
                    Jumlah Bal (5kg)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={form.jumlah_bal}
                    onChange={(e) =>
                      setForm({ ...form, jumlah_bal: e.target.value })
                    }
                    placeholder="0"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500">
                    Eceran (kg)
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={form.jumlah_kg_eceran}
                    onChange={(e) =>
                      setForm({ ...form, jumlah_kg_eceran: e.target.value })
                    }
                    placeholder="0"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500">
                    Harga / kg (Rp) *
                  </span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.harga_per_kg}
                    onChange={(e) =>
                      setForm({ ...form, harga_per_kg: e.target.value })
                    }
                    placeholder="25000"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2.5 text-xs">
                <span className="text-stone-600 dark:text-stone-300">
                  Total Berat:{' '}
                  <strong className="font-mono-num">{formatNumber(previewKg)} kg</strong>
                </span>
                <span className="font-bold text-emerald-700 font-mono-num dark:text-emerald-400">
                  {formatIDR(previewRp)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500">
                    Status Pembayaran
                  </span>
                  <select
                    value={form.status_bayar}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status_bayar: e.target.value as 'LUNAS' | 'TEMPO',
                      })
                    }
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  >
                    <option value="LUNAS">LUNAS</option>
                    <option value="TEMPO">TEMPO (Piutang)</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500">
                    Keterangan
                  </span>
                  <input
                    type="text"
                    value={form.keterangan}
                    onChange={(e) =>
                      setForm({ ...form, keterangan: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submitting || previewKg <= 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>Simpan Penjualan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(markPaidTarget)}
        title="Tandai Penjualan LUNAS?"
        description={
          markPaidTarget
            ? `Konfirmasi pelunasan nota ${markPaidTarget.id_penjualan} (${markPaidTarget.pembeli}) sebesar ${formatIDR(markPaidTarget.total_rp)}?`
            : ''
        }
        confirmLabel="Ya, Tandai Lunas"
        tone="emerald"
        isSubmitting={submitting}
        onConfirm={handleMarkPaid}
        onCancel={() => setMarkPaidTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Transaksi Penjualan?"
        description={
          deleteTarget
            ? `Hapus nota ${deleteTarget.id_penjualan} (${deleteTarget.pembeli} · ${formatIDR(deleteTarget.total_rp)}) dari Google Sheet?`
            : ''
        }
        confirmLabel="Ya, Hapus"
        tone="danger"
        isSubmitting={submitting}
        onConfirm={handleDeleteSale}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
