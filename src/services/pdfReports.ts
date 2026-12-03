import { jsPDF } from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';
import { OpakDolarDashboardData } from '../types/dashboard';
import {
  formatMonthYearID,
  formatWeekdaySlashDate,
  toYmd,
} from '../utils/formatters';

export type PdfReportType = 'penjualan' | 'produksi' | 'keuangan';

export interface PdfReportParams {
  reportType: PdfReportType;
  cabang: string; // 'SEMUA' or exact branch name
  monthYm: string; // 'YYYY-MM'
}

export interface PenjualanReportRow {
  no: number;
  hariTanggal: string;
  jumlahLabel: string;
  hargaLabel: string;
  keteranganLabel: string;
}

export interface PenjualanReportModel {
  title: string;
  monthLabel: string;
  branchLabel: string;
  rows: PenjualanReportRow[];
  totalKgLabel: string;
  totalRpLabel: string;
  totalFooterNote: string;
}

export interface ProduksiDayRow {
  no: number;
  weekday: string;
  campuranLabel: string;
  jagungLabel: string;
  kgLabel: string;
  balLebihLabel: string;
  workerCells: string[];
  keterangan: string;
}

export interface ProduksiReportModel {
  title: string;
  monthLabel: string;
  branchLabel: string;
  workerLabels: string[];
  rows: ProduksiDayRow[];
  totalCampuranLabel: string;
  totalJagungLabel: string;
  totalKgLabel: string;
  totalBalLebihLabel: string;
  totalWorkerLabels: string[];
  totalSummaryNote: string;
}

export interface KeuanganSalesRow {
  no: number;
  tanggal: string;
  pembeliKeterangan: string;
  jumlahLabel: string;
  totalRpLabel: string;
}

export interface KeuanganExpenseRow {
  no: number;
  tanggal: string;
  kategori: string;
  keterangan: string;
  jumlahRpLabel: string;
}

export interface KeuanganReportModel {
  title: string;
  monthLabel: string;
  branchLabel: string;
  pemasukanLunasLabel: string;
  piutangTempoLabel: string;
  totalPengeluaranLabel: string;
  kasBersihLabel: string;
  jumlahTransaksiLabel: string;
  salesRows: KeuanganSalesRow[];
  expenseRows: KeuanganExpenseRow[];
  categorySummary: Array<{ kategori: string; totalLabel: string; count: number }>;
}

const FOREST_GREEN: [number, number, number] = [20, 83, 45];
const HEAD_SAGE: [number, number, number] = [235, 242, 235];
const CREAM_TOTAL: [number, number, number] = [243, 239, 230];
const BORDER_GRAY: [number, number, number] = [130, 145, 136];
const INK_DARK: [number, number, number] = [24, 32, 28];

function formatNumId(val: number, maxDecimals = 2): string {
  if (!Number.isFinite(val)) return '0';
  const rounded = Math.round(val * 100) / 100;
  const hasFraction = Math.abs(rounded - Math.round(rounded)) > 0.001;
  return rounded.toLocaleString('id-ID', {
    maximumFractionDigits: hasFraction ? maxDecimals : 0,
  });
}

function formatRp(val: number): string {
  const rounded = Math.round(Number(val) || 0);
  const abs = Math.abs(rounded).toLocaleString('id-ID');
  return rounded < 0 ? `-Rp ${abs}` : `Rp ${abs}`;
}

function formatKgCell(val: number, showUnitWhenEmpty = false): string {
  if (!val || val <= 0) {
    return showUnitWhenEmpty ? 'kg' : '0 kg';
  }
  return `${formatNumId(val)} kg`;
}

