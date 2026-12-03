import React, { useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Link2,
  Loader2,
  Plus,
  UserPlus,
  X,
} from 'lucide-react';
import {
  OpakDolarCabang,
  OpakDolarDashboardData,
  OpakDolarUser,
} from '../types/dashboard';
import { formatIDR, formatNumber, safeCopyToClipboard } from '../utils/formatters';

interface KelolaPengaturanViewProps {
  data: OpakDolarDashboardData;
  scriptUrl: string;
  hasDefaultServerUrl: boolean;
  onUpdateScriptUrl: (newUrl: string) => Promise<void>;
  onMutate: (payload: Record<string, unknown>, successMsg?: string) => Promise<void>;
}

export const KelolaPengaturanView: React.FC<KelolaPengaturanViewProps> = ({
  data,
  scriptUrl,
  hasDefaultServerUrl,
  onUpdateScriptUrl,
  onMutate,
}) => {
  const [urlInput, setUrlInput] = useState(scriptUrl);
  const [savingUrl, setSavingUrl] = useState(false);
  const [urlMsg, setUrlMsg] = useState<string | null>(null);
  const [urlErr, setUrlErr] = useState<string | null>(null);
  const [copiedDirectLink, setCopiedDirectLink] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [branchModal, setBranchModal] = useState<{
    isEdit: boolean;
    oldCabang: string;
    cabang: string;
    upah_per_kg: string;
    stok_awal_kg: string;
    upah_kupas_per_kg: string;
    upah_rebus_per_kg: string;
  } | null>(null);

  const [userModal, setUserModal] = useState<{
    isEdit: boolean;
    user_id: string;
    username: string;
    password: string;
    nama_lengkap: string;
    role_user: string;
    cabang: string;
    status: string;
  } | null>(null);

  const defaultCabang = data.cabang_list[0]?.cabang || 'Karang Sari';

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUrl(true);
    setUrlMsg(null);
    setUrlErr(null);
    try {
      await onUpdateScriptUrl(urlInput);
      setUrlMsg('Koneksi Web App Apps Script berhasil diperbarui & tersimpan.');
    } catch (err) {
      setUrlErr(err instanceof Error ? err.message : 'Gagal menghubungkan URL.');
    } finally {
      setSavingUrl(false);
    }
  };

  const handleCopyDirectLink = async () => {
    const u = new URL(window.location.href);
    if (scriptUrl) {
      u.searchParams.set('script', scriptUrl);
    }
    const ok = await safeCopyToClipboard(u.toString());
    if (ok) {
      setCopiedDirectLink(true);
      setTimeout(() => setCopiedDirectLink(false), 2000);
    }
  };

  const openBranchModal = (b?: OpakDolarCabang) => {
    setBranchModal({
      isEdit: Boolean(b),
      oldCabang: b?.cabang || '',
      cabang: b?.cabang || '',
      upah_per_kg: String(b?.upah_per_kg ?? 2300),
      stok_awal_kg: String(b?.stok_awal_kg ?? 0),
      upah_kupas_per_kg: String(b?.upah_kupas_per_kg ?? 300),
      upah_rebus_per_kg: String(b?.upah_rebus_per_kg ?? 250),
    });
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchModal) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'saveBranch',
          role: 'BOS',
          cabang: branchModal.cabang,
          upah_per_kg: Number(branchModal.upah_per_kg || 2300),
          stok_awal_kg: Number(branchModal.stok_awal_kg || 0),
          upah_kupas_per_kg: Number(branchModal.upah_kupas_per_kg || 300),
          upah_rebus_per_kg: Number(branchModal.upah_rebus_per_kg || 250),
          is_edit: branchModal.isEdit,
          old_cabang: branchModal.oldCabang,
        },
        branchModal.isEdit
          ? 'Pengaturan cabang diperbarui'
          : 'Cabang baru ditambahkan'
      );
      setBranchModal(null);
    } finally {
      setSubmitting(false);
    }
  };

  const openUserModal = (u?: OpakDolarUser) => {
    setUserModal({
      isEdit: Boolean(u),
      user_id: u?.user_id || '',
      username: u?.username || '',
      password: '',
      nama_lengkap: u?.nama_lengkap || '',
      role_user: u?.role || 'KARYAWAN',
      cabang: u?.cabang || defaultCabang,
      status: u?.status || 'AKTIF',
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userModal) return;
    setSubmitting(true);
    try {
      await onMutate(
        {
          action: 'saveUser',
          role: 'BOS',
          user_id: userModal.user_id,
          username: userModal.username,
          password: userModal.password,
          nama_lengkap: userModal.nama_lengkap,
          role_user: userModal.role_user,
          cabang: userModal.cabang,
          status: userModal.status,
          is_edit: userModal.isEdit,
        },
        userModal.isEdit ? 'Akun pengguna diperbarui' : 'Akun baru ditambahkan'
      );
      setUserModal(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Koneksi Apps Script */}
      <div className="rounded-xl border border-stone-200/90 bg-white p-5 dark:border-[#222B26] dark:bg-[#121815]">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-600/20 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
              <Link2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Koneksi Google Apps Script (Tanpa Login)
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {hasDefaultServerUrl && !scriptUrl
                  ? 'Menggunakan URL Apps Script bawaan server. Anda dapat menggantinya di sini kapan saja.'
                  : 'Tersimpan otomatis di browser / aplikasi desktop Anda.'}
              </p>
            </div>
          </div>

          {scriptUrl && (
            <button
              type="button"
              onClick={handleCopyDirectLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
            >
              {copiedDirectLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Link Langsung Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Link Bookmark (?script=)</span>
                </>
              )}
            </button>
          )}
        </div>

        <form onSubmit={handleSaveUrl} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="flex-1 rounded-lg border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
          />
          <button
            type="submit"
            disabled={savingUrl}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {savingUrl && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Simpan & Uji Koneksi</span>
          </button>
        </form>
        {urlMsg && (
          <p className="mt-2 text-xs font-medium text-emerald-500">{urlMsg}</p>
        )}
        {urlErr && (
          <p className="mt-2 text-xs font-medium text-rose-500">{urlErr}</p>
        )}
      </div>

      {/* Kelola Cabang & Tarif */}
      <div className="rounded-xl border border-stone-200/90 bg-white p-5 dark:border-[#222B26] dark:bg-[#121815]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
              Daftar Cabang & Tarif Upah
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Mengatur tarif cetak, kupas, rebus, dan stok awal per cabang.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openBranchModal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Cabang</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.cabang_list.map((c) => (
            <div
              key={c.cabang}
              className="flex flex-col justify-between rounded-xl border border-stone-200/80 bg-stone-50/70 p-4 dark:border-[#222B26] dark:bg-[#0B0F0D]"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <span className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                    {c.cabang}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openBranchModal(c)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-white dark:border-[#222B26] dark:text-stone-300 dark:hover:bg-white/5"
                >
                  <Edit3 className="h-3 w-3" />
                  <span>Edit</span>
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-y-1.5 text-xs text-stone-600 dark:text-stone-300">
                <span>Upah Cetak:</span>
                <span className="text-right font-semibold font-mono-num">
                  {formatIDR(c.upah_per_kg)}/kg
                </span>
                <span>Upah Kupas:</span>
                <span className="text-right font-semibold font-mono-num">
                  {formatIDR(c.upah_kupas_per_kg)}/kg
                </span>
                <span>Upah Rebus:</span>
                <span className="text-right font-semibold font-mono-num">
                  {formatIDR(c.upah_rebus_per_kg)}/kg
                </span>
                <span>Stok Awal Opak:</span>
                <span className="text-right font-semibold font-mono-num">
                  {formatNumber(c.stok_awal_kg)} kg
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Kelola Akun Karyawan */}
      <div className="rounded-xl border border-stone-200/90 bg-white p-5 dark:border-[#222B26] dark:bg-[#121815]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
              Karyawan & Akun Aplikasi Lapangan
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {data.users_list.length} akun terdaftar di sheet Users.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openUserModal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Tambah Karyawan</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:border-[#222B26] dark:text-stone-400">
              <tr>
                <th className="px-3 py-2.5">Nama Lengkap</th>
                <th className="px-3 py-2.5">Username</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Cabang</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-[#222B26]/80">
              {data.users_list.map((u) => {
                const isActive = String(u.status).toUpperCase() === 'AKTIF';
                return (
                  <tr
                    key={u.user_id || u.username}
                    className="hover:bg-stone-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-3 py-2.5 font-semibold text-stone-900 dark:text-stone-100">
                      {u.nama_lengkap}
                    </td>
                    <td className="px-3 py-2.5 font-mono-num text-stone-600 dark:text-stone-300">
                      {u.username}
                    </td>
                    <td className="px-3 py-2.5 text-stone-700 dark:text-stone-200">
                      {u.role}
                    </td>
                    <td className="px-3 py-2.5 text-stone-600 dark:text-stone-300">
                      {u.cabang}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`font-semibold ${
                          isActive
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-500'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openUserModal(u)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Branch */}
      {branchModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-[#222B26] dark:bg-[#121815]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                {branchModal.isEdit ? 'Edit Cabang & Tarif' : 'Tambah Cabang Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setBranchModal(null)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBranch} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  Nama Cabang *
                </span>
                <input
                  type="text"
                  required
                  value={branchModal.cabang}
                  onChange={(e) =>
                    setBranchModal({ ...branchModal, cabang: e.target.value })
                  }
                  className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Upah Cetak (Rp/kg)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={branchModal.upah_per_kg}
                    onChange={(e) =>
                      setBranchModal({
                        ...branchModal,
                        upah_per_kg: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Stok Awal Opak (kg)
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={branchModal.stok_awal_kg}
                    onChange={(e) =>
                      setBranchModal({
                        ...branchModal,
                        stok_awal_kg: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Upah Kupas (Rp/kg)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={branchModal.upah_kupas_per_kg}
                    onChange={(e) =>
                      setBranchModal({
                        ...branchModal,
                        upah_kupas_per_kg: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Upah Rebus (Rp/kg)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={branchModal.upah_rebus_per_kg}
                    onChange={(e) =>
                      setBranchModal({
                        ...branchModal,
                        upah_rebus_per_kg: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
              </div>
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
                  <span>Simpan Cabang</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: User */}
      {userModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-[#222B26] dark:bg-[#121815]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                {userModal.isEdit ? 'Edit Akun Pengguna' : 'Tambah Karyawan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setUserModal(null)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  Nama Lengkap *
                </span>
                <input
                  type="text"
                  required
                  value={userModal.nama_lengkap}
                  onChange={(e) =>
                    setUserModal({ ...userModal, nama_lengkap: e.target.value })
                  }
                  className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Username *
                  </span>
                  <input
                    type="text"
                    required
                    disabled={userModal.isEdit}
                    value={userModal.username}
                    onChange={(e) =>
                      setUserModal({ ...userModal, username: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 disabled:opacity-60 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    {userModal.isEdit
                      ? 'Password Baru (Opsional)'
                      : 'Password *'}
                  </span>
                  <input
                    type="password"
                    required={!userModal.isEdit}
                    value={userModal.password}
                    onChange={(e) =>
                      setUserModal({ ...userModal, password: e.target.value })
                    }
                    placeholder={userModal.isEdit ? 'Kosongkan jika tetap' : '••••••'}
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Role
                  </span>
                  <select
                    value={userModal.role_user}
                    onChange={(e) =>
                      setUserModal({ ...userModal, role_user: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  >
                    <option value="KARYAWAN">KARYAWAN</option>
                    <option value="PERSIAPAN">PERSIAPAN</option>
                    <option value="ADMIN">ADMIN</option>
                    <option value="BOS">BOS</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Cabang
                  </span>
                  <select
                    value={userModal.cabang}
                    onChange={(e) =>
                      setUserModal({ ...userModal, cabang: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  >
                    {data.cabang_list.map((b) => (
                      <option key={b.cabang} value={b.cabang}>
                        {b.cabang}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Status
                  </span>
                  <select
                    value={userModal.status}
                    onChange={(e) =>
                      setUserModal({ ...userModal, status: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                  >
                    <option value="AKTIF">AKTIF</option>
                    <option value="NONAKTIF">NONAKTIF</option>
                  </select>
                </label>
              </div>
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
                  <span>Simpan Akun</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
