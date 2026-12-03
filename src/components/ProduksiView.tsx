import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Flame,
  Loader2,
  PackagePlus,
  Play,
  Plus,
  Printer,
  Scale,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  OpakDolarBatch,
  OpakDolarDashboardData,
  OpakDolarPersiapan,
} from '../types/dashboard';
import {
  formatDisplayDate,
  formatIDR,
  formatNumber,
  isWithinDateRange,
} from '../utils/formatters';
import { ConfirmModal } from './ConfirmModal';

interface ProduksiViewProps {
  data: OpakDolarDashboardData;
  mode: 'produksi' | 'persiapan';
  startDate: string;
  endDate: string;
  onChangeMode: (mode: 'produksi' | 'persiapan') => void;
  onMutate: (payload: Record<string, unknown>, successMsg?: string) => Promise<void>;
  onOpenPdf?: (cabang: string) => void;
}

export const ProduksiView: React.FC<ProduksiViewProps> = ({
  data,
  mode,
  startDate,
  endDate,
  onChangeMode,
  onMutate,
  onOpenPdf,
}) => {
  const defaultCabang =
    data.cabangAktif !== 'SEMUA'
      ? data.cabangAktif
      : data.cabang_list[0]?.cabang || '';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('SEMUA');
  const [submitting, setSubmitting] = useState(false);

  // Batch modals
  const [showCreateBatch, setShowCreateBatch] = useState(false);
  const [batchForm, setBatchForm] = useState({
    cabang: defaultCabang,
    singkong_kg: '',
    jagung_kg: '',
    sumber_bahan: defaultCabang ? `Gudang ${defaultCabang}` : '',
    keterangan: '',
  });

  const [addMaterialTarget, setAddMaterialTarget] = useState<OpakDolarBatch | null>(
    null
  );
  const [materialForm, setMaterialForm] = useState({
    singkong_kg: '',
    jagung_kg: '',
    sumber_bahan: '',
    jenis_pengambilan: 'Tambahan Adonan Encer',
    keterangan: '',
  });

  const [completeTarget, setCompleteTarget] = useState<OpakDolarBatch | null>(null);
  const [completeForm, setCompleteForm] = useState<{
    hasil_opak_kg: string;
    singkong_rusak_kg: string;
    catatan: string;
    pekerja: Record<string, { selected: boolean; nama_lengkap: string; hari: number }>;
  }>({
    hasil_opak_kg: '',
    singkong_rusak_kg: '0',
    catatan: '',
    pekerja: {},
  });

  // Persiapan modals
  const [showKupasModal, setShowKupasModal] = useState(false);
  const [kupasForm, setKupasForm] = useState({
    cabang: defaultCabang,
    berat_sebelum_kupas_kg: '',
    berat_setelah_kupas_kg: '',
    pekerja_username: '',
    is_tanpa_upah: false,
    penyetor_sumber: '',
    keterangan: '',
  });

  const [showRebusModal, setShowRebusModal] = useState(false);
  const [rebusForm, setRebusForm] = useState({
    cabang: defaultCabang,
    jenis_bahan: 'SINGKONG' as 'SINGKONG' | 'JAGUNG',
    berat_awal_kg: '',
    berat_setelah_rebus_kg: '',
    timbang_saat_diambil: false,
    ambil_dari_stok_kupas: true,
    pekerja_username: '',
    is_tanpa_upah: false,
    keterangan: '',
  });

  const [finalizeTarget, setFinalizeTarget] = useState<OpakDolarPersiapan | null>(
    null
  );
  const [finalizeForm, setFinalizeForm] = useState({
    berat_setelah_rebus_kg: '',
    keterangan: '',
  });

  const [showSetoranModal, setShowSetoranModal] = useState(false);
  const [setoranForm, setSetoranForm] = useState({
    cabang: defaultCabang,
    jenis_bahan: 'SINGKONG' as 'SINGKONG' | 'JAGUNG',
    penyetor_sumber: '',
    berat_setelah_rebus_kg: '',
    beli_rp: '',
    keterangan: '',
  });

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferForm, setTransferForm] = useState({
    cabang_asal: defaultCabang,
    cabang_tujuan:
      data.cabang_list.find((c) => c.cabang !== defaultCabang)?.cabang || '',
    jenis_bahan: 'SINGKONG' as 'SINGKONG' | 'JAGUNG',
    berat_kg: '',
    keterangan: '',
  });

  const [deletePersiapanTarget, setDeletePersiapanTarget] =
    useState<OpakDolarPersiapan | null>(null);

  const branchNames = useMemo(
    () =>
      data.cabang_list.length > 0
        ? data.cabang_list.map((c) => c.cabang)
        : defaultCabang
        ? [defaultCabang]
        : [],
    [data.cabang_list, defaultCabang]
  );

  useEffect(() => {
    if (!defaultCabang) return;
    setBatchForm((prev) =>
      !branchNames.includes(prev.cabang)
        ? {
            ...prev,
            cabang: defaultCabang,
            sumber_bahan: `Gudang ${defaultCabang}`,
          }
        : prev
    );
    setKupasForm((prev) =>
      !branchNames.includes(prev.cabang) ? { ...prev, cabang: defaultCabang } : prev
    );
    setRebusForm((prev) =>
      !branchNames.includes(prev.cabang) ? { ...prev, cabang: defaultCabang } : prev
    );
    setSetoranForm((prev) =>
      !branchNames.includes(prev.cabang) ? { ...prev, cabang: defaultCabang } : prev
    );
    setTransferForm((prev) => {
      const asal = branchNames.includes(prev.cabang_asal)
        ? prev.cabang_asal
        : defaultCabang;
      const validTujuan =
        branchNames.includes(prev.cabang_tujuan) && prev.cabang_tujuan !== asal
          ? prev.cabang_tujuan
          : branchNames.find((b) => b !== asal) || '';
      return { ...prev, cabang_asal: asal, cabang_tujuan: validTujuan };
    });
  }, [defaultCabang, branchNames]);

  const activeWorkers = useMemo(
    () =>
      data.users_list.filter(
        (u) =>
          String(u.status).toUpperCase() === 'AKTIF' &&
          String(u.role).toUpperCase() !== 'BOS'
      ),
    [data.users_list]
  );

  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.riwayat_batch
      .slice()
      .reverse()
      .filter((b) => {
        if (!isWithinDateRange(b.tanggal_selesai || b.tanggal_mulai, startDate, endDate))
          return false;
        if (
          statusFilter !== 'SEMUA' &&
          String(b.status).toUpperCase() !== statusFilter
        )
          return false;
        if (q) {
          const text = `${b.batch_id} ${b.cabang} ${b.keterangan} ${b.diselesaikan_oleh}`.toLowerCase();
          if (!text.includes(q)) return false;
        }
        return true;
      });
  }, [data.riwayat_batch, startDate, endDate, statusFilter, search]);

  const filteredPersiapan = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.persiapan_list.filter((p) => {
      if (!isWithinDateRange(p.tanggal, startDate, endDate)) return false;
      if (
        statusFilter !== 'SEMUA' &&
        String(p.tipe_aktivitas).toUpperCase() !== statusFilter &&
        String(p.status).toUpperCase() !== statusFilter
      )
        return false;
      if (q) {
        const text = `${p.id_persiapan} ${p.cabang} ${p.pekerja_nama} ${p.penyetor_sumber} ${p.keterangan}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [data.persiapan_list, startDate, endDate, statusFilter, search]);

  const openCompleteModal = (b: OpakDolarBatch) => {
    const pekerjaState: Record<
      string,
      { selected: boolean; nama_lengkap: string; hari: number }
    > = {};
    activeWorkers.forEach((w) => {
      const sameBranch = w.cabang.toLowerCase() === b.cabang.toLowerCase();
      pekerjaState[w.username] = {
        selected: sameBranch && String(w.role).toUpperCase() === 'KARYAWAN',
        nama_lengkap: w.nama_lengkap || w.username,
        hari: 1,
      };
    });
    setCompleteForm({
      hasil_opak_kg: '',
      singkong_rusak_kg: '0',
      catatan: b.keterangan || '',
      pekerja: pekerjaState,
    });
    setCompleteTarget(b);
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'createBatch',
          cabang: batchForm.cabang,
          singkong_kg: Number(batchForm.singkong_kg || 0),
          jagung_kg: Number(batchForm.jagung_kg || 0),
          sumber_bahan: batchForm.sumber_bahan || `Gudang ${batchForm.cabang}`,
          keterangan: batchForm.keterangan,
          diinput_oleh: 'Bos',
        },
        'Batch produksi baru dimulai'
      );
      setShowCreateBatch(false);
      setBatchForm({
        cabang: defaultCabang,
        singkong_kg: '',
        jagung_kg: '',
        sumber_bahan: `Gudang ${defaultCabang}`,
        keterangan: '',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addMaterialTarget) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'addMaterial',
          batch_id: addMaterialTarget.batch_id,
          singkong_kg: Number(materialForm.singkong_kg || 0),
          jagung_kg: Number(materialForm.jagung_kg || 0),
          sumber_bahan:
            materialForm.sumber_bahan || `Gudang ${addMaterialTarget.cabang}`,
          jenis_pengambilan: materialForm.jenis_pengambilan,
          keterangan: materialForm.keterangan,
          diinput_oleh: 'Bos',
        },
        'Bahan susulan ditambahkan ke batch'
      );
      setAddMaterialTarget(null);
      setMaterialForm({
        singkong_kg: '',
        jagung_kg: '',
        sumber_bahan: '',
        jenis_pengambilan: 'Tambahan Adonan Encer',
        keterangan: '',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget) return;
    const selectedWorkers = Object.entries(completeForm.pekerja)
      .filter(([, v]) => v.selected && v.hari > 0)
      .map(([username, v]) => ({
        username,
        nama_lengkap: v.nama_lengkap,
        jumlah_hari_kerja: v.hari,
      }));
    if (selectedWorkers.length === 0) return;

    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'completeBatch',
          batch_id: completeTarget.batch_id,
          hasil_opak_kg: Number(completeForm.hasil_opak_kg || 0),
          singkong_rusak_kg: Number(completeForm.singkong_rusak_kg || 0),
          pekerja: selectedWorkers,
          catatan: completeForm.catatan,
          diselesaikan_oleh: 'Bos',
        },
        'Batch produksi diselesaikan & upah karyawan tercatat'
      );
      setCompleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordKupas = async (e: React.FormEvent) => {
    e.preventDefault();
    const worker = activeWorkers.find(
      (u) => u.username === kupasForm.pekerja_username
    );
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'recordKupas',
          cabang: kupasForm.cabang,
          berat_sebelum_kupas_kg: Number(kupasForm.berat_sebelum_kupas_kg || 0),
          berat_setelah_kupas_kg: Number(kupasForm.berat_setelah_kupas_kg || 0),
          pekerja_username: kupasForm.pekerja_username,
          pekerja_nama: worker?.nama_lengkap || 'Admin/Bos',
          is_tanpa_upah: kupasForm.is_tanpa_upah,
          penyetor_sumber: kupasForm.penyetor_sumber,
          keterangan: kupasForm.keterangan,
          diinput_oleh: 'Bos',
        },
        'Catatan kupas singkong disimpan'
      );
      setShowKupasModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordRebus = async (e: React.FormEvent) => {
    e.preventDefault();
    const worker = activeWorkers.find(
      (u) => u.username === rebusForm.pekerja_username
    );
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'recordRebus',
          cabang: rebusForm.cabang,
          jenis_bahan: rebusForm.jenis_bahan,
          berat_awal_kg: Number(rebusForm.berat_awal_kg || 0),
          berat_setelah_rebus_kg: Number(rebusForm.berat_setelah_rebus_kg || 0),
          timbang_saat_diambil: rebusForm.timbang_saat_diambil,
          ambil_dari_stok_kupas: rebusForm.ambil_dari_stok_kupas,
          pekerja_username: rebusForm.pekerja_username,
          pekerja_nama: worker?.nama_lengkap || 'Admin/Bos',
          is_tanpa_upah: rebusForm.is_tanpa_upah,
          keterangan: rebusForm.keterangan,
          diinput_oleh: 'Bos',
        },
        'Catatan rebusan disimpan'
      );
      setShowRebusModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalizeRebus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!finalizeTarget) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'finalizeRebus',
          id_persiapan: finalizeTarget.id_persiapan,
          berat_setelah_rebus_kg: Number(finalizeForm.berat_setelah_rebus_kg || 0),
          keterangan: finalizeForm.keterangan,
        },
        'Timbangan rebusan difinalisasi & stok diperbarui'
      );
      setFinalizeTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordSetoran = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'recordSetoranMatang',
          role: 'BOS',
          cabang: setoranForm.cabang,
          jenis_bahan: setoranForm.jenis_bahan,
          penyetor_sumber: setoranForm.penyetor_sumber || 'Penyetor Luar',
          berat_setelah_rebus_kg: Number(setoranForm.berat_setelah_rebus_kg || 0),
          beli_rp: Number(setoranForm.beli_rp || 0),
          keterangan: setoranForm.keterangan,
          diinput_oleh: 'Bos',
        },
        'Setoran bahan matang ditambahkan'
      );
      setShowSetoranModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferStok = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'transferStokBahan',
          role: 'BOS',
          cabang_asal: transferForm.cabang_asal,
          cabang_tujuan: transferForm.cabang_tujuan,
          jenis_bahan: transferForm.jenis_bahan,
          berat_kg: Number(transferForm.berat_kg || 0),
          keterangan: transferForm.keterangan,
          diinput_oleh: 'Bos',
        },
        'Stok bahan berhasil ditransfer antar cabang'
      );
      setShowTransferModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePersiapan = async () => {
    if (!deletePersiapanTarget) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'deletePersiapan',
          role: 'BOS',
          id_persiapan: deletePersiapanTarget.id_persiapan,
        },
        'Catatan persiapan dihapus'
      );
      setDeletePersiapanTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-view Switch & Search Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200/90 bg-white p-4 dark:border-[#222B26] dark:bg-[#121815] lg:flex-row lg:items-center">
        <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-1 dark:border-[#222B26] dark:bg-[#0B0F0D]">
          <button
            type="button"
            onClick={() => {
              setStatusFilter('SEMUA');
              onChangeMode('produksi');
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              mode === 'produksi'
                ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1A241F] dark:text-emerald-300'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            Batch Produksi Cetak
          </button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('SEMUA');
              onChangeMode('persiapan');
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              mode === 'persiapan'
                ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1A241F] dark:text-emerald-300'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            Stok & Persiapan Bahan
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID, cabang, atau catatan..."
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

          {mode === 'produksi' ? (
            <button
              type="button"
              onClick={() => setShowCreateBatch(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Mulai Batch Baru</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKupasModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-200 dark:hover:bg-white/5"
              >
                <Plus className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Kupas</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRebusModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>Rebus</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSetoranModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                <span>Setoran Matang</span>
              </button>
              <button
                type="button"
                onClick={() => setShowTransferModal(true)}
                disabled={branchNames.length < 2}
                title={
                  branchNames.length < 2
                    ? 'Butuh minimal 2 cabang untuk transfer stok antar cabang'
                    : 'Transfer stok antar cabang'
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-200 dark:hover:bg-white/5"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Transfer Stok</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mode 1: Batch Produksi */}
      {mode === 'produksi' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {['SEMUA', 'PROSES', 'SELESAI'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  statusFilter === st
                    ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 dark:border-[#222B26] dark:bg-[#121815] dark:text-stone-400'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50/90 text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-400">
                  <tr>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Cabang</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Singkong</th>
                    <th className="px-4 py-3 text-right">Jagung</th>
                    <th className="px-4 py-3 text-right">Hasil Opak</th>
                    <th className="px-4 py-3 text-right">Total Upah</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-[#222B26]/80">
                  {filteredBatches.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-stone-500 dark:text-stone-400"
                      >
                        Belum ada data batch produksi yang cocok.
                      </td>
                    </tr>
                  ) : (
                    filteredBatches.map((b) => {
                      const isProses =
                        String(b.status || '').toUpperCase() === 'PROSES';
                      return (
                        <tr
                          key={b.batch_id}
                          className="hover:bg-stone-50/80 dark:hover:bg-white/[0.02]"
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-stone-900 font-mono-num dark:text-stone-100">
                              {b.batch_id}
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400">
                              Mulai {formatDisplayDate(b.tanggal_mulai)}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-medium text-stone-700 dark:text-stone-200">
                            {b.cabang}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-xs font-semibold ${
                                isProses
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {isProses ? 'PROSES' : 'SELESAI'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-stone-700 dark:text-stone-200">
                            {formatNumber(b.total_singkong_kg)} kg
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-stone-700 dark:text-stone-200">
                            {formatNumber(b.total_jagung_kg)} kg
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num">
                            {isProses ? (
                              <span className="text-stone-400">-</span>
                            ) : (
                              <div>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  {formatNumber(b.hasil_opak_kg)} kg
                                </span>
                                <p className="text-[11px] text-stone-400">
                                  {formatNumber(b.hasil_bal)} Bal · Sisa{' '}
                                  {formatNumber(b.sisa_kg)} kg
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-stone-700 dark:text-stone-200">
                            {isProses ? '-' : formatIDR(b.total_upah_batch)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isProses ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setAddMaterialTarget(b)}
                                  className="rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
                                >
                                  + Bahan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openCompleteModal(b)}
                                  className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600"
                                >
                                  Selesaikan
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-stone-400">
                                {b.diselesaikan_oleh || 'Selesai'}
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
        </div>
      ) : (
        /* Mode 2: Stok Bahan & Log Persiapan */
        <div className="space-y-5">
          <div className="grid grid-cols-1 divide-y divide-stone-200/80 overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:divide-[#222B26] dark:border-[#222B26] dark:bg-[#121815] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
                SINGKONG KUPAS (SIAP REBUS)
              </p>
              <p className="mt-2 text-2xl font-bold text-stone-900 font-mono-num dark:text-stone-50">
                {formatNumber(data.stok_bahan.singkong_kupas_kg)} kg
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Cabang: {data.stok_bahan.cabang || data.cabangAktif}
              </p>
            </div>
            <div className="p-5">
              <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
                SINGKONG REBUS (SIAP CETAK)
              </p>
              <p className="mt-2 text-2xl font-bold text-emerald-700 font-mono-num dark:text-emerald-400">
                {formatNumber(data.stok_bahan.singkong_rebus_siap_kg)} kg
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Tersedia untuk batch produksi cetak
              </p>
            </div>
            <div className="p-5">
              <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
                JAGUNG REBUS (SIAP CETAK)
              </p>
              <p className="mt-2 text-2xl font-bold text-amber-600 font-mono-num dark:text-amber-400">
                {formatNumber(data.stok_bahan.jagung_rebus_siap_kg)} kg
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Siap dicampur ke adonan produksi
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {['SEMUA', 'MENUNGGU_TIMBANGAN', 'KUPAS', 'REBUS_SELESAI', 'SETOR_REBUS', 'TRANSFER'].map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    statusFilter === f
                      ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 dark:border-[#222B26] dark:bg-[#121815] dark:text-stone-400'
                  }`}
                >
                  {f.replace('_', ' ')}
                </button>
              )
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-[#222B26] dark:bg-[#121815]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50/90 text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-400">
                  <tr>
                    <th className="px-4 py-3">Tanggal & ID</th>
                    <th className="px-4 py-3">Aktivitas</th>
                    <th className="px-4 py-3">Cabang</th>
                    <th className="px-4 py-3">Pekerja / Sumber</th>
                    <th className="px-4 py-3 text-right">Bobot Hasil</th>
                    <th className="px-4 py-3 text-right">Upah</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-[#222B26]/80">
                  {filteredPersiapan.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-stone-500 dark:text-stone-400"
                      >
                        Belum ada log persiapan bahan pada filter ini.
                      </td>
                    </tr>
                  ) : (
                    filteredPersiapan.map((p) => {
                      const isWaiting =
                        String(p.status).toUpperCase() === 'MENUNGGU_TIMBANGAN';
                      const bobot =
                        String(p.tipe_aktivitas).toUpperCase() === 'KUPAS'
                          ? p.berat_setelah_kupas_kg
                          : p.berat_setelah_rebus_kg;
                      return (
                        <tr
                          key={p.id_persiapan}
                          className="hover:bg-stone-50/80 dark:hover:bg-white/[0.02]"
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-stone-900 font-mono-num dark:text-stone-100">
                              {formatDisplayDate(p.tanggal)}
                            </p>
                            <p className="text-[11px] text-stone-400 font-mono-num">
                              {p.id_persiapan}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-stone-800 dark:text-stone-200">
                              {p.tipe_aktivitas} · {p.jenis_bahan}
                            </span>
                            {isWaiting && (
                              <p className="text-[11px] font-medium text-amber-500">
                                Terambil cetak: {formatNumber(p.terambil_cetak_kg || 0)} kg (
                                {p.jumlah_ambil_cetak || 0}x)
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-stone-700 dark:text-stone-300">
                            {p.cabang}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-stone-800 dark:text-stone-200">
                              {p.pekerja_nama || '-'}
                            </p>
                            <p className="text-[11px] text-stone-400">
                              {p.penyetor_sumber}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num">
                            {isWaiting ? (
                              <span className="text-amber-500">Menunggu Timbangan</span>
                            ) : (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                {formatNumber(bobot)} kg
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-stone-700 dark:text-stone-200">
                            {formatIDR(p.total_upah_rp)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {isWaiting && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFinalizeTarget(p);
                                    setFinalizeForm({
                                      berat_setelah_rebus_kg: String(
                                        p.terambil_cetak_kg || ''
                                      ),
                                      keterangan: '',
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500"
                                >
                                  <Scale className="h-3 w-3" />
                                  <span>Finalisasi</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setDeletePersiapanTarget(p)}
                                className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-500/10 hover:text-rose-500"
                                title="Hapus catatan persiapan"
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
        </div>
      )}

      {/* Modal: Mulai Batch Baru */}
      {showCreateBatch && (
        <ModalShell
          title="Mulai Batch Produksi Baru"
          onClose={() => setShowCreateBatch(false)}
        >
          <form onSubmit={handleCreateBatch} className="space-y-4">
            <FormField label="Cabang Produksi">
              <select
                value={batchForm.cabang}
                onChange={(e) =>
                  setBatchForm({
                    ...batchForm,
                    cabang: e.target.value,
                    sumber_bahan: `Gudang ${e.target.value}`,
                  })
                }
                className={inputCls}
              >
                {branchNames.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Singkong Rebus (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={batchForm.singkong_kg}
                  onChange={(e) =>
                    setBatchForm({ ...batchForm, singkong_kg: e.target.value })
                  }
                  placeholder="0"
                  className={inputCls}
                />
              </FormField>
              <FormField label="Jagung Rebus (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={batchForm.jagung_kg}
                  onChange={(e) =>
                    setBatchForm({ ...batchForm, jagung_kg: e.target.value })
                  }
                  placeholder="0"
                  className={inputCls}
                />
              </FormField>
            </div>
            <FormField label="Sumber Bahan">
              <input
                type="text"
                value={batchForm.sumber_bahan}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, sumber_bahan: e.target.value })
                }
                placeholder="Gudang Cabang / Beli Supplier"
                className={inputCls}
              />
            </FormField>
            <FormField label="Keterangan (Opsional)">
              <input
                type="text"
                value={batchForm.keterangan}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, keterangan: e.target.value })
                }
                placeholder="Catatan produksi"
                className={inputCls}
              />
            </FormField>
            <ModalFooter submitting={submitting} submitLabel="Mulai Batch" />
          </form>
        </ModalShell>
      )}

      {/* Modal: Tambah Bahan Susulan */}
      {addMaterialTarget && (
        <ModalShell
          title={`Tambah Bahan · ${addMaterialTarget.batch_id}`}
          onClose={() => setAddMaterialTarget(null)}
        >
          <form onSubmit={handleAddMaterial} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Tambahan Singkong (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={materialForm.singkong_kg}
                  onChange={(e) =>
                    setMaterialForm({ ...materialForm, singkong_kg: e.target.value })
                  }
                  placeholder="0"
                  className={inputCls}
                />
              </FormField>
              <FormField label="Tambahan Jagung (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={materialForm.jagung_kg}
                  onChange={(e) =>
                    setMaterialForm({ ...materialForm, jagung_kg: e.target.value })
                  }
                  placeholder="0"
                  className={inputCls}
                />
              </FormField>
            </div>
            <FormField label="Jenis Pengambilan">
              <input
                type="text"
                value={materialForm.jenis_pengambilan}
                onChange={(e) =>
                  setMaterialForm({
                    ...materialForm,
                    jenis_pengambilan: e.target.value,
                  })
                }
                className={inputCls}
              />
            </FormField>
            <FormField label="Keterangan">
              <input
                type="text"
                value={materialForm.keterangan}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, keterangan: e.target.value })
                }
                className={inputCls}
              />
            </FormField>
            <ModalFooter submitting={submitting} submitLabel="Simpan Tambahan" />
          </form>
        </ModalShell>
      )}

      {/* Modal: Selesaikan Batch & Absensi */}
      {completeTarget && (
        <ModalShell
          title={`Selesaikan Batch · ${completeTarget.batch_id}`}
          onClose={() => setCompleteTarget(null)}
        >
          <form onSubmit={handleCompleteBatch} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Hasil Opak Kering (kg) *">
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={completeForm.hasil_opak_kg}
                  onChange={(e) =>
                    setCompleteForm({
                      ...completeForm,
                      hasil_opak_kg: e.target.value,
                    })
                  }
                  placeholder="Contoh: 85"
                  className={inputCls}
                />
              </FormField>
              <FormField label="Singkong Rusak (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={completeForm.singkong_rusak_kg}
                  onChange={(e) =>
                    setCompleteForm({
                      ...completeForm,
                      singkong_rusak_kg: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </FormField>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
                Absensi Karyawan Hadir (Hitung Upah Cetak Otomatis)
              </p>
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg border border-stone-200 p-2.5 dark:border-[#222B26]">
                {activeWorkers.map((w) => {
                  const st = completeForm.pekerja[w.username] || {
                    selected: false,
                    nama_lengkap: w.nama_lengkap,
                    hari: 1,
                  };
                  return (
                    <div
                      key={w.username}
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-stone-50 dark:hover:bg-white/[0.03]"
                    >
                      <label className="flex items-center gap-2 text-xs text-stone-700 dark:text-stone-200">
                        <input
                          type="checkbox"
                          checked={st.selected}
                          onChange={(e) =>
                            setCompleteForm({
                              ...completeForm,
                              pekerja: {
                                ...completeForm.pekerja,
                                [w.username]: {
                                  ...st,
                                  selected: e.target.checked,
                                },
                              },
                            })
                          }
                        />
                        <span>
                          {w.nama_lengkap}{' '}
                          <span className="text-[11px] text-stone-400">
                            ({w.cabang})
                          </span>
                        </span>
                      </label>
                      {st.selected && (
                        <input
                          type="number"
                          min="0.5"
                          step="0.5"
                          value={st.hari}
                          onChange={(e) =>
                            setCompleteForm({
                              ...completeForm,
                              pekerja: {
                                ...completeForm.pekerja,
                                [w.username]: {
                                  ...st,
                                  hari: Number(e.target.value || 1),
                                },
                              },
                            })
                          }
                          className="w-16 rounded-lg border border-stone-200 bg-white px-2 py-1 text-right text-xs dark:border-[#222B26] dark:bg-[#0B0F0D]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <FormField label="Catatan Penyelesaian">
              <input
                type="text"
                value={completeForm.catatan}
                onChange={(e) =>
                  setCompleteForm({ ...completeForm, catatan: e.target.value })
                }
                className={inputCls}
              />
            </FormField>
            <ModalFooter submitting={submitting} submitLabel="Selesaikan & Hitung Upah" />
          </form>
        </ModalShell>
      )}

      {/* Modal: Catat Kupas */}
      {showKupasModal && (
        <ModalShell
          title="Catat Kupas Singkong"
          onClose={() => setShowKupasModal(false)}
        >
          <form onSubmit={handleRecordKupas} className="space-y-4">
            <FormField label="Cabang">
              <select
                value={kupasForm.cabang}
                onChange={(e) => setKupasForm({ ...kupasForm, cabang: e.target.value })}
                className={inputCls}
              >
                {branchNames.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Berat Kotor Awal (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={kupasForm.berat_sebelum_kupas_kg}
                  onChange={(e) =>
                    setKupasForm({
                      ...kupasForm,
                      berat_sebelum_kupas_kg: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </FormField>
              <FormField label="Berat Setelah Kupas (kg) *">
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={kupasForm.berat_setelah_kupas_kg}
                  onChange={(e) =>
                    setKupasForm({
                      ...kupasForm,
                      berat_setelah_kupas_kg: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </FormField>
            </div>
            <FormField label="Pekerja Kupas">
              <select
                value={kupasForm.pekerja_username}
                onChange={(e) =>
                  setKupasForm({ ...kupasForm, pekerja_username: e.target.value })
                }
                className={inputCls}
              >
                <option value="">-- Admin / Tanpa Akun --</option>
                {activeWorkers.map((w) => (
                  <option key={w.username} value={w.username}>
                    {w.nama_lengkap} ({w.cabang})
                  </option>
                ))}
              </select>
            </FormField>
            <label className="flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300">
              <input
                type="checkbox"
                checked={kupasForm.is_tanpa_upah}
                onChange={(e) =>
                  setKupasForm({ ...kupasForm, is_tanpa_upah: e.target.checked })
                }
              />
              <span>Tanpa Upah (dikerjakan sendiri / borongan)</span>
            </label>
            <FormField label="Keterangan">
              <input
                type="text"
                value={kupasForm.keterangan}
                onChange={(e) =>
                  setKupasForm({ ...kupasForm, keterangan: e.target.value })
                }
                className={inputCls}
              />
            </FormField>
            <ModalFooter submitting={submitting} submitLabel="Simpan Catatan Kupas" />
          </form>
        </ModalShell>
      )}

      {/* Modal: Catat Rebus */}
      {showRebusModal && (
        <ModalShell
          title="Catat Perebusan Bahan"
          onClose={() => setShowRebusModal(false)}
        >
          <form onSubmit={handleRecordRebus} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Cabang">
                <select
                  value={rebusForm.cabang}
                  onChange={(e) =>
                    setRebusForm({ ...rebusForm, cabang: e.target.value })
                  }
                  className={inputCls}
                >
                  {branchNames.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Jenis Bahan">
                <select
                  value={rebusForm.jenis_bahan}
                  onChange={(e) =>
                    setRebusForm({
                      ...rebusForm,
                      jenis_bahan: e.target.value as 'SINGKONG' | 'JAGUNG',
                    })
                  }
                  className={inputCls}
                >
                  <option value="SINGKONG">SINGKONG</option>
                  <option value="JAGUNG">JAGUNG</option>
                </select>
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Berat Awal Masuk Panci (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={rebusForm.berat_awal_kg}
                  onChange={(e) =>
                    setRebusForm({ ...rebusForm, berat_awal_kg: e.target.value })
                  }
                  className={inputCls}
                />
              </FormField>
              <FormField label="Berat Matang Setelah Rebus (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  disabled={rebusForm.timbang_saat_diambil}
                  value={rebusForm.berat_setelah_rebus_kg}
                  onChange={(e) =>
                    setRebusForm({
                      ...rebusForm,
                      berat_setelah_rebus_kg: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </FormField>
            </div>

            <div className="space-y-2 text-xs text-stone-700 dark:text-stone-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={rebusForm.timbang_saat_diambil}
                  onChange={(e) =>
                    setRebusForm({
                      ...rebusForm,
                      timbang_saat_diambil: e.target.checked,
                    })
                  }
                />
                <span>Timbang nanti saat diambil cetak (Panci Terbuka)</span>
              </label>
              {rebusForm.jenis_bahan === 'SINGKONG' && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={rebusForm.ambil_dari_stok_kupas}
                    onChange={(e) =>
                      setRebusForm({
                        ...rebusForm,
                        ambil_dari_stok_kupas: e.target.checked,
                      })
                    }
                  />
                  <span>Potong dari Stok Singkong Kupas</span>
                </label>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={rebusForm.is_tanpa_upah}
                  onChange={(e) =>
                    setRebusForm({ ...rebusForm, is_tanpa_upah: e.target.checked })
                  }
                />
                <span>Tanpa Upah Perebus</span>
              </label>
            </div>

            <FormField label="Pekerja Rebus">
              <select
                value={rebusForm.pekerja_username}
                onChange={(e) =>
                  setRebusForm({ ...rebusForm, pekerja_username: e.target.value })
                }
                className={inputCls}
              >
                <option value="">-- Admin / Tanpa Akun --</option>
                {activeWorkers.map((w) => (
                  <option key={w.username} value={w.username}>
                    {w.nama_lengkap} ({w.cabang})
                  </option>
                ))}
              </select>
            </FormField>
            <ModalFooter submitting={submitting} submitLabel="Simpan Rebusan" />
          </form>
        </ModalShell>
      )}

      {/* Modal: Finalisasi Rebus */}
      {finalizeTarget && (
        <ModalShell
          title={`Finalisasi Timbangan · ${finalizeTarget.id_persiapan}`}
          onClose={() => setFinalizeTarget(null)}
        >
          <form onSubmit={handleFinalizeRebus} className="space-y-4">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Terambil ke produksi cetak sejauh ini:{' '}
              <strong className="text-amber-500">
                {formatNumber(finalizeTarget.terambil_cetak_kg || 0)} kg
              </strong>
            </p>
            <FormField label="Bobot Matang Final (kg) *">
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={finalizeForm.berat_setelah_rebus_kg}
                onChange={(e) =>
                  setFinalizeForm({
                    ...finalizeForm,
                    berat_setelah_rebus_kg: e.target.value,
                  })
                }
                className={inputCls}
              />
            </FormField>
            <FormField label="Catatan Tambahan">
              <input
                type="text"
                value={finalizeForm.keterangan}
                onChange={(e) =>
                  setFinalizeForm({ ...finalizeForm, keterangan: e.target.value })
                }
                className={inputCls}
              />
            </FormField>
            <ModalFooter submitting={submitting} submitLabel="Tetapkan Bobot Final" />
          </form>
        </ModalShell>
      )}

      {/* Modal: Setoran Matang */}
      {showSetoranModal && (
        <ModalShell
          title="Catat Setoran Bahan Matang dari Luar"
          onClose={() => setShowSetoranModal(false)}
        >
          <form onSubmit={handleRecordSetoran} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Cabang Penerima">
                <select
                  value={setoranForm.cabang}
                  onChange={(e) =>
                    setSetoranForm({ ...setoranForm, cabang: e.target.value })
                  }
                  className={inputCls}
                >
                  {branchNames.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Jenis Bahan">
                <select
                  value={setoranForm.jenis_bahan}
                  onChange={(e) =>
                    setSetoranForm({
                      ...setoranForm,
                      jenis_bahan: e.target.value as 'SINGKONG' | 'JAGUNG',
                    })
                  }
                  className={inputCls}
                >
                  <option value="SINGKONG">SINGKONG</option>
                  <option value="JAGUNG">JAGUNG</option>
                </select>
              </FormField>
            </div>
            <FormField label="Nama Penyetor / Supplier *">
              <input
                type="text"
                required
                value={setoranForm.penyetor_sumber}
                onChange={(e) =>
                  setSetoranForm({ ...setoranForm, penyetor_sumber: e.target.value })
                }
                placeholder="Contoh: Pak Slamet"
                className={inputCls}
              />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Berat Matang (kg) *">
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={setoranForm.berat_setelah_rebus_kg}
                  onChange={(e) =>
                    setSetoranForm({
                      ...setoranForm,
                      berat_setelah_rebus_kg: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </FormField>
              <FormField label="Nominal Beli (Rp, Opsional)">
                <input
                  type="number"
                  min="0"
                  value={setoranForm.beli_rp}
                  onChange={(e) =>
                    setSetoranForm({ ...setoranForm, beli_rp: e.target.value })
                  }
                  placeholder="0 jika hutang/titip"
                  className={inputCls}
                />
              </FormField>
            </div>
            <FormField label="Keterangan">
              <input
                type="text"
                value={setoranForm.keterangan}
                onChange={(e) =>
                  setSetoranForm({ ...setoranForm, keterangan: e.target.value })
                }
                className={inputCls}
              />
            </FormField>
            <ModalFooter submitting={submitting} submitLabel="Simpan Setoran" />
          </form>
        </ModalShell>
      )}

      {/* Modal: Transfer Stok Antar Cabang */}
      {showTransferModal && (
        <ModalShell
          title="Transfer Stok Bahan Siap Cetak"
          onClose={() => setShowTransferModal(false)}
        >
          <form onSubmit={handleTransferStok} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Cabang Asal">
                <select
                  value={transferForm.cabang_asal}
                  onChange={(e) =>
                    setTransferForm({ ...transferForm, cabang_asal: e.target.value })
                  }
                  className={inputCls}
                >
                  {branchNames.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Cabang Tujuan">
                <select
                  required
                  value={transferForm.cabang_tujuan}
                  onChange={(e) =>
                    setTransferForm({
                      ...transferForm,
                      cabang_tujuan: e.target.value,
                    })
                  }
                  className={inputCls}
                >
                  {branchNames.filter((b) => b !== transferForm.cabang_asal).length ===
                  0 ? (
                    <option value="">-- Belum ada cabang lain --</option>
                  ) : (
                    branchNames
                      .filter((b) => b !== transferForm.cabang_asal)
                      .map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))
                  )}
                </select>
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Jenis Bahan">
                <select
                  value={transferForm.jenis_bahan}
                  onChange={(e) =>
                    setTransferForm({
                      ...transferForm,
                      jenis_bahan: e.target.value as 'SINGKONG' | 'JAGUNG',
                    })
                  }
                  className={inputCls}
                >
                  <option value="SINGKONG">SINGKONG REBUS</option>
                  <option value="JAGUNG">JAGUNG REBUS</option>
                </select>
              </FormField>
              <FormField label="Berat Transfer (kg) *">
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={transferForm.berat_kg}
                  onChange={(e) =>
                    setTransferForm({ ...transferForm, berat_kg: e.target.value })
                  }
                  className={inputCls}
                />
              </FormField>
            </div>
            <FormField label="Keterangan">
              <input
                type="text"
                value={transferForm.keterangan}
                onChange={(e) =>
                  setTransferForm({ ...transferForm, keterangan: e.target.value })
                }
                className={inputCls}
              />
            </FormField>
            <ModalFooter submitting={submitting} submitLabel="Kirim Transfer" />
          </form>
        </ModalShell>
      )}

      <ConfirmModal
        open={Boolean(deletePersiapanTarget)}
        title="Hapus Catatan Persiapan?"
        description={
          deletePersiapanTarget
            ? `Hapus log ${deletePersiapanTarget.id_persiapan} (${deletePersiapanTarget.tipe_aktivitas} · ${deletePersiapanTarget.cabang})? Stok bahan akan dihitung ulang otomatis.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        tone="danger"
        isSubmitting={submitting}
        onConfirm={handleDeletePersiapan}
        onCancel={() => setDeletePersiapanTarget(null)}
      />
    </div>
  );
};

const inputCls =
  'w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100';

const FormField: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <label className="block space-y-1">
    <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-400">
      {label}
    </span>
    {children}
  </label>
);

const ModalShell: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, onClose, children }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    role="dialog"
    aria-modal="true"
  >
    <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-[#222B26] dark:bg-[#121815]">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
          {title}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-white/5"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

const ModalFooter: React.FC<{ submitting: boolean; submitLabel: string }> = ({
  submitting,
  submitLabel,
}) => (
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
      <span>{submitLabel}</span>
    </button>
  </div>
);
