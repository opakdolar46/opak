import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  AppSection,
  OpakDolarDashboardData,
  OpakDolarKasbon,
} from '../types/dashboard';
import {
  formatDisplayDate,
  formatIDR,
  formatNumber,
  isWithinDateRange,
  toYmd,
} from '../utils/formatters';
import {
  BRANCH_COLORS,
  CategoryExpenseBars,
  SmoothSplineChart,
  SplineSeries,
} from './SmoothCharts';
import { ConfirmModal } from './ConfirmModal';

interface DashboardMainViewProps {
  data: OpakDolarDashboardData;
  startDate: string;
  endDate: string;
  onChangeDateRange: (start: string, end: string) => void;
  onNavigate: (section: AppSection) => void;
  onMutate: (payload: Record<string, unknown>, successMsg?: string) => Promise<void>;
}

function getDateArray(startYmd: string, endYmd: string): string[] {
  if (!startYmd || !endYmd || startYmd > endYmd) return [];
  const res: string[] = [];
  const [sy, sm, sd] = startYmd.split('-').map(Number);
  const [ey, em, ed] = endYmd.split('-').map(Number);
  const cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  let safety = 0;
  while (cur <= end && safety < 60) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    res.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
    safety++;
  }
  return res;
}

function shiftDaysYmd(daysAgo: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DashboardMainView: React.FC<DashboardMainViewProps> = ({
  data,
  startDate,
  endDate,
  onChangeDateRange,
  onNavigate,
  onMutate,
}) => {
  const [chartMetric, setChartMetric] = useState<'penjualan' | 'produksi'>(
    'penjualan'
  );
  const [kasbonAction, setKasbonAction] = useState<{
    item: OpakDolarKasbon;
    keputusan: 'DISETUJUI' | 'DITOLAK';
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const isFilteredByDate = Boolean(startDate || endDate);

  const filteredBatches = useMemo(
    () =>
      data.riwayat_batch.filter((b) =>
        isWithinDateRange(b.tanggal_selesai || b.tanggal_mulai, startDate, endDate)
      ),
    [data.riwayat_batch, startDate, endDate]
  );

  const filteredSales = useMemo(
    () =>
      data.penjualan_list.filter((s) =>
        isWithinDateRange(s.tanggal, startDate, endDate)
      ),
    [data.penjualan_list, startDate, endDate]
  );

  const filteredExpenses = useMemo(
    () =>
      data.pengeluaran_list.filter((e) =>
        isWithinDateRange(e.tanggal, startDate, endDate)
      ),
    [data.pengeluaran_list, startDate, endDate]
  );

  const metrics = useMemo(() => {
    if (!isFilteredByDate) {
      return {
        opakKg: data.ringkasan.total_opak_kg,
        bal: data.ringkasan.total_bal,
        sisaKg: data.ringkasan.sisa_kg,
        upahRp: data.ringkasan.total_upah_rp,
        batchProses: data.ringkasan.batch_proses,
        batchTotal: data.ringkasan.batch_proses + data.ringkasan.batch_selesai,
        penjualanRp: data.ringkasan.total_penjualan_rp,
        lunasRp: data.ringkasan.total_penjualan_lunas_rp,
        piutangRp: data.ringkasan.total_piutang_rp,
        pengeluaranRp: data.ringkasan.total_pengeluaran_rp,
        kasBersihRp: data.ringkasan.kas_bersih_rp,
      };
    }

    let opakKg = 0;
    let upahRp = 0;
    let batchProses = 0;
    filteredBatches.forEach((b) => {
      if (String(b.status).toUpperCase() === 'PROSES') {
        batchProses++;
      } else {
        opakKg += Number(b.hasil_opak_kg || 0);
        upahRp += Number(b.total_upah_batch || 0);
      }
    });

    const penjualanRp = filteredSales.reduce(
      (sum, s) => sum + Number(s.total_rp || 0),
      0
    );
    const lunasRp = filteredSales
      .filter((s) => String(s.status_bayar || 'LUNAS').toUpperCase() !== 'TEMPO')
      .reduce((sum, s) => sum + Number(s.total_rp || 0), 0);
    const piutangRp = penjualanRp - lunasRp;
    const pengeluaranRp = filteredExpenses.reduce(
      (sum, e) => sum + Number(e.jumlah_rp || 0),
      0
    );

    return {
      opakKg,
      bal: Math.floor(opakKg / 5),
      sisaKg: Math.round((opakKg % 5) * 100) / 100,
      upahRp,
      batchProses,
      batchTotal: filteredBatches.length,
      penjualanRp,
      lunasRp,
      piutangRp,
      pengeluaranRp,
      kasBersihRp: lunasRp - pengeluaranRp,
    };
  }, [
    isFilteredByDate,
    data.ringkasan,
    filteredBatches,
    filteredSales,
    filteredExpenses,
  ]);

  const chartData = useMemo<{ dates: string[]; series: SplineSeries[] }>(() => {
    const allYmds = new Set<string>();
    filteredSales.forEach((s) => {
      const ymd = toYmd(s.tanggal);
      if (ymd) allYmds.add(ymd);
    });
    filteredBatches.forEach((b) => {
      const ymd = toYmd(b.tanggal_selesai || b.tanggal_mulai);
      if (ymd) allYmds.add(ymd);
    });
    filteredExpenses.forEach((e) => {
      const ymd = toYmd(e.tanggal);
      if (ymd) allYmds.add(ymd);
    });

    const sortedYmds = Array.from(allYmds).sort();
    const rangeEnd = endDate || sortedYmds[sortedYmds.length - 1] || shiftDaysYmd(0);
    const rangeStart =
      startDate || (sortedYmds.length > 0 ? sortedYmds[0] : shiftDaysYmd(14));

    const allDates = getDateArray(rangeStart, rangeEnd);
    const dates =
      allDates.length > 35
        ? allDates.slice(allDates.length - 35)
        : allDates.length > 0
        ? allDates
        : sortedYmds.slice(-14);

    if (dates.length === 0) return { dates: [], series: [] };

    const isAllBranch = data.cabangAktif.toUpperCase() === 'SEMUA';

    if (isAllBranch) {
      const branchNames = Array.from(
        new Set(
          [
            ...data.cabang_list.map((c) => c.cabang),
            ...filteredSales.map((s) => s.cabang),
            ...filteredBatches.map((b) => b.cabang),
          ].filter(Boolean)
        )
      );

      const series: SplineSeries[] = branchNames.map((cab, idx) => {
        const color = BRANCH_COLORS[idx % BRANCH_COLORS.length];
        const values = dates.map((ymd) => {
          if (chartMetric === 'penjualan') {
            return filteredSales
              .filter(
                (s) =>
                  toYmd(s.tanggal) === ymd &&
                  s.cabang.toLowerCase() === cab.toLowerCase()
              )
              .reduce((sum, s) => sum + Number(s.total_rp || 0), 0);
          }
          return filteredBatches
            .filter(
              (b) =>
                toYmd(b.tanggal_selesai || b.tanggal_mulai) === ymd &&
                String(b.status).toUpperCase() !== 'PROSES' &&
                b.cabang.toLowerCase() === cab.toLowerCase()
            )
            .reduce((sum, b) => sum + Number(b.hasil_opak_kg || 0), 0);
        });
        return { id: cab, label: cab, color, values };
      });
      return { dates, series };
    }

    if (chartMetric === 'penjualan') {
      return {
        dates,
        series: [
          {
            id: 'omzet',
            label: `Omzet ${data.cabangAktif}`,
            color: '#10B981',
            values: dates.map((ymd) =>
              filteredSales
                .filter((s) => toYmd(s.tanggal) === ymd)
                .reduce((sum, s) => sum + Number(s.total_rp || 0), 0)
            ),
          },
          {
            id: 'biaya',
            label: 'Pengeluaran',
            color: '#F59E0B',
            values: dates.map((ymd) =>
              filteredExpenses
                .filter((e) => toYmd(e.tanggal) === ymd)
                .reduce((sum, e) => sum + Number(e.jumlah_rp || 0), 0)
            ),
          },
        ],
      };
    }

    return {
      dates,
      series: [
        {
          id: 'opak',
          label: 'Hasil Opak (kg)',
          color: '#10B981',
          values: dates.map((ymd) =>
            filteredBatches
              .filter(
                (b) =>
                  toYmd(b.tanggal_selesai || b.tanggal_mulai) === ymd &&
                  String(b.status).toUpperCase() !== 'PROSES'
              )
              .reduce((sum, b) => sum + Number(b.hasil_opak_kg || 0), 0)
          ),
        },
        {
          id: 'bahan',
          label: 'Bahan Masuk (kg)',
          color: '#0EA5E9',
          values: dates.map((ymd) =>
            filteredBatches
              .filter((b) => toYmd(b.tanggal_mulai) === ymd)
              .reduce(
                (sum, b) =>
                  sum +
                  Number(b.total_singkong_kg || 0) +
                  Number(b.total_jagung_kg || 0),
                0
              )
          ),
        },
      ],
    };
  }, [
    data.cabangAktif,
    data.cabang_list,
    filteredSales,
    filteredBatches,
    filteredExpenses,
    startDate,
    endDate,
    chartMetric,
  ]);

  const expenseBreakdown = useMemo(() => {
    const map: Record<string, { totalRp: number; count: number }> = {};
    filteredExpenses.forEach((ex) => {
      const kat = ex.kategori || 'Lain-lain';
      if (!map[kat]) map[kat] = { totalRp: 0, count: 0 };
      map[kat].totalRp += Number(ex.jumlah_rp || 0);
      map[kat].count += 1;
    });
    return Object.entries(map)
      .map(([kategori, v]) => ({ kategori, ...v }))
      .sort((a, b) => b.totalRp - a.totalRp);
  }, [filteredExpenses]);

  const pendingKasbon = useMemo(
    () =>
      data.kasbon_list.filter(
        (k) => String(k.status || '').toUpperCase() === 'MENUNGGU'
      ),
    [data.kasbon_list]
  );

  const tempoSales = useMemo(
    () =>
      data.penjualan_list.filter(
        (s) => String(s.status_bayar || '').toUpperCase() === 'TEMPO'
      ),
    [data.penjualan_list]
  );

  const handleConfirmKasbon = async () => {
    if (!kasbonAction) return;
    setIsProcessing(true);
    try {
      await onMutate(
        {
          action: 'processKasbon',
          role: 'BOS',
          id_kasbon: kasbonAction.item.id_kasbon,
          keputusan: kasbonAction.keputusan,
          diproses_oleh: 'Bos',
        },
        kasbonAction.keputusan === 'DISETUJUI'
          ? 'Kasbon disetujui & pengeluaran tercatat'
          : 'Pengajuan kasbon ditolak'
      );
      setKasbonAction(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const stokBal = Math.floor(Number(data.ringkasan.stok_tersedia_kg || 0) / 5);

  return (
    <div className="space-y-5">
      {/* Compact Period Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200/90 bg-white px-4 py-3 dark:border-[#222B26] dark:bg-[#121815] lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">
            <Calendar className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>Periode Data:</span>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => onChangeDateRange(e.target.value, endDate)}
              className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-800 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-200"
              aria-label="Tanggal Mulai"
            />
            <span className="text-xs text-stone-400">—</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onChangeDateRange(startDate, e.target.value)}
              className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-800 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-200"
              aria-label="Tanggal Akhir"
            />
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-stone-100 p-0.5 dark:bg-[#0B0F0D]">
            <button
              type="button"
              onClick={() => onChangeDateRange(shiftDaysYmd(6), shiftDaysYmd(0))}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium text-stone-600 hover:bg-white hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#121815] dark:hover:text-stone-100"
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={() => onChangeDateRange(shiftDaysYmd(29), shiftDaysYmd(0))}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium text-stone-600 hover:bg-white hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#121815] dark:hover:text-stone-100"
            >
              30 Hari
            </button>
            <button
              type="button"
              onClick={() => onChangeDateRange('', '')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                !isFilteredByDate
                  ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1A241F] dark:text-emerald-300'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              Semua
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
          <span>
            Total Batch:{' '}
            <strong className="font-mono-num text-stone-900 dark:text-stone-100">
              {metrics.batchTotal}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Sedang Proses:{' '}
            <strong className="font-mono-num text-amber-600 dark:text-amber-400">
              {metrics.batchProses}
            </strong>
          </span>
        </div>
      </div>

      {/* Unified 4-Column Executive Ledger Strip */}
      <div className="overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]">
        <div className="grid grid-cols-1 divide-y divide-stone-200/80 dark:divide-[#222B26] sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
          <div className="p-5">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Omzet Penjualan
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-stone-900 font-mono-num dark:text-stone-50">
              {formatIDR(metrics.penjualanRp)}
            </p>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              Lunas {formatIDR(metrics.lunasRp, true)} · Tempo{' '}
              <span className="font-medium text-amber-600 dark:text-amber-400">
                {formatIDR(metrics.piutangRp, true)}
              </span>
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Kas Bersih Operasional
            </p>
            <p
              className={`mt-2 text-2xl font-bold tracking-tight font-mono-num ${
                metrics.kasBersihRp >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-500'
              }`}
            >
              {formatIDR(metrics.kasBersihRp)}
            </p>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              Setelah pengeluaran {formatIDR(metrics.pengeluaranRp, true)}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Hasil Produksi Opak
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-stone-900 font-mono-num dark:text-stone-50">
              {formatNumber(metrics.opakKg)} kg
            </p>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              {formatNumber(metrics.bal)} Bal · Sisa {formatNumber(metrics.sisaKg)}{' '}
              kg · Upah {formatIDR(metrics.upahRp, true)}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Stok Opak Siap Jual
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-700 font-mono-num dark:text-emerald-400">
              {formatNumber(data.ringkasan.stok_tersedia_kg)} kg
            </p>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              Setara {formatNumber(stokBal)} Bal siap kirim
            </p>
          </div>
        </div>
      </div>

      {/* Primary Split: 8-col Performance Spline + 4-col Material & Readiness */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-stone-200/90 bg-white p-5 dark:border-[#222B26] dark:bg-[#121815] lg:col-span-8">
          <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                {chartMetric === 'penjualan'
                  ? 'Tren Penjualan Harian'
                  : 'Tren Produksi Opak Harian'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {data.cabangAktif === 'SEMUA'
                  ? 'Perbandingan pergerakan antar cabang'
                  : `Pergerakan harian cabang ${data.cabangAktif}`}
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-stone-100 p-1 dark:bg-[#0B0F0D]">
              <button
                type="button"
                onClick={() => setChartMetric('penjualan')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  chartMetric === 'penjualan'
                    ? 'bg-white text-stone-900 shadow-xs dark:bg-[#1A241F] dark:text-emerald-300'
                    : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                Omzet Penjualan
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('produksi')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  chartMetric === 'produksi'
                    ? 'bg-white text-stone-900 shadow-xs dark:bg-[#1A241F] dark:text-emerald-300'
                    : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                Produksi (kg)
              </button>
            </div>
          </div>

          <SmoothSplineChart
            dates={chartData.dates}
            series={chartData.series}
            valueFormat={chartMetric === 'penjualan' ? 'currency' : 'kg'}
          />
        </div>

        {/* Live Material Stock & Readiness Ledger */}
        <div className="flex flex-col justify-between rounded-xl border border-stone-200/90 bg-white p-5 dark:border-[#222B26] dark:bg-[#121815] lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Kesiapan Bahan Baku
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('persiapan')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-600 dark:text-emerald-400"
              >
                <span>Kelola</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              Stok gudang aktif ({data.stok_bahan.cabang || data.cabangAktif})
            </p>

            <dl className="mt-5 divide-y divide-stone-100 border-y border-stone-100 text-xs dark:divide-[#222B26] dark:border-[#222B26]">
              <div className="flex items-center justify-between py-3">
                <dt className="text-stone-600 dark:text-stone-300">
                  Singkong Kupas (Siap Rebus)
                </dt>
                <dd className="font-semibold text-stone-900 font-mono-num dark:text-stone-50">
                  {formatNumber(data.stok_bahan.singkong_kupas_kg)} kg
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-stone-600 dark:text-stone-300">
                  Singkong Rebus (Siap Cetak)
                </dt>
                <dd className="font-semibold text-emerald-700 font-mono-num dark:text-emerald-400">
                  {formatNumber(data.stok_bahan.singkong_rebus_siap_kg)} kg
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-stone-600 dark:text-stone-300">
                  Jagung Rebus (Siap Cetak)
                </dt>
                <dd className="font-semibold text-amber-600 font-mono-num dark:text-amber-400">
                  {formatNumber(data.stok_bahan.jagung_rebus_siap_kg)} kg
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-stone-600 dark:text-stone-300">
                  Total Bahan Terpakai
                </dt>
                <dd className="font-semibold text-stone-700 font-mono-num dark:text-stone-200">
                  {formatNumber(
                    data.ringkasan.total_singkong_kg +
                      data.ringkasan.total_jagung_kg
                  )}{' '}
                  kg
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex items-center justify-between pt-2">
            <div>
              <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                {tempoSales.length} Nota Tempo Aktif
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Piutang {formatIDR(data.ringkasan.total_piutang_rp)}
                {tempoSales[0]
                  ? ` · ${formatDisplayDate(tempoSales[0].tanggal)}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('penjualan')}
              className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
            >
              Lihat Nota
            </button>
          </div>
        </div>
      </div>

      {/* Secondary Split: 6-col Expense Categories + 6-col Pending Kasbon */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-stone-200/90 bg-white p-5 dark:border-[#222B26] dark:bg-[#121815] lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Distribusi Pengeluaran
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Total {formatIDR(metrics.pengeluaranRp)} pada periode terpilih
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('aruskas')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-600 dark:text-emerald-400"
            >
              <span>Arus Kas</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <CategoryExpenseBars items={expenseBreakdown} />
        </div>

        <div className="rounded-xl border border-stone-200/90 bg-white p-5 dark:border-[#222B26] dark:bg-[#121815] lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Antrean Persetujuan Kasbon
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {pendingKasbon.length} pengajuan menunggu keputusan Bos
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kasbon')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-600 dark:text-emerald-400"
            >
              <span>Semua Bon</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {pendingKasbon.length === 0 ? (
            <p className="py-8 text-center text-xs text-stone-500 dark:text-stone-400">
              Seluruh pengajuan kasbon karyawan telah selesai diproses.
            </p>
          ) : (
            <div className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-[#222B26] dark:border-[#222B26]">
              {pendingKasbon.slice(0, 4).map((k) => (
                <div
                  key={k.id_kasbon}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-stone-900 dark:text-stone-100">
                      {k.nama_lengkap || k.username}{' '}
                      <span className="font-normal text-stone-400">
                        · {k.cabang}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-stone-400">
                      <span className="font-semibold text-amber-600 font-mono-num dark:text-amber-400">
                        {formatIDR(k.jumlah_rp)}
                      </span>
                      {k.keterangan ? ` — ${k.keterangan}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setKasbonAction({ item: k, keputusan: 'DISETUJUI' })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                      title="Setujui Bon"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Setujui</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setKasbonAction({ item: k, keputusan: 'DITOLAK' })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-[11px] font-medium text-stone-600 hover:border-rose-500/40 hover:text-rose-500 dark:border-[#222B26] dark:text-stone-300"
                      title="Tolak Bon"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Tolak</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(kasbonAction)}
        title={
          kasbonAction?.keputusan === 'DISETUJUI'
            ? 'Setujui Pengajuan Kasbon?'
            : 'Tolak Pengajuan Kasbon?'
        }
        description={
          kasbonAction
            ? `${kasbonAction.item.nama_lengkap || kasbonAction.item.username} (${kasbonAction.item.cabang}) sebesar ${formatIDR(kasbonAction.item.jumlah_rp)}. ${
                kasbonAction.keputusan === 'DISETUJUI'
                  ? 'Nominal ini otomatis tercatat sebagai Pengeluaran Gaji Karyawan dan memotong saldo payroll.'
                  : 'Pengajuan akan ditandai DITOLAK.'
              }`
            : ''
        }
        confirmLabel={
          kasbonAction?.keputusan === 'DISETUJUI' ? 'Ya, Setujui' : 'Ya, Tolak'
        }
        tone={kasbonAction?.keputusan === 'DISETUJUI' ? 'emerald' : 'danger'}
        isSubmitting={isProcessing}
        onConfirm={handleConfirmKasbon}
        onCancel={() => setKasbonAction(null)}
      />
    </div>
  );
};