function sanitizeFilePart(s: string): string {
  return s
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function matchesBranch(rowBranch: string, targetBranch: string): boolean {
  if (!targetBranch || targetBranch.toUpperCase() === 'SEMUA') return true;
  return rowBranch.trim().toLowerCase() === targetBranch.trim().toLowerCase();
}

function matchesMonth(rawDate: unknown, monthYm: string): boolean {
  if (!monthYm) return true;
  const ymd = toYmd(rawDate);
  return ymd.startsWith(monthYm);
}

/* ============================================================================
   SHARED REPORT DATA BUILDERS (1:1 SOURCE FOR PREVIEW & PDF)
   ============================================================================ */

export function buildPenjualanReport(
  data: OpakDolarDashboardData,
  { cabang, monthYm }: Omit<PdfReportParams, 'reportType'>
): PenjualanReportModel {
  const monthLabel = formatMonthYearID(monthYm);
  const branchLabel = cabang.toUpperCase() === 'SEMUA' ? 'SEMUA' : cabang;

  const sales = data.penjualan_list
    .filter(
      (s) =>
        matchesBranch(s.cabang, cabang) && matchesMonth(s.tanggal, monthYm)
    )
    .slice()
    .sort((a, b) => toYmd(a.tanggal).localeCompare(toYmd(b.tanggal)));

  let totalKg = 0;
  let totalRp = 0;
  let totalLunasRp = 0;
  let totalTempoRp = 0;

  const rows: PenjualanReportRow[] = sales.map((s, idx) => {
    const kg = Number(s.total_kg || 0);
    const bal = Number(s.jumlah_bal || 0);
    const ecer = Number(s.jumlah_kg_eceran || 0);
    const nominal = Number(s.total_rp || 0);
    const status = String(s.status_bayar || 'LUNAS').toUpperCase();

    totalKg += kg;
    totalRp += nominal;
    if (status === 'TEMPO') {
      totalTempoRp += nominal;
    } else {
      totalLunasRp += nominal;
    }

    const pembeliLabel = s.pembeli || 'Umum';
    const noteSuffix = s.keterangan ? ` (${s.keterangan})` : '';
    const cabangTag =
      cabang.toUpperCase() === 'SEMUA' && s.cabang ? ` · ${s.cabang}` : '';

    return {
      no: idx + 1,
      hariTanggal: formatWeekdaySlashDate(s.tanggal),
      jumlahLabel: `${formatNumId(kg)} kg (${bal} Bal + ${formatNumId(ecer)} kg)`,
      hargaLabel: formatRp(nominal),
      keteranganLabel: `${pembeliLabel} • ${status}${cabangTag}${noteSuffix}`,
    };
  });

  return {
    title: 'OPAK DOLAR — LAPORAN PENJUALAN BULANAN',
    monthLabel,
    branchLabel,
    rows,
    totalKgLabel: `${formatNumId(totalKg)} kg`,
    totalRpLabel: formatRp(totalRp),
    totalFooterNote: `Lunas ${formatRp(totalLunasRp)} | Tempo ${formatRp(totalTempoRp)}`,
  };
}

export function buildProduksiReport(
  data: OpakDolarDashboardData,
  { cabang, monthYm }: Omit<PdfReportParams, 'reportType'>
): ProduksiReportModel {
  const monthLabel = formatMonthYearID(monthYm);
  const branchLabel = cabang.toUpperCase() === 'SEMUA' ? 'SEMUA' : cabang;

  const [yearNum, monthNum] = monthYm.split('-').map(Number);
  const daysInMonth =
    yearNum && monthNum ? new Date(yearNum, monthNum, 0).getDate() : 30;

  const candidateWorkers = data.users_list.filter((u) => {
    if (!matchesBranch(u.cabang, cabang)) return false;
    return String(u.role || '').toUpperCase() === 'KARYAWAN';
  });

  const fallbackWorkers =
    candidateWorkers.length > 0
      ? candidateWorkers
      : data.users_list.filter(
          (u) =>
            matchesBranch(u.cabang, cabang) &&
            String(u.role || '').toUpperCase() !== 'BOS'
        );

  const workerColumns = fallbackWorkers.slice(0, 6).map((w) => {
    const firstWord = (w.nama_lengkap || w.username || 'TIM')
      .trim()
      .split(/\s+/)[0]
      .toUpperCase();
    return {
      key: w.username || firstWord,
      label: firstWord.slice(0, 10),
    };
  });

  if (workerColumns.length === 0) {
    workerColumns.push({ key: 'tim', label: 'TIM' });
  }

  const branchBatches = data.riwayat_batch.filter((b) =>
    matchesBranch(b.cabang, cabang)
  );

  let sumCampuran = 0;
  let sumJagung = 0;
  let sumOpak = 0;
  const sumPerWorker = new Array(workerColumns.length).fill(0) as number[];

  const rows: ProduksiDayRow[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dd = String(day).padStart(2, '0');
    const mm = String(monthNum).padStart(2, '0');
    const dayYmd = `${yearNum}-${mm}-${dd}`;
    const dt = new Date(yearNum, monthNum - 1, day);
    const weekday = dt.toLocaleDateString('id-ID', { weekday: 'long' });

    const doneOnDay = branchBatches.filter(
      (b) =>
        String(b.status || '').toUpperCase() !== 'PROSES' &&
        toYmd(b.tanggal_selesai || b.tanggal_mulai) === dayYmd
    );
    const activeOnDay = branchBatches.filter(
      (b) =>
        String(b.status || '').toUpperCase() === 'PROSES' &&
        toYmd(b.tanggal_mulai) === dayYmd
    );

    const batchesForDay = doneOnDay.length > 0 ? doneOnDay : activeOnDay;

    let campuranKg = 0;
    let jagungKg = 0;
    let opakKg = 0;
    let totalHadir = 0;
    const notes: string[] = [];

    batchesForDay.forEach((b) => {
      const singkong = Number(b.total_singkong_kg || 0);
      const jagung = Number(b.total_jagung_kg || 0);
      campuranKg += singkong + jagung;
      jagungKg += jagung;
      if (String(b.status || '').toUpperCase() !== 'PROSES') {
        opakKg += Number(b.hasil_opak_kg || 0);
        totalHadir += Number(b.total_hadir_orang_hari || 0);
      } else {
        notes.push(`Proses (${b.batch_id})`);
      }
      if (b.keterangan && b.keterangan.trim()) {
        notes.push(b.keterangan.trim());
      }
    });

    sumCampuran += campuranKg;
    sumJagung += jagungKg;
    sumOpak += opakKg;

    const bal = Math.floor(opakKg / 5);
    const sisa = Math.round((opakKg % 5) * 100) / 100;
    const balText = opakKg > 0 ? `${bal} Bal + ${formatNumId(sisa)}` : '-';

    const workerCells: string[] = [];
    if (opakKg > 0) {
      const activeCount = Math.min(
        workerColumns.length,
        Math.max(1, Math.round(totalHadir || workerColumns.length))
      );
      const share = opakKg / activeCount;
      for (let wIdx = 0; wIdx < workerColumns.length; wIdx++) {
        if (wIdx < activeCount) {
          sumPerWorker[wIdx] += share;
          workerCells.push(`${formatNumId(share)} kg`);
        } else {
          workerCells.push('kg');
        }
      }
    } else {
      for (let wIdx = 0; wIdx < workerColumns.length; wIdx++) {
        workerCells.push('kg');
      }
    }

    rows.push({
      no: day,
      weekday,
      campuranLabel: formatKgCell(campuranKg, true),
      jagungLabel: formatKgCell(jagungKg, true),
      kgLabel: formatKgCell(opakKg, true),
      balLebihLabel: balText,
      workerCells,
      keterangan: notes.join('; '),
    });
  }

  const totalBal = Math.floor(sumOpak / 5);
  const totalSisa = Math.round((sumOpak % 5) * 100) / 100;

  return {
    title: 'OPAK DOLAR — LAPORAN PRODUKSI & ABSENSI BULANAN',
    monthLabel,
    branchLabel,
    workerLabels: workerColumns.map((w) => w.label),
    rows,
    totalCampuranLabel: `${formatNumId(sumCampuran)} kg`,
    totalJagungLabel: `${formatNumId(sumJagung)} kg`,
    totalKgLabel: `${formatNumId(sumOpak)} kg`,
    totalBalLebihLabel: `${totalBal} Bal + ${formatNumId(totalSisa)}`,
    totalWorkerLabels: sumPerWorker.map((s) => `${formatNumId(s)} kg`),
    totalSummaryNote: `Total ${formatNumId(sumOpak)} kg (${totalBal} Bal)`,
  };
}

export function buildKeuanganReport(
  data: OpakDolarDashboardData,
  { cabang, monthYm }: Omit<PdfReportParams, 'reportType'>
): KeuanganReportModel {
  const monthLabel = formatMonthYearID(monthYm);
  const branchLabel =
    cabang.toUpperCase() === 'SEMUA' ? 'Pusat & Semua Cabang' : cabang;

  const sales = data.penjualan_list
    .filter(
      (s) =>
        matchesBranch(s.cabang, cabang) && matchesMonth(s.tanggal, monthYm)
    )
    .slice()
    .sort((a, b) => toYmd(a.tanggal).localeCompare(toYmd(b.tanggal)));

  const expenses = data.pengeluaran_list
    .filter(
      (e) =>
        matchesBranch(e.cabang, cabang) && matchesMonth(e.tanggal, monthYm)
    )
    .slice()
    .sort((a, b) => toYmd(a.tanggal).localeCompare(toYmd(b.tanggal)));

  let pemasukanLunas = 0;
  let piutangTempo = 0;
  sales.forEach((s) => {
    const rp = Number(s.total_rp || 0);
    if (String(s.status_bayar || 'LUNAS').toUpperCase() === 'TEMPO') {
      piutangTempo += rp;
    } else {
      pemasukanLunas += rp;
    }
  });

  let totalPengeluaran = 0;
  const catMap: Record<string, { total: number; count: number }> = {};
  expenses.forEach((e) => {
    const rp = Number(e.jumlah_rp || 0);
    totalPengeluaran += rp;
    const kat = e.kategori || 'Lain-lain';
    if (!catMap[kat]) catMap[kat] = { total: 0, count: 0 };
    catMap[kat].total += rp;
    catMap[kat].count += 1;
  });

  const kasBersih = pemasukanLunas - totalPengeluaran;

  const salesRows: KeuanganSalesRow[] = sales.map((s, idx) => {
    const st = String(s.status_bayar || 'LUNAS').toUpperCase();
    const pembeli = s.pembeli || 'Pembeli Umum';
    const note = s.keterangan ? ` - ${s.keterangan}` : '';
    const cabInfo =
      cabang.toUpperCase() === 'SEMUA' && s.cabang ? ` [${s.cabang}]` : '';
    return {
      no: idx + 1,
      tanggal: formatWeekdaySlashDate(s.tanggal),
      pembeliKeterangan: `${pembeli} (${st})${cabInfo}${note}`,
      jumlahLabel: `${formatNumId(Number(s.total_kg || 0))} kg`,
      totalRpLabel: formatRp(Number(s.total_rp || 0)),
    };
  });

  const expenseRows: KeuanganExpenseRow[] = expenses.map((e, idx) => {
    const cabInfo =
      cabang.toUpperCase() === 'SEMUA' && e.cabang ? `[${e.cabang}] ` : '';
    return {
      no: idx + 1,
      tanggal: formatWeekdaySlashDate(e.tanggal),
      kategori: e.kategori || 'Lain-lain',
      keterangan: `${cabInfo}${e.keterangan || '-'}`,
      jumlahRpLabel: formatRp(Number(e.jumlah_rp || 0)),
    };
  });

  const categorySummary = Object.entries(catMap)
    .sort((a, b) => b[1].total - a[1].total)
    .map(([kategori, info]) => ({
      kategori,
      totalLabel: formatRp(info.total),
      count: info.count,
    }));

  return {
    title: 'OPAK DOLAR — LAPORAN KEUANGAN BOS',
    monthLabel,
    branchLabel,
    pemasukanLunasLabel: formatRp(pemasukanLunas),
    piutangTempoLabel: formatRp(piutangTempo),
    totalPengeluaranLabel: formatRp(totalPengeluaran),
    kasBersihLabel: formatRp(kasBersih),
    jumlahTransaksiLabel: `${sales.length} Penjualan, ${expenses.length} Pengeluaran`,
    salesRows,
    expenseRows,
    categorySummary,
  };
}

/* ============================================================================
   1. LAPORAN PENJUALAN BULANAN (Portrait A4 PDF)
   ============================================================================ */
export function generatePenjualanPdf(
  data: OpakDolarDashboardData,
  params: Omit<PdfReportParams, 'reportType'>
): string {
  const model = buildPenjualanReport(data, params);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...FOREST_GREEN);
  doc.text(model.title, 12, 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK_DARK);
  doc.text(`BULAN : ${model.monthLabel}   |   CABANG : ${model.branchLabel}`, 12, 22);

  const bodyRows: RowInput[] = model.rows.map((r) => [
    String(r.no),
    r.hariTanggal,
    r.jumlahLabel,
    r.hargaLabel,
    r.keteranganLabel,
  ]);

  if (bodyRows.length === 0) {
    bodyRows.push([
      {
        content: 'Belum ada transaksi penjualan pada bulan dan cabang ini.',
        colSpan: 5,
        styles: { halign: 'center', textColor: [110, 118, 113] },
      },
    ]);
  }

  bodyRows.push([
    {
      content: 'TOTAL',
      colSpan: 2,
      styles: { halign: 'center', fontStyle: 'bold', fillColor: CREAM_TOTAL },
    },
    {
      content: model.totalKgLabel,
      styles: { halign: 'left', fontStyle: 'bold', fillColor: CREAM_TOTAL },
    },
    {
      content: model.totalRpLabel,
      styles: { halign: 'right', fontStyle: 'bold', fillColor: CREAM_TOTAL },
    },
    {
      content: model.totalFooterNote,
      styles: { halign: 'left', fontStyle: 'normal', fillColor: CREAM_TOTAL },
    },
  ]);

  autoTable(doc, {
    startY: 27,
    margin: { left: 12, right: 12, bottom: 14 },
    head: [['No', 'Hari/Tanggal', 'Jumlah (Kg/Bal)', 'Harga', 'Keterangan']],
    body: bodyRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: INK_DARK,
      lineColor: BORDER_GRAY,
      lineWidth: 0.22,
      cellPadding: { top: 2.3, right: 2.5, bottom: 2.3, left: 2.5 },
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEAD_SAGE,
      textColor: INK_DARK,
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 11 },
      1: { halign: 'left', cellWidth: 38 },
      2: { halign: 'left', cellWidth: 44 },
      3: { halign: 'right', cellWidth: 32 },
      4: { halign: 'left' },
    },
  });

  const fileName = `Laporan-Penjualan-Opak-Dolar-${sanitizeFilePart(model.branchLabel)}-${params.monthYm}.pdf`;
  doc.save(fileName);
  return fileName;
}

