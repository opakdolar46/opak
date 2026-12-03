import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  OpakDolarDashboardData,
  OpakDolarKasbon,
  OpakDolarPayrollItem,
  OpakDolarPengeluaran,
} from '../types/dashboard';
import {
  exportRowsToCsv,
  formatDisplayDate,
  formatIDR,
  isWithinDateRange,
  todayYmd,
  toYmd,
} from '../utils/formatters';
import { ConfirmModal } from './ConfirmModal';

interface KeuanganPayrollViewProps {
  data: OpakDolarDashboardData;
  section: 'payroll' | 'aruskas' | 'kasbon';
  startDate: string;
  endDate: string;
  onMutate: (payload: Record<string, unknown>, successMsg?: string) => Promise<void>;
  onOpenPdf?: (cabang: string) => void;
}

const EXPENSE_CATEGORIES = [
  'Singkong',
  'Jagung',
  'Kayu Bakar / Gas',
  'Plastik & Kemasan',
  'Gaji Karyawan',
  'Listrik & Air',
  'Transportasi',
  'Lain-lain',
];

export const KeuanganPayrollView: React.FC<KeuanganPayrollViewProps> = ({
  data,
  section,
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
  const [kasbonStatus, setKasbonStatus] = useState<
    'SEMUA' | 'MENUNGGU' | 'DISETUJUI' | 'DITOLAK'
  >('SEMUA');
  const [submitting, setSubmitting] = useState(false);

  // Pay salary modal
  const [payTarget, setPayTarget] = useState<OpakDolarPayrollItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('Pembayaran gaji Payroll');

  // Expense modal & confirm
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    cabang: defaultCabang,
    tanggal: todayYmd(),
    kategori: 'Singkong',
    jumlah_rp: '',
    keterangan: '',
  });
  const [deleteExpenseTarget, setDeleteExpenseTarget] =
    useState<OpakDolarPengeluaran | null>(null);

  useEffect(() => {
    setExpenseForm((prev) =>
      defaultCabang && !branchNames.includes(prev.cabang)
        ? { ...prev, cabang: defaultCabang }
        : prev
    );
  }, [defaultCabang, branchNames]);

  // Kasbon modals
  const [showAddKasbon, setShowAddKasbon] = useState(false);
  const [kasbonForm, setKasbonForm] = useState({
    username: '',
    jumlah_rp: '',
    keterangan: '',
  });
  const [kasbonDecision, setKasbonDecision] = useState<{
    item: OpakDolarKasbon;
    keputusan: 'DISETUJUI' | 'DITOLAK';
  } | null>(null);

  const activeWorkers = useMemo(
    () =>
      data.users_list.filter(
        (u) =>
          String(u.status).toUpperCase() === 'AKTIF' &&
          String(u.role).toUpperCase() !== 'BOS'
      ),
    [data.users_list]
  );

  const filteredPayroll = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.payroll_list.filter((p) => {
      if (
        data.cabangAktif !== 'SEMUA' &&
        p.cabang.toLowerCase() !== data.cabangAktif.toLowerCase()
      ) {
        return false;
      }
      if (q) {
        const t = `${p.nama_lengkap} ${p.username} ${p.cabang} ${p.role}`.toLowerCase();
        if (!t.includes(q)) return false;
      }
      return true;
    });
  }, [data.payroll_list, data.cabangAktif, search]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.pengeluaran_list.filter((e) => {
      if (!isWithinDateRange(e.tanggal, startDate, endDate)) return false;
      if (q) {
        const t = `${e.id_pengeluaran} ${e.kategori} ${e.cabang} ${e.keterangan}`.toLowerCase();
        if (!t.includes(q)) return false;
      }
      return true;
    });
  }, [data.pengeluaran_list, startDate, endDate, search]);

  const filteredKasbon = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.kasbon_list.filter((k) => {
      if (!isWithinDateRange(k.tanggal, startDate, endDate)) return false;
      const st = String(k.status || 'MENUNGGU').toUpperCase();
      if (kasbonStatus !== 'SEMUA' && st !== kasbonStatus) return false;
      if (q) {
        const t = `${k.id_kasbon} ${k.nama_lengkap} ${k.username} ${k.cabang} ${k.keterangan}`.toLowerCase();
        if (!t.includes(q)) return false;
      }
      return true;
    });
  }, [data.kasbon_list, startDate, endDate, kasbonStatus, search]);

  const handlePaySalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'payWorkerSalary',
          role: 'BOS',
          username: payTarget.username,
          nama_lengkap: payTarget.nama_lengkap,
          cabang: payTarget.cabang,
          jumlah_rp: Number(payAmount || 0),
          keterangan: payNote,
          diproses_oleh: 'Bos',
        },
        `Pembayaran gaji ${payTarget.nama_lengkap} berhasil dicatat`
      );
      setPayTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'createExpense',
          role: 'BOS',
          cabang: expenseForm.cabang,
          tanggal: expenseForm.tanggal,
          kategori: expenseForm.kategori,
          jumlah_rp: Number(expenseForm.jumlah_rp || 0),
          keterangan: expenseForm.keterangan,
          diinput_oleh: 'Bos',
        },
        'Pengeluaran operasional dicatat'
      );
      setShowAddExpense(false);
      setExpenseForm({
        cabang: defaultCabang,
        tanggal: todayYmd(),
        kategori: 'Singkong',
        jumlah_rp: '',
        keterangan: '',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExpense = async () => {
    if (!deleteExpenseTarget) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'deleteExpense',
          role: 'BOS',
          id_pengeluaran: deleteExpenseTarget.id_pengeluaran,
        },
        'Pengeluaran berhasil dihapus'
      );
      setDeleteExpenseTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestKasbon = async (e: React.FormEvent) => {
    e.preventDefault();
    const worker = activeWorkers.find((w) => w.username === kasbonForm.username);
    if (!worker) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'requestKasbon',
          cabang: worker.cabang || defaultCabang,
          username: worker.username,
          nama_lengkap: worker.nama_lengkap,
          jumlah_rp: Number(kasbonForm.jumlah_rp || 0),
          keterangan: kasbonForm.keterangan,
        },
        'Pengajuan kasbon baru ditambahkan'
      );
      setShowAddKasbon(false);
      setKasbonForm({ username: '', jumlah_rp: '', keterangan: '' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcessKasbon = async () => {
    if (!kasbonDecision) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'processKasbon',
          role: 'BOS',
          id_kasbon: kasbonDecision.item.id_kasbon,
          keputusan: kasbonDecision.keputusan,
          diproses_oleh: 'Bos',
        },
        kasbonDecision.keputusan === 'DISETUJUI'
          ? 'Kasbon disetujui'
          : 'Kasbon ditolak'
      );
      setKasbonDecision(null);
    } finally {
      setSubmitting(false);
    }
  };

  /* -------------------- PAYROLL -------------------- */
  if (section === 'payroll') {
    const totalSisaGaji = filteredPayroll.reduce(
      (sum, p) => sum + Math.max(0, Number(p.sisa_gaji_rp || 0)),
      0
    );
    const totalUpahAll = filteredPayroll.reduce(
      (sum, p) => sum + Number(p.total_upah_rp || 0),
      0
    );

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 divide-y divide-stone-200/80 overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:divide-[#222B26] dark:border-[#222B26] dark:bg-[#121815] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
              TOTAL AKUMULASI UPAH
            </p>
            <p className="mt-1.5 text-xl font-bold text-stone-900 font-mono-num dark:text-stone-50">
              {formatIDR(totalUpahAll)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
              SISA GAJI BELUM DIBAYAR
            </p>
            <p className="mt-1.5 text-xl font-bold text-emerald-700 font-mono-num dark:text-emerald-400">
              {formatIDR(totalSisaGaji)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
              KARYAWAN TERDATA
            </p>
            <p className="mt-1.5 text-xl font-bold text-amber-600 font-mono-num dark:text-amber-400">
              {filteredPayroll.length} Orang
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200/90 bg-white p-4 dark:border-[#222B26] dark:bg-[#121815] sm:flex-row sm:items-center">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Menghitung otomatis upah cetak, kupas singkong, rebus bahan, dikurangi kasbon/gaji yang sudah dibayar.
          </p>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama karyawan..."
              className="w-56 rounded-lg border border-stone-200 bg-stone-50 py-1.5 pr-3 pl-8 text-xs text-stone-800 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-stone-50/90 text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-400">
                <tr>
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-4 py-3">Cabang</th>
                  <th className="px-4 py-3 text-right">Cetak</th>
                  <th className="px-4 py-3 text-right">Kupas & Rebus</th>
                  <th className="px-4 py-3 text-right">Total Upah</th>
                  <th className="px-4 py-3 text-right">Sudah Dibayar/Bon</th>
                  <th className="px-4 py-3 text-right">Sisa Gaji</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-[#222B26]/80">
                {filteredPayroll.map((p) => (
                  <tr
                    key={p.username}
                    className="hover:bg-stone-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-stone-900 dark:text-stone-100">
                        {p.nama_lengkap}
                      </p>
                      <p className="text-[11px] text-stone-400">
                        @{p.username} · {p.role}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-stone-700 dark:text-stone-300">
                      {p.cabang}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-stone-700 dark:text-stone-200">
                      {formatIDR(p.upah_cetak_rp)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-stone-600 dark:text-stone-300">
                      {formatIDR(p.upah_kupas_rp + p.upah_rebus_rp)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold font-mono-num text-stone-900 dark:text-stone-100">
                      {formatIDR(p.total_upah_rp)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-amber-600 dark:text-amber-400">
                      {formatIDR(p.total_bon_dibayar_rp)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold font-mono-num ${
                        p.sisa_gaji_rp > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-stone-400'
                      }`}
                    >
                      {formatIDR(p.sisa_gaji_rp)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setPayTarget(p);
                          setPayAmount(
                            String(Math.max(0, Math.round(p.sisa_gaji_rp || 0)))
                          );
                          setPayNote('Pembayaran gaji Payroll');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                      >
                        <Banknote className="h-3 w-3" />
                        <span>Bayar Gaji</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {payTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-[#222B26] dark:bg-[#121815]">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                  Bayar Gaji · {payTarget.nama_lengkap}
                </h3>
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-white/5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handlePaySalary} className="space-y-4">
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Sisa gaji saat ini:{' '}
                  <strong className="text-emerald-600 font-mono-num dark:text-emerald-400">
                    {formatIDR(payTarget.sisa_gaji_rp)}
                  </strong>
                  . Pembayaran otomatis masuk pengeluaran & memotong saldo upah.
                </p>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Nominal Pembayaran (Rp) *
                  </span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Keterangan
                  </span>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    <span>Proses Pembayaran Gaji</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* -------------------- ARUS KAS & BIAYA -------------------- */
  if (section === 'aruskas') {
    const totalOut = filteredExpenses.reduce(
      (sum, e) => sum + Number(e.jumlah_rp || 0),
      0
    );
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 divide-y divide-stone-200/80 overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:divide-[#222B26] dark:border-[#222B26] dark:bg-[#121815] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
              PEMASUKAN PENJUALAN LUNAS
            </p>
            <p className="mt-1.5 text-xl font-bold text-emerald-700 font-mono-num dark:text-emerald-400">
              {formatIDR(data.ringkasan.total_penjualan_lunas_rp)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
              TOTAL PENGELUARAN ({filteredExpenses.length} ITEM)
            </p>
            <p className="mt-1.5 text-xl font-bold text-rose-500 font-mono-num">
              {formatIDR(totalOut)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
              SALDO KAS BERSIH
            </p>
            <p
              className={`mt-1.5 text-xl font-bold font-mono-num ${
                data.ringkasan.kas_bersih_rp >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-500'
              }`}
            >
              {formatIDR(data.ringkasan.kas_bersih_rp)}
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200/90 bg-white p-4 dark:border-[#222B26] dark:bg-[#121815] sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kategori, cabang, keterangan..."
              className="w-64 rounded-lg border border-stone-200 bg-stone-50 py-1.5 pr-3 pl-8 text-xs text-stone-800 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
              onClick={() =>
                exportRowsToCsv(
                  `pengeluaran-opak-dolar-${data.cabangAktif}.csv`,
                  ['ID', 'Tanggal', 'Cabang', 'Kategori', 'Nominal', 'Keterangan'],
                  filteredExpenses.map((e) => [
                    e.id_pengeluaran,
                    toYmd(e.tanggal) || e.tanggal,
                    e.cabang,
                    e.kategori,
                    e.jumlah_rp,
                    e.keterangan,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExpenseForm((prev) => ({
                  ...prev,
                  cabang: defaultCabang || prev.cabang,
                  tanggal: prev.tanggal || todayYmd(),
                }));
                setShowAddExpense(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Catat Pengeluaran</span>
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-stone-50/90 text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-400">
                <tr>
                  <th className="px-4 py-3">Tanggal & ID</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Cabang</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-[#222B26]/80">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-stone-500 dark:text-stone-400"
                    >
                      Belum ada catatan pengeluaran pada filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((e) => (
                    <tr
                      key={e.id_pengeluaran}
                      className="hover:bg-stone-50/80 dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-900 font-mono-num dark:text-stone-100">
                          {formatDisplayDate(e.tanggal)}
                        </p>
                        <p className="text-[11px] text-stone-400 font-mono-num">
                          {e.id_pengeluaran}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium text-stone-800 dark:text-stone-200">
                        {e.kategori}
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">
                        {e.cabang}
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">
                        {e.keterangan || '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold font-mono-num text-rose-500">
                        {formatIDR(e.jumlah_rp)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteExpenseTarget(e)}
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-500/10 hover:text-rose-500"
                          title="Hapus pengeluaran"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {showAddExpense && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-[#222B26] dark:bg-[#121815]">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                  Catat Pengeluaran Baru
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddExpense(false)}
                  className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-white/5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleCreateExpense} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                      Cabang
                    </span>
                    <select
                      value={expenseForm.cabang}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, cabang: e.target.value })
                      }
                      className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                    >
                      {branchNames.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                      Tanggal
                    </span>
                    <input
                      type="date"
                      required
                      value={expenseForm.tanggal}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, tanggal: e.target.value })
                      }
                      className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                      Kategori
                    </span>
                    <select
                      value={expenseForm.kategori}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, kategori: e.target.value })
                      }
                      className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                      Nominal (Rp) *
                    </span>
                    <input
                      type="number"
                      min="1"
                      required
                      value={expenseForm.jumlah_rp}
                      onChange={(e) =>
                        setExpenseForm({
                          ...expenseForm,
                          jumlah_rp: e.target.value,
                        })
                      }
                      placeholder="150000"
                      className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Keterangan
                  </span>
                  <input
                    type="text"
                    value={expenseForm.keterangan}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, keterangan: e.target.value })
                    }
                    placeholder="Contoh: Beli 2 truk kayu bakar"
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    <span>Simpan Pengeluaran</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmModal
          open={Boolean(deleteExpenseTarget)}
          title="Hapus Pengeluaran?"
          description={
            deleteExpenseTarget
              ? `Hapus catatan ${deleteExpenseTarget.id_pengeluaran} (${deleteExpenseTarget.kategori} · ${formatIDR(deleteExpenseTarget.jumlah_rp)})?`
              : ''
          }
          confirmLabel="Ya, Hapus"
          tone="danger"
          isSubmitting={submitting}
          onConfirm={handleDeleteExpense}
          onCancel={() => setDeleteExpenseTarget(null)}
        />
      </div>
    );
  }

  /* -------------------- PERSETUJUAN KASBON -------------------- */
  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200/90 bg-white p-4 dark:border-[#222B26] dark:bg-[#121815] lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {(['SEMUA', 'MENUNGGU', 'DISETUJUI', 'DITOLAK'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setKasbonStatus(st)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                kasbonStatus === st
                  ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400'
                  : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-400'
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
              placeholder="Cari karyawan atau keterangan..."
              className="w-56 rounded-lg border border-stone-200 bg-stone-50 py-1.5 pr-3 pl-8 text-xs text-stone-800 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAddKasbon(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Kasbon</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-stone-50/90 text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-400">
              <tr>
                <th className="px-4 py-3">Tanggal & ID</th>
                <th className="px-4 py-3">Karyawan</th>
                <th className="px-4 py-3">Cabang</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-[#222B26]/80">
              {filteredKasbon.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-stone-500 dark:text-stone-400"
                  >
                    Tidak ada riwayat kasbon pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredKasbon.map((k) => {
                  const st = String(k.status || 'MENUNGGU').toUpperCase();
                  return (
                    <tr
                      key={k.id_kasbon}
                      className="hover:bg-stone-50/80 dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-900 font-mono-num dark:text-stone-100">
                          {formatDisplayDate(k.tanggal)}
                        </p>
                        <p className="text-[11px] text-stone-400 font-mono-num">
                          {k.id_kasbon}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-800 dark:text-stone-100">
                          {k.nama_lengkap || k.username}
                        </p>
                        <p className="text-[11px] text-stone-400">@{k.username}</p>
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">
                        {k.cabang}
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">
                        {k.keterangan || '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold font-mono-num text-amber-600 dark:text-amber-400">
                        {formatIDR(k.jumlah_rp)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            st === 'DISETUJUI'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : st === 'DITOLAK'
                              ? 'text-rose-500'
                              : 'text-amber-500'
                          }`}
                        >
                          {st}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {st === 'MENUNGGU' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setKasbonDecision({ item: k, keputusan: 'DISETUJUI' })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Setujui</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setKasbonDecision({ item: k, keputusan: 'DITOLAK' })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600/15 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-600/25"
                            >
                              <XCircle className="h-3 w-3" />
                              <span>Tolak</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-stone-400">
                            {k.diproses_oleh || '-'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAddKasbon && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-[#222B26] dark:bg-[#121815]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                Catat Pengajuan Kasbon Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowAddKasbon(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRequestKasbon} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  Pilih Karyawan *
                </span>
                <select
                  required
                  value={kasbonForm.username}
                  onChange={(e) =>
                    setKasbonForm({ ...kasbonForm, username: e.target.value })
                  }
                  className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                >
                  <option value="">-- Pilih Karyawan --</option>
                  {activeWorkers.map((w) => (
                    <option key={w.username} value={w.username}>
                      {w.nama_lengkap} ({w.cabang})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  Nominal Kasbon (Rp) *
                </span>
                <input
                  type="number"
                  min="1"
                  required
                  value={kasbonForm.jumlah_rp}
                  onChange={(e) =>
                    setKasbonForm({ ...kasbonForm, jumlah_rp: e.target.value })
                  }
                  placeholder="100000"
                  className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  Keterangan
                </span>
                <input
                  type="text"
                  value={kasbonForm.keterangan}
                  onChange={(e) =>
                    setKasbonForm({ ...kasbonForm, keterangan: e.target.value })
                  }
                  className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                />
              </label>
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>Kirim Pengajuan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(kasbonDecision)}
        title={
          kasbonDecision?.keputusan === 'DISETUJUI'
            ? 'Setujui Pengajuan Kasbon?'
            : 'Tolak Pengajuan Kasbon?'
        }
        description={
          kasbonDecision
            ? `${kasbonDecision.item.nama_lengkap || kasbonDecision.item.username} sebesar ${formatIDR(kasbonDecision.item.jumlah_rp)}. ${
                kasbonDecision.keputusan === 'DISETUJUI'
                  ? 'Nominal otomatis dicatat sebagai Pengeluaran Gaji dan memotong saldo payroll.'
                  : 'Pengajuan ditandai DITOLAK.'
              }`
            : ''
        }
        confirmLabel={
          kasbonDecision?.keputusan === 'DISETUJUI' ? 'Ya, Setujui' : 'Ya, Tolak'
        }
        tone={kasbonDecision?.keputusan === 'DISETUJUI' ? 'emerald' : 'danger'}
        isSubmitting={submitting}
        onConfirm={handleProcessKasbon}
        onCancel={() => setKasbonDecision(null)}
      />
    </div>
  );
};
