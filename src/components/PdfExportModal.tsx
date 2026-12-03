import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  FileDown,
  Loader2,
  Printer,
  X,
} from 'lucide-react';
import { OpakDolarDashboardData } from '../types/dashboard';
import { currentMonthYm } from '../utils/formatters';
import {
  buildKeuanganReport,
  buildPenjualanReport,
  buildProduksiReport,
  generateOpakDolarPdf,
  PdfReportType,
} from '../services/pdfReports';

interface PdfExportModalProps {
  open: boolean;
  data: OpakDolarDashboardData;
  initialReportType?: PdfReportType;
  initialCabang?: string;
  onResolveBranchData?: (targetCabang: string) => Promise<OpakDolarDashboardData>;
  onSuccess?: (fileName: string) => void;
  onError?: (msg: string) => void;
  onClose: () => void;
}

const REPORT_TABS: Array<{ id: PdfReportType; label: string }> = [
  { id: 'penjualan', label: 'Penjualan Bulanan' },
  { id: 'produksi', label: 'Produksi & Absensi' },
  { id: 'keuangan', label: 'Keuangan Bos' },
];

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  open,
  data,
  initialReportType = 'keuangan',
  initialCabang,
  onResolveBranchData,
  onSuccess,
  onError,
  onClose,
}) => {
  const [reportType, setReportType] = useState<PdfReportType>(initialReportType);
  const [cabang, setCabang] = useState<string>(
    initialCabang || data.cabangAktif || 'SEMUA'
  );
  const [monthYm, setMonthYm] = useState<string>(() => currentMonthYm());
  const [exporting, setExporting] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewData, setPreviewData] = useState<OpakDolarDashboardData>(data);

  useEffect(() => {
    if (!open) return;
    setReportType(initialReportType);
    setCabang(initialCabang || data.cabangAktif || 'SEMUA');
    setPreviewData(data);
  }, [open, initialReportType, initialCabang, data]);

  // Auto-resolve branch data whenever user picks a branch outside current scope
  useEffect(() => {
    if (!open) return;
    const coversBranch =
      data.cabangAktif.toUpperCase() === 'SEMUA' ||
      data.cabangAktif.toLowerCase() === cabang.toLowerCase();

    if (coversBranch) {
      setPreviewData(data);
      return;
    }

    if (!onResolveBranchData) return;
    let active = true;
    setLoadingPreview(true);
    onResolveBranchData(cabang)
      .then((res) => {
        if (active) setPreviewData(res);
      })
      .catch((err) => {
        if (active) {
          onError?.(
            err instanceof Error
              ? err.message
              : 'Gagal memuat data cabang untuk pratinjau.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
    };
  }, [open, cabang, data, onResolveBranchData, onError]);

  const branchNames = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...data.cabang_list.map((c) => c.cabang),
            ...data.penjualan_list.map((s) => s.cabang),
            ...data.riwayat_batch.map((b) => b.cabang),
            ...data.pengeluaran_list.map((e) => e.cabang),
          ].filter(Boolean)
        )
      ),
    [data]
  );

  const penjualanModel = useMemo(
    () =>
      reportType === 'penjualan'
        ? buildPenjualanReport(previewData, { cabang, monthYm })
        : null,
    [reportType, previewData, cabang, monthYm]
  );

  const produksiModel = useMemo(
    () =>
      reportType === 'produksi'
        ? buildProduksiReport(previewData, { cabang, monthYm })
        : null,
    [reportType, previewData, cabang, monthYm]
  );

  const keuanganModel = useMemo(
    () =>
      reportType === 'keuangan'
        ? buildKeuanganReport(previewData, { cabang, monthYm })
        : null,
    [reportType, previewData, cabang, monthYm]
  );

  if (!open) return null;

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      const fileName = generateOpakDolarPdf(previewData, {
        reportType,
        cabang,
        monthYm,
      });
      onSuccess?.(fileName);
    } catch (err) {
      onError?.(
        err instanceof Error ? err.message : 'Gagal mengunduh file PDF.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadAllBranches = async () => {
    if (branchNames.length === 0) return;
    setExporting(true);
    try {
      let baseData = previewData;
      if (
        previewData.cabangAktif.toUpperCase() !== 'SEMUA' &&
        onResolveBranchData
      ) {
        baseData = await onResolveBranchData('SEMUA');
      }
      branchNames.forEach((b) => {
        generateOpakDolarPdf(baseData, {
          reportType,
          cabang: b,
          monthYm,
        });
      });
      onSuccess?.(`${branchNames.length} file PDF per cabang diunduh`);
    } catch (err) {
      onError?.(
        err instanceof Error ? err.message : 'Gagal mengunduh PDF per cabang.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleNativePrint = () => {
    window.print();
  };

  const isLandscape = reportType === 'produksi';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
    >
      <div className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-[#222B26] dark:bg-[#121815]">
        {/* Top Preview & Filter Bar */}
        <div className="flex flex-col gap-3 border-b border-stone-200 bg-white px-4 py-3 dark:border-[#222B26] dark:bg-[#121815] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h3
                id="pdf-preview-title"
                className="text-sm font-bold text-stone-900 dark:text-stone-50"
              >
                Pratinjau Dokumen PDF
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Periksa tampilan laporan sebelum cetak atau unduh PDF.
              </p>
            </div>

            <div className="inline-flex rounded-lg bg-stone-100 p-1 dark:bg-[#0B0F0D]">
              {REPORT_TABS.map((tab) => {
                const active = reportType === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setReportType(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1A241F] dark:text-emerald-300'
                        : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Branch Filter */}
            <div className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 dark:border-[#222B26] dark:bg-[#0B0F0D]">
              <Building2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <select
                value={cabang}
                onChange={(e) => setCabang(e.target.value)}
                aria-label="Pilih Cabang Laporan"
                className="bg-transparent text-xs font-medium text-stone-800 outline-none dark:text-stone-100"
              >
                <option value="SEMUA" className="dark:bg-[#121815]">
                  Semua Cabang
                </option>
                {branchNames.map((b) => (
                  <option key={b} value={b} className="dark:bg-[#121815]">
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {/* Month Picker */}
            <div className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 dark:border-[#222B26] dark:bg-[#0B0F0D]">
              <Calendar className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <input
                type="month"
                value={monthYm}
                onChange={(e) => setMonthYm(e.target.value)}
                aria-label="Pilih Bulan Laporan"
                className="bg-transparent text-xs font-medium text-stone-800 outline-none dark:text-stone-100"
              />
            </div>

            {branchNames.length > 1 && (
              <button
                type="button"
                disabled={exporting || loadingPreview}
                onClick={handleDownloadAllBranches}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
                title="Unduh file PDF terpisah untuk setiap cabang"
              >
                <FileDown className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Semua Cabang ({branchNames.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNativePrint}
              disabled={loadingPreview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exporting || loadingPreview}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              <span>Unduh PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-white/5 dark:hover:text-stone-200"
              aria-label="Tutup pratinjau PDF"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Paper Desk Preview */}
        <div className="relative flex-1 overflow-auto bg-stone-200/85 p-3 dark:bg-[#090D0B] sm:p-6">
          {loadingPreview && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/35 backdrop-blur-[1px]">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
              <span className="text-xs font-medium text-white">
                Memuat data cabang {cabang}...
              </span>
            </div>
          )}

          {/* White A4 Paper Sheet */}
          <div
            id="pdf-preview-sheet"
            className={`mx-auto rounded-xs border border-stone-300 bg-white text-[#18201C] shadow-xl ${
              isLandscape
                ? 'min-h-[680px] w-full max-w-[1060px] p-6 sm:p-8'
                : 'min-h-[960px] w-full max-w-[794px] p-6 sm:p-10'
            }`}
          >
            {/* 1. PREVIEW PENJUALAN BULANAN */}
            {penjualanModel && (
              <div>
                <h1 className="text-[17px] font-bold tracking-tight text-[#14532D]">
                  {penjualanModel.title}
                </h1>
                <p className="mt-1 text-[11px] font-bold text-[#18201C]">
                  BULAN : {penjualanModel.monthLabel} &nbsp;|&nbsp; CABANG :{' '}
                  {penjualanModel.branchLabel}
                </p>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-[#EBF2EB] font-bold text-[#18201C]">
                        <th className="w-10 border border-[#829188] px-2 py-1.5 text-center">
                          No
                        </th>
                        <th className="w-40 border border-[#829188] px-2.5 py-1.5 text-center">
                          Hari/Tanggal
                        </th>
                        <th className="w-44 border border-[#829188] px-2.5 py-1.5 text-center">
                          Jumlah (Kg/Bal)
                        </th>
                        <th className="w-32 border border-[#829188] px-2.5 py-1.5 text-center">
                          Harga
                        </th>
                        <th className="border border-[#829188] px-2.5 py-1.5 text-center">
                          Keterangan
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {penjualanModel.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="border border-[#829188] px-3 py-6 text-center text-stone-500"
                          >
                            Belum ada transaksi penjualan pada bulan dan cabang ini.
                          </td>
                        </tr>
                      ) : (
                        penjualanModel.rows.map((r) => (
                          <tr key={r.no}>
                            <td className="border border-[#829188] px-2 py-1.5 text-center tabular-nums">
                              {r.no}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5">
                              {r.hariTanggal}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5 tabular-nums">
                              {r.jumlahLabel}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5 text-right tabular-nums">
                              {r.hargaLabel}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5">
                              {r.keteranganLabel}
                            </td>
                          </tr>
                        ))
                      )}
                      <tr className="bg-[#F3EFE6] font-bold text-[#18201C]">
                        <td
                          colSpan={2}
                          className="border border-[#829188] px-2.5 py-1.5 text-center"
                        >
                          TOTAL
                        </td>
                        <td className="border border-[#829188] px-2.5 py-1.5 tabular-nums">
                          {penjualanModel.totalKgLabel}
                        </td>
                        <td className="border border-[#829188] px-2.5 py-1.5 text-right tabular-nums">
                          {penjualanModel.totalRpLabel}
                        </td>
                        <td className="border border-[#829188] px-2.5 py-1.5 font-normal">
                          {penjualanModel.totalFooterNote}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 2. PREVIEW PRODUKSI & ABSENSI BULANAN */}
            {produksiModel && (
              <div>
                <h1 className="text-[17px] font-bold tracking-tight text-[#14532D]">
                  {produksiModel.title}
                </h1>
                <p className="mt-1 text-[11px] font-bold text-[#18201C]">
                  BULAN : {produksiModel.monthLabel} &nbsp;|&nbsp; CABANG :{' '}
                  {produksiModel.branchLabel}
                </p>

                <div className="mt-3.5 overflow-x-auto">
                  <table className="w-full border-collapse text-[10px]">
                    <thead>
                      <tr className="bg-[#EBF2EB] font-bold text-[#18201C]">
                        <th
                          rowSpan={2}
                          className="w-8 border border-[#829188] px-1.5 py-1 text-center align-middle"
                        >
                          No
                        </th>
                        <th
                          rowSpan={2}
                          className="w-24 border border-[#829188] px-2 py-1 text-center align-middle"
                        >
                          Hari/Tanggal
                        </th>
                        <th
                          colSpan={2}
                          className="border border-[#829188] px-2 py-1 text-center"
                        >
                          JUMLAH BAHAN
                        </th>
                        <th
                          colSpan={2 + produksiModel.workerLabels.length}
                          className="border border-[#829188] px-2 py-1 text-center"
                        >
                          HASIL PRODUKSI
                        </th>
                        <th
                          rowSpan={2}
                          className="border border-[#829188] px-2 py-1 text-center align-middle"
                        >
                          KETERANGAN
                        </th>
                      </tr>
                      <tr className="bg-[#EBF2EB] font-bold text-[#18201C]">
                        <th className="w-20 border border-[#829188] px-1.5 py-1 text-center">
                          CAMPURAN
                        </th>
                        <th className="w-20 border border-[#829188] px-1.5 py-1 text-center">
                          JAGUNG
                        </th>
                        <th className="w-20 border border-[#829188] px-1.5 py-1 text-center">
                          KG
                        </th>
                        <th className="w-24 border border-[#829188] px-1.5 py-1 text-center">
                          BAL / LEBIH
                        </th>
                        {produksiModel.workerLabels.map((lbl, idx) => (
                          <th
                            key={`${lbl}-${idx}`}
                            className="w-20 border border-[#829188] px-1.5 py-1 text-center"
                          >
                            {lbl}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {produksiModel.rows.map((r) => (
                        <tr key={r.no}>
                          <td className="border border-[#829188] px-1.5 py-1 text-center tabular-nums">
                            {r.no}
                          </td>
                          <td className="border border-[#829188] px-2 py-1">
                            {r.weekday}
                          </td>
                          <td className="border border-[#829188] px-2 py-1 text-right tabular-nums">
                            {r.campuranLabel}
                          </td>
                          <td className="border border-[#829188] px-2 py-1 text-right tabular-nums">
                            {r.jagungLabel}
                          </td>
                          <td className="border border-[#829188] px-2 py-1 text-right tabular-nums">
                            {r.kgLabel}
                          </td>
                          <td className="border border-[#829188] px-2 py-1 text-center tabular-nums">
                            {r.balLebihLabel}
                          </td>
                          {r.workerCells.map((cell, idx) => (
                            <td
                              key={idx}
                              className="border border-[#829188] px-2 py-1 text-right tabular-nums"
                            >
                              {cell}
                            </td>
                          ))}
                          <td className="border border-[#829188] px-2 py-1">
                            {r.keterangan}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-[#F3EFE6] font-bold text-[#18201C]">
                        <td
                          colSpan={2}
                          className="border border-[#829188] px-2 py-1.5 text-center"
                        >
                          TOTAL
                        </td>
                        <td className="border border-[#829188] px-2 py-1.5 text-right tabular-nums">
                          {produksiModel.totalCampuranLabel}
                        </td>
                        <td className="border border-[#829188] px-2 py-1.5 text-right tabular-nums">
                          {produksiModel.totalJagungLabel}
                        </td>
                        <td className="border border-[#829188] px-2 py-1.5 text-right tabular-nums">
                          {produksiModel.totalKgLabel}
                        </td>
                        <td className="border border-[#829188] px-2 py-1.5 text-center tabular-nums">
                          {produksiModel.totalBalLebihLabel}
                        </td>
                        {produksiModel.totalWorkerLabels.map((lbl, idx) => (
                          <td
                            key={idx}
                            className="border border-[#829188] px-2 py-1.5 text-right tabular-nums"
                          >
                            {lbl}
                          </td>
                        ))}
                        <td className="border border-[#829188] px-2 py-1.5">
                          {produksiModel.totalSummaryNote}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 3. PREVIEW KEUANGAN BOS */}
            {keuanganModel && (
              <div>
                <h1 className="text-[17px] font-bold tracking-tight text-[#14532D]">
                  {keuanganModel.title}
                </h1>
                <p className="mt-1 text-[11px] font-bold text-[#18201C]">
                  BULAN: {keuanganModel.monthLabel} &nbsp;|&nbsp; CABANG:{' '}
                  {keuanganModel.branchLabel}
                </p>

                {/* Rounded Sage Summary Card */}
                <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-1.5 rounded-lg border border-[#C0CEC3] bg-[#F1F5F1] px-4 py-3 text-[11px] sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <p className="font-bold tabular-nums">
                      Pemasukan Lunas : {keuanganModel.pemasukanLunasLabel}
                    </p>
                    <p className="tabular-nums">
                      Piutang / Tempo : {keuanganModel.piutangTempoLabel}
                    </p>
                    <p>
                      Jumlah Transaksi : {keuanganModel.jumlahTransaksiLabel}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-bold tabular-nums">
                      Total Pengeluaran : {keuanganModel.totalPengeluaranLabel}
                    </p>
                    <p className="font-bold tabular-nums">
                      Kas Bersih : {keuanganModel.kasBersihLabel}
                    </p>
                  </div>
                </div>

                {/* Section A */}
                <h2 className="mt-5 text-xs font-bold text-[#18201C]">
                  A. RINCIAN PEMASUKAN (PENJUALAN)
                </h2>
                <div className="mt-1.5 overflow-x-auto">
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-[#EBF2EB] font-bold text-[#18201C]">
                        <th className="w-10 border border-[#829188] px-2 py-1.5 text-center">
                          No
                        </th>
                        <th className="w-36 border border-[#829188] px-2.5 py-1.5 text-center">
                          Tanggal
                        </th>
                        <th className="border border-[#829188] px-2.5 py-1.5 text-center">
                          Pembeli &amp; Keterangan
                        </th>
                        <th className="w-24 border border-[#829188] px-2.5 py-1.5 text-center">
                          Jumlah
                        </th>
                        <th className="w-32 border border-[#829188] px-2.5 py-1.5 text-center">
                          Total Rp
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {keuanganModel.salesRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="border border-[#829188] px-3 py-4 text-center text-stone-500"
                          >
                            Belum ada transaksi penjualan pada bulan ini.
                          </td>
                        </tr>
                      ) : (
                        keuanganModel.salesRows.map((r) => (
                          <tr key={r.no}>
                            <td className="border border-[#829188] px-2 py-1.5 text-center tabular-nums">
                              {r.no}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5">
                              {r.tanggal}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5">
                              {r.pembeliKeterangan}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5 tabular-nums">
                              {r.jumlahLabel}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5 text-right tabular-nums">
                              {r.totalRpLabel}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Section B */}
                <h2 className="mt-5 text-xs font-bold text-[#18201C]">
                  B. RINCIAN PENGELUARAN
                </h2>
                <div className="mt-1.5 overflow-x-auto">
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-[#EBF2EB] font-bold text-[#18201C]">
                        <th className="w-10 border border-[#829188] px-2 py-1.5 text-center">
                          No
                        </th>
                        <th className="w-36 border border-[#829188] px-2.5 py-1.5 text-center">
                          Tanggal
                        </th>
                        <th className="w-36 border border-[#829188] px-2.5 py-1.5 text-center">
                          Kategori
                        </th>
                        <th className="border border-[#829188] px-2.5 py-1.5 text-center">
                          Keterangan
                        </th>
                        <th className="w-32 border border-[#829188] px-2.5 py-1.5 text-center">
                          Jumlah Rp
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {keuanganModel.expenseRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="border border-[#829188] px-3 py-4 text-center text-stone-500"
                          >
                            Belum ada pengeluaran tercatat pada bulan ini.
                          </td>
                        </tr>
                      ) : (
                        keuanganModel.expenseRows.map((r) => (
                          <tr key={r.no}>
                            <td className="border border-[#829188] px-2 py-1.5 text-center tabular-nums">
                              {r.no}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5">
                              {r.tanggal}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5">
                              {r.kategori}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5">
                              {r.keterangan}
                            </td>
                            <td className="border border-[#829188] px-2.5 py-1.5 text-right tabular-nums">
                              {r.jumlahRpLabel}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Category Summary */}
                <div className="mt-4 text-[11px]">
                  <p className="font-bold text-[#18201C]">
                    Ringkasan Pengeluaran per Kategori:
                  </p>
                  {keuanganModel.categorySummary.length === 0 ? (
                    <p className="mt-1 pl-3 text-stone-500">
                      • Tidak ada pengeluaran tercatat pada bulan ini.
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-0.5 pl-3">
                      {keuanganModel.categorySummary.map((c) => (
                        <li key={c.kategori} className="tabular-nums">
                          • {c.kategori} : {c.totalLabel} ({c.count}x)
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