/* ============================================================================
   2. LAPORAN PRODUKSI & ABSENSI BULANAN (Landscape A4 PDF)
   ============================================================================ */
export function generateProduksiAbsensiPdf(
  data: OpakDolarDashboardData,
  params: Omit<PdfReportParams, 'reportType'>
): string {
  const model = buildProduksiReport(data, params);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...FOREST_GREEN);
  doc.text(model.title, 12, 14);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK_DARK);
  doc.text(`BULAN : ${model.monthLabel}   |   CABANG : ${model.branchLabel}`, 12, 19.5);

  const bodyRows: RowInput[] = model.rows.map((r) => [
    String(r.no),
    r.weekday,
    r.campuranLabel,
    r.jagungLabel,
    r.kgLabel,
    r.balLebihLabel,
    ...r.workerCells,
    r.keterangan,
  ]);

  bodyRows.push([
    {
      content: 'TOTAL',
      colSpan: 2,
      styles: { halign: 'center', fontStyle: 'bold', fillColor: CREAM_TOTAL },
    },
    {
      content: model.totalCampuranLabel,
      styles: { halign: 'right', fontStyle: 'bold', fillColor: CREAM_TOTAL },
    },
    {
      content: model.totalJagungLabel,
      styles: { halign: 'right', fontStyle: 'bold', fillColor: CREAM_TOTAL },
    },
    {
      content: model.totalKgLabel,
      styles: { halign: 'right', fontStyle: 'bold', fillColor: CREAM_TOTAL },
    },
    {
      content: model.totalBalLebihLabel,
      styles: { halign: 'center', fontStyle: 'bold', fillColor: CREAM_TOTAL },
    },
    ...model.totalWorkerLabels.map((lbl) => ({
      content: lbl,
      styles: {
        halign: 'right' as const,
        fontStyle: 'bold' as const,
        fillColor: CREAM_TOTAL,
      },
    })),
    {
      content: model.totalSummaryNote,
      styles: { halign: 'left', fontStyle: 'bold', fillColor: CREAM_TOTAL },
    },
  ]);

  const headRows: RowInput[] = [
    [
      { content: 'No', rowSpan: 2, styles: { valign: 'middle' } },
      { content: 'Hari/Tanggal', rowSpan: 2, styles: { valign: 'middle' } },
      { content: 'JUMLAH BAHAN', colSpan: 2 },
      { content: 'HASIL PRODUKSI', colSpan: 2 + model.workerLabels.length },
      { content: 'KETERANGAN', rowSpan: 2, styles: { valign: 'middle' } },
    ],
    ['CAMPURAN', 'JAGUNG', 'KG', 'BAL / LEBIH', ...model.workerLabels],
  ];

  const colStyles: Record<
    number,
    { halign?: 'left' | 'center' | 'right'; cellWidth?: number }
  > = {
    0: { halign: 'center', cellWidth: 9 },
    1: { halign: 'left', cellWidth: 23 },
    2: { halign: 'right', cellWidth: 21 },
    3: { halign: 'right', cellWidth: 20 },
    4: { halign: 'right', cellWidth: 20 },
    5: { halign: 'center', cellWidth: 24 },
  };
  const workerWidth = Math.max(
    18,
    Math.min(34, Math.floor(86 / model.workerLabels.length))
  );
  model.workerLabels.forEach((_, idx) => {
    colStyles[6 + idx] = { halign: 'right', cellWidth: workerWidth };
  });
  colStyles[6 + model.workerLabels.length] = { halign: 'left' };

  autoTable(doc, {
    startY: 23,
    margin: { left: 12, right: 12, bottom: 10 },
    head: headRows,
    body: bodyRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      textColor: INK_DARK,
      lineColor: BORDER_GRAY,
      lineWidth: 0.2,
      cellPadding: { top: 1.15, right: 2, bottom: 1.15, left: 2 },
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEAD_SAGE,
      textColor: INK_DARK,
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 7.5,
    },
    columnStyles: colStyles,
  });

  const fileName = `Laporan-Produksi-Absensi-Opak-Dolar-${sanitizeFilePart(model.branchLabel)}-${params.monthYm}.pdf`;
  doc.save(fileName);
  return fileName;
}

