import React, { useMemo } from 'react';
import { ArrowRight, Building2, Factory, Printer, Users } from 'lucide-react';
import { AppSection, OpakDolarDashboardData } from '../types/dashboard';
import { PdfReportType } from '../services/pdfReports';
import { formatIDR, formatNumber, isWithinDateRange } from '../utils/formatters';

interface MonitoringCabangViewProps {
  data: OpakDolarDashboardData;
  startDate: string;
  endDate: string;
  onSelectBranch: (cabang: string) => void;
  onNavigate: (section: AppSection) => void;
  onOpenPdf?: (reportType: PdfReportType, cabang: string) => void;
}

export const MonitoringCabangView: React.FC<MonitoringCabangViewProps> = ({
  data,
  startDate,
  endDate,
  onSelectBranch,
  onNavigate,
  onOpenPdf,
}) => {
  const branchRows = useMemo(() => {
    const names = Array.from(
      new Set(
        [
          ...data.cabang_list.map((c) => c.cabang),
          ...data.riwayat_batch.map((b) => b.cabang),
          ...data.penjualan_list.map((s) => s.cabang),
          ...data.pengeluaran_list.map((e) => e.cabang),
        ].filter(Boolean)
      )
    );

    return names.map((cab) => {
      const cfg = data.cabang_list.find(
        (c) => c.cabang.toLowerCase() === cab.toLowerCase()
      );
      const batches = data.riwayat_batch.filter(
        (b) =>
          b.cabang.toLowerCase() === cab.toLowerCase() &&
          isWithinDateRange(b.tanggal_selesai || b.tanggal_mulai, startDate, endDate)
      );
      const sales = data.penjualan_list.filter(
        (s) =>
          s.cabang.toLowerCase() === cab.toLowerCase() &&
          isWithinDateRange(s.tanggal, startDate, endDate)
      );
      const expenses = data.pengeluaran_list.filter(
        (e) =>
          e.cabang.toLowerCase() === cab.toLowerCase() &&
          isWithinDateRange(e.tanggal, startDate, endDate)
      );

      const batchAktif = batches.filter(
        (b) => String(b.status).toUpperCase() === 'PROSES'
      ).length;
      const produksiKg = batches
        .filter((b) => String(b.status).toUpperCase() !== 'PROSES')
        .reduce((sum, b) => sum + Number(b.hasil_opak_kg || 0), 0);

      const allTimeProduksi = data.riwayat_batch
        .filter(
          (b) =>
            b.cabang.toLowerCase() === cab.toLowerCase() &&
            String(b.status).toUpperCase() !== 'PROSES'
        )
        .reduce((sum, b) => sum + Number(b.hasil_opak_kg || 0), 0);
      const allTimeTerjual = data.penjualan_list
        .filter((s) => s.cabang.toLowerCase() === cab.toLowerCase())
        .reduce((sum, s) => sum + Number(s.total_kg || 0), 0);
      const stokLiveKg = Math.max(
        0,
        Number(cfg?.stok_awal_kg || 0) + allTimeProduksi - allTimeTerjual
      );

      const omzetRp = sales.reduce((sum, s) => sum + Number(s.total_rp || 0), 0);
      const lunasRp = sales
        .filter((s) => String(s.status_bayar || 'LUNAS').toUpperCase() !== 'TEMPO')
        .reduce((sum, s) => sum + Number(s.total_rp || 0), 0);
      const piutangRp = omzetRp - lunasRp;
      const biayaRp = expenses.reduce((sum, e) => sum + Number(e.jumlah_rp || 0), 0);
      const kasBersihRp = lunasRp - biayaRp;

      const workerCount = data.users_list.filter(
        (u) =>
          u.cabang.toLowerCase() === cab.toLowerCase() &&
          String(u.status).toUpperCase() === 'AKTIF' &&
          String(u.role).toUpperCase() !== 'BOS'
      ).length;

      return {
        cabang: cab,
        cfg,
        batchAktif,
        batchTotal: batches.length,
        produksiKg,
        stokLiveKg,
        omzetRp,
        lunasRp,
        piutangRp,
        biayaRp,
        kasBersihRp,
        workerCount,
      };
    });
  }, [data, startDate, endDate]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
            Performa Operasional & Keuangan per Cabang
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Pilih cabang untuk memfokuskan seluruh data grafik, stok, dan transaksi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('kelola')}
          className="self-start rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:bg-[#121815] dark:text-stone-200 dark:hover:bg-white/5"
        >
          Atur Tarif & Cabang
        </button>
      </div>

      {data.cabangAktif !== 'SEMUA' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          <span>
            Filter aktif di cabang <strong>{data.cabangAktif}</strong>. Kembalikan ke Semua Cabang agar perbandingan tampil lengkap.
          </span>
          <button
            type="button"
            onClick={() => onSelectBranch('SEMUA')}
            className="rounded-lg bg-emerald-700 px-3 py-1 font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600"
          >
            Muat Semua Cabang
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {branchRows.map((row) => {
          const isActive =
            data.cabangAktif.toLowerCase() === row.cabang.toLowerCase();
          return (
            <div
              key={row.cabang}
              className={`rounded-xl border p-5 transition ${
                isActive
                  ? 'border-emerald-600/60 bg-white dark:bg-[#121815]'
                  : 'border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-600/20 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                      {row.cabang}
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      <Users className="mr-1 inline h-3 w-3" />
                      {row.workerCount} karyawan ·{' '}
                      <Factory className="mx-1 inline h-3 w-3" />
                      {row.batchAktif} batch aktif
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {onOpenPdf && (
                    <button
                      type="button"
                      onClick={() => onOpenPdf('keuangan', row.cabang)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-700/25 bg-emerald-700/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-700/15 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                      title={`Cetak PDF cabang ${row.cabang}`}
                    >
                      <Printer className="h-3 w-3" />
                      <span>PDF</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectBranch(row.cabang);
                      onNavigate('dashboard');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
                  >
                    <span>Pantau</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-stone-100 pt-4 dark:border-[#222B26]">
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Produksi Periode
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-stone-900 font-mono-num dark:text-stone-50">
                    {formatNumber(row.produksiKg)} kg
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Stok Opak Live
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700 font-mono-num dark:text-emerald-400">
                    {formatNumber(row.stokLiveKg)} kg
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Omzet Penjualan
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-amber-600 font-mono-num dark:text-amber-400">
                    {formatIDR(row.omzetRp)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Kas Bersih
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-bold font-mono-num ${
                      row.kasBersihRp >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-500'
                    }`}
                  >
                    {formatIDR(row.kasBersihRp)}
                  </p>
                </div>
              </div>

              {row.cfg && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-[11px] text-stone-500 dark:border-[#222B26] dark:text-stone-400">
                  <span>Cetak {formatIDR(row.cfg.upah_per_kg)}/kg</span>
                  <span>Kupas {formatIDR(row.cfg.upah_kupas_per_kg)}/kg</span>
                  <span>Rebus {formatIDR(row.cfg.upah_rebus_per_kg)}/kg</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-400">
              <tr>
                <th className="px-4 py-3">Cabang</th>
                <th className="px-4 py-3 text-right">Produksi</th>
                <th className="px-4 py-3 text-right">Stok Live</th>
                <th className="px-4 py-3 text-right">Omzet</th>
                <th className="px-4 py-3 text-right">Piutang Tempo</th>
                <th className="px-4 py-3 text-right">Pengeluaran</th>
                <th className="px-4 py-3 text-right">Kas Bersih</th>
                <th className="px-4 py-3 text-right">Laporan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-[#222B26]">
              {branchRows.map((row) => (
                <tr
                  key={row.cabang}
                  className="hover:bg-stone-50/70 dark:hover:bg-white/[0.02]"
                >
                  <td className="px-4 py-3 font-semibold text-stone-900 dark:text-stone-50">
                    {row.cabang}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num text-stone-700 dark:text-stone-200">
                    {formatNumber(row.produksiKg)} kg
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num text-emerald-700 dark:text-emerald-400">
                    {formatNumber(row.stokLiveKg)} kg
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num text-amber-600 dark:text-amber-400">
                    {formatIDR(row.omzetRp)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num text-stone-600 dark:text-stone-300">
                    {formatIDR(row.piutangRp)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num text-stone-600 dark:text-stone-300">
                    {formatIDR(row.biayaRp)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-semibold font-mono-num ${
                      row.kasBersihRp >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-500'
                    }`}
                  >
                    {formatIDR(row.kasBersihRp)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {onOpenPdf && (
                      <button
                        type="button"
                        onClick={() => onOpenPdf('keuangan', row.cabang)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
                      >
                        <Printer className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />
                        <span>Cetak PDF</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