/* ============================================================================
   3. LAPORAN KEUANGAN BOS (Portrait A4 PDF)
   ============================================================================ */
export function generateKeuanganBosPdf(
  data: OpakDolarDashboardData,
  params: Omit<PdfReportParams, 'reportType'>
): string {
  const model = buildKeuanganReport(data, params);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...FOREST_GREEN);
  doc.text(model.title, 12, 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK_DARK);
  doc.text(`BULAN : ${model.monthLabel}   |   CABANG : ${model.branchLabel}`, 12, 22);

  doc.setFillColor(241, 245, 241);
  doc.setDrawColor(192, 206, 195);
  doc.setLineWidth(0.35);
  doc.roundedRect(12, 26, 186, 22, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...INK_DARK);
  doc.text(`Pemasukan Lunas : ${model.pemasukanLunasLabel}`, 16, 32.5);
  doc.text(`Total Pengeluaran : ${model.totalPengeluaranLabel}`, 112, 32.5);

  doc.setFont('helvetica', 'normal');
  doc.text(`Piutang / Tempo : ${model.piutangTempoLabel}`, 16, 38.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Kas Bersih : ${model.kasBersihLabel}`, 112, 38.5);

  doc.setFont('helvetica', 'normal');
  doc.text(`Jumlah Transaksi : ${model.jumlahTransaksiLabel}`, 16, 44.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.text('A. RINCIAN PEMASUKAN (PENJUALAN)', 12, 56);

  const salesBody: RowInput[] = model.salesRows.map((r) => [
    String(r.no),
    r.tanggal,
    r.pembeliKeterangan,
    r.jumlahLabel,
    r.totalRpLabel,
  ]);
  if (salesBody.length === 0) {
    salesBody.push([
      {
        content: 'Belum ada transaksi penjualan pada bulan ini.',
        colSpan: 5,
        styles: { halign: 'center', textColor: [110, 118, 113] },
      },
    ]);
  }

  autoTable(doc, {
    startY: 59,
    margin: { left: 12, right: 12, bottom: 14 },
    head: [['No', 'Tanggal', 'Pembeli & Keterangan', 'Jumlah', 'Total Rp']],
    body: salesBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.3,
      textColor: INK_DARK,
      lineColor: BORDER_GRAY,
      lineWidth: 0.22,
      cellPadding: { top: 2.1, right: 2.4, bottom: 2.1, left: 2.4 },
    },
    headStyles: {
      fillColor: HEAD_SAGE,
      textColor: INK_DARK,
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 11 },
      1: { halign: 'left', cellWidth: 37 },
      2: { halign: 'left' },
      3: { halign: 'left', cellWidth: 26 },
      4: { halign: 'right', cellWidth: 32 },
    },
  });

  const afterSalesY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 80;

  let sectionBY = afterSalesY + 8;
  if (sectionBY > 250) {
    doc.addPage();
    sectionBY = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.text('B. RINCIAN PENGELUARAN', 12, sectionBY);

  const expenseBody: RowInput[] = model.expenseRows.map((r) => [
    String(r.no),
    r.tanggal,
    r.kategori,
    r.keterangan,
    r.jumlahRpLabel,
  ]);
  if (expenseBody.length === 0) {
    expenseBody.push([
      {
        content: 'Belum ada pengeluaran tercatat pada bulan ini.',
        colSpan: 5,
        styles: { halign: 'center', textColor: [110, 118, 113] },
      },
    ]);
  }

  autoTable(doc, {
    startY: sectionBY + 3,
    margin: { left: 12, right: 12, bottom: 14 },
    head: [['No', 'Tanggal', 'Kategori', 'Keterangan', 'Jumlah Rp']],
    body: expenseBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.3,
      textColor: INK_DARK,
      lineColor: BORDER_GRAY,
      lineWidth: 0.22,
      cellPadding: { top: 2.1, right: 2.4, bottom: 2.1, left: 2.4 },
    },
    headStyles: {
      fillColor: HEAD_SAGE,
      textColor: INK_DARK,
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 11 },
      1: { halign: 'left', cellWidth: 37 },
      2: { halign: 'left', cellWidth: 35 },
      3: { halign: 'left' },
      4: { halign: 'right', cellWidth: 32 },
    },
  });

  const afterExpenseY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? sectionBY + 22;

  let summaryY = afterExpenseY + 7;
  if (summaryY > 265) {
    doc.addPage();
    summaryY = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text('Ringkasan Pengeluaran per Kategori:', 12, summaryY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  let curY = summaryY + 5;
  if (model.categorySummary.length === 0) {
    doc.text('• Tidak ada pengeluaran tercatat pada bulan ini.', 15, curY);
  } else {
    model.categorySummary.forEach((c) => {
      if (curY > 282) {
        doc.addPage();
        curY = 18;
      }
      doc.text(`• ${c.kategori} : ${c.totalLabel} (${c.count}x)`, 15, curY);
      curY += 4.5;
    });
  }

  const fileSlug =
    params.cabang.toUpperCase() === 'SEMUA'
      ? 'Semua-Cabang'
      : sanitizeFilePart(params.cabang);
  const fileName = `Laporan-Keuangan-Bos-Opak-Dolar-${fileSlug}-${params.monthYm}.pdf`;
  doc.save(fileName);
  return fileName;
}

export function generateOpakDolarPdf(
  data: OpakDolarDashboardData,
  params: PdfReportParams
): string {
  if (params.reportType === 'penjualan') {
    return generatePenjualanPdf(data, params);
  }
  if (params.reportType === 'produksi') {
    return generateProduksiAbsensiPdf(data, params);
  }
  return generateKeuanganBosPdf(data, params);
}
