import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Coins,
  Factory,
  LayoutDashboard,
  Loader2,
  Menu,
  Moon,
  Package,
  Printer,
  Radio,
  Receipt,
  RefreshCw,
  Settings,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AppSection, OpakDolarDashboardData } from './types/dashboard';
import {
  checkServerDefaultConfig,
  executeAppsScriptPost,
  fetchDashboardBos,
  validateAppsScriptUrl,
} from './services/opakApi';
import { PdfReportType } from './services/pdfReports';
import { formatLiveClockID } from './utils/formatters';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PdfExportModal } from './components/PdfExportModal';
import { DashboardMainView } from './components/DashboardMainView';
import { MonitoringCabangView } from './components/MonitoringCabangView';
import { ProduksiView } from './components/ProduksiView';
import { PenjualanView } from './components/PenjualanView';
import { KeuanganPayrollView } from './components/KeuanganPayrollView';
import { KelolaPengaturanView } from './components/KelolaPengaturanView';

const LS_SCRIPT_URL = 'opak_dolar_script_url_v1';
const LS_CACHED_DATA = 'opak_dolar_cached_dashboard_v1';
const LS_THEME = 'opak_dolar_theme_v1';
const OFFICIAL_LOGO_PATH = '/assets/aistudio/image_37ef607e.png';

interface NavGroup {
  group: string;
  items: Array<{
    id: AppSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: 'Ikhtisar',
    items: [
      { id: 'dashboard', label: 'Ringkasan Eksekutif', icon: LayoutDashboard },
      { id: 'monitoring', label: 'Monitoring Cabang', icon: Radio },
    ],
  },
  {
    group: 'Operasional',
    items: [
      { id: 'produksi', label: 'Produksi & Batch', icon: Factory },
      { id: 'persiapan', label: 'Stok & Persiapan', icon: Package },
      { id: 'penjualan', label: 'Penjualan & Piutang', icon: Receipt },
    ],
  },
  {
    group: 'Keuangan & SDM',
    items: [
      { id: 'payroll', label: 'Payroll & Upah', icon: Users },
      { id: 'aruskas', label: 'Arus Kas & Biaya', icon: Wallet },
      { id: 'kasbon', label: 'Persetujuan Kasbon', icon: Coins },
    ],
  },
  {
    group: 'Pengaturan',
    items: [{ id: 'kelola', label: 'Cabang, Akun & Koneksi', icon: Settings }],
  },
];

const SECTION_TITLES: Record<AppSection, string> = {
  dashboard: 'Ringkasan Eksekutif',
  monitoring: 'Monitoring Cabang',
  produksi: 'Produksi & Batch',
  persiapan: 'Stok & Persiapan Bahan',
  penjualan: 'Penjualan & Piutang',
  payroll: 'Payroll & Upah Karyawan',
  aruskas: 'Arus Kas & Pengeluaran',
  kasbon: 'Persetujuan Kasbon',
  kelola: 'Cabang, Akun & Koneksi',
};

const BrandLogo: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const dim = size === 'lg' ? 'h-14 w-14 rounded-2xl' : 'h-10 w-10 rounded-xl';

  if (imgFailed) {
    return (
      <div
        className={`${dim} flex shrink-0 items-center justify-center bg-emerald-800 font-bold text-white shadow-xs`}
      >
        OD
      </div>
    );
  }

  return (
    <img
      src={OFFICIAL_LOGO_PATH}
      alt="Logo Opak Dolar"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${dim} shrink-0 border border-stone-200/80 bg-[#F4FAF4] object-contain p-0.5 shadow-xs dark:border-[#222B26]`}
    />
  );
};

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem(LS_THEME);
    return saved ? saved === 'dark' : true;
  });

  const [section, setSection] = useState<AppSection>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [scriptUrl, setScriptUrl] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('script');
    if (fromQuery) {
      try {
        const clean = validateAppsScriptUrl(fromQuery);
        localStorage.setItem(LS_SCRIPT_URL, clean);
        return clean;
      } catch {
        // Ignore invalid query string
      }
    }
    return localStorage.getItem(LS_SCRIPT_URL) || '';
  });

  const [hasDefaultServerUrl, setHasDefaultServerUrl] = useState(false);
  const [configChecked, setConfigChecked] = useState(false);

  const [cabangFilter, setCabangFilter] = useState<string>('SEMUA');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const [data, setData] = useState<OpakDolarDashboardData | null>(() => {
    try {
      const raw = localStorage.getItem(LS_CACHED_DATA);
      return raw ? (JSON.parse(raw) as OpakDolarDashboardData) : null;
    } catch {
      return null;
    }
  });

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [urlInput, setUrlInput] = useState(scriptUrl);
  const [now, setNow] = useState(() => new Date());
  const [pdfModal, setPdfModal] = useState<{
    open: boolean;
    reportType: PdfReportType;
    cabang?: string;
  }>({ open: false, reportType: 'keuangan' });

  const openPdfExport = useCallback(
    (reportType: PdfReportType = 'keuangan', cabang?: string) => {
      setPdfModal({ open: true, reportType, cabang });
    },
    []
  );

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem(LS_THEME, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(LS_THEME, 'light');
    }
  }, [isDark]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  const loadDashboard = useCallback(
    async (targetUrl: string, targetCabang: string) => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchDashboardBos(targetUrl, targetCabang);
        setData(res);
        localStorage.setItem(LS_CACHED_DATA, JSON.stringify(res));
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal memuat data dari Google Sheet.';
        setErrorMsg(msg);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const cfg = await checkServerDefaultConfig();
      if (!active) return;
      setHasDefaultServerUrl(cfg.hasDefaultScriptUrl);
      setConfigChecked(true);
      if (scriptUrl || cfg.hasDefaultScriptUrl) {
        loadDashboard(scriptUrl, cabangFilter).catch(() => {});
      }
    })();
    return () => {
      active = false;
    };
  }, [scriptUrl, cabangFilter, loadDashboard]);

  const handleConnectUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const clean = validateAppsScriptUrl(urlInput);
      await loadDashboard(clean, cabangFilter);
      localStorage.setItem(LS_SCRIPT_URL, clean);
      setScriptUrl(clean);
      setUrlInput(clean);
      showToast('success', 'Terhubung langsung ke data Opak Dolar');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal terhubung ke Apps Script.'
      );
    }
  };

  const handleUpdateScriptUrl = async (newUrl: string) => {
    const clean = newUrl.trim() ? validateAppsScriptUrl(newUrl) : '';
    if (!clean && !hasDefaultServerUrl) {
      throw new Error('Masukkan URL Web App Apps Script Anda.');
    }
    await loadDashboard(clean, cabangFilter);
    if (clean) {
      localStorage.setItem(LS_SCRIPT_URL, clean);
    } else {
      localStorage.removeItem(LS_SCRIPT_URL);
    }
    setScriptUrl(clean);
    setUrlInput(clean);
    showToast('success', 'Koneksi Apps Script diperbarui');
  };

  const handleMutate = useCallback(
    async (payload: Record<string, unknown>, successMsg?: string) => {
      try {
        const result = await executeAppsScriptPost(scriptUrl, payload);
        showToast('success', successMsg || result.message);
        await loadDashboard(scriptUrl, cabangFilter);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal menyimpan perubahan.';
        showToast('error', msg);
        throw err;
      }
    },
    [scriptUrl, cabangFilter, loadDashboard, showToast]
  );

  const pendingKasbonCount = useMemo(
    () =>
      data
        ? data.kasbon_list.filter(
            (k) => String(k.status || '').toUpperCase() === 'MENUNGGU'
          ).length
        : 0,
    [data]
  );

  const branchOptions = useMemo(() => {
    const names = data?.cabang_list.map((c) => c.cabang).filter(Boolean) || [];
    return Array.from(new Set(names));
  }, [data]);

  const needsSetup = configChecked && !scriptUrl && !hasDefaultServerUrl;

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-stone-900 antialiased dark:bg-[#0B0F0D] dark:text-stone-100">
      <div className="flex min-h-screen">
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Executive Left Rail */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-stone-200/90 bg-white transition-transform duration-200 dark:border-[#222B26] dark:bg-[#121815] lg:static lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Brand Lockup with Official Logo */}
          <div className="flex items-center justify-between border-b border-stone-200/80 px-4 py-4 dark:border-[#222B26]">
            <div className="flex items-center gap-3">
              <BrandLogo size="sm" />
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold tracking-tight text-stone-900 dark:text-stone-50">
                  Opak Dolar
                </h1>
                <p className="truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  Enak dan Renyah
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-white/5 lg:hidden"
              aria-label="Tutup navigasi"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Clean Editorial Navigation */}
          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.group}>
                <p className="mb-1.5 px-3 text-[11px] font-medium tracking-wide text-stone-400 dark:text-stone-500">
                  {group.group}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    const showBadge =
                      item.id === 'kasbon' && pendingKasbonCount > 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSection(item.id);
                          setSidebarOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] transition-colors ${
                          active
                            ? 'bg-emerald-700/10 font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/5 dark:hover:text-stone-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              active
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-stone-400 dark:text-stone-500'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {showBadge && (
                          <span className="font-mono-num text-xs font-semibold text-amber-600 dark:text-amber-400">
                            {pendingKasbonCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Bottom Owner Summary */}
          <div className="border-t border-stone-200/80 px-4 py-3.5 dark:border-[#222B26]">
            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
              Konsol Eksekutif Bos
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
              Sinkronisasi langsung Google Sheet
            </p>
          </div>
        </aside>

        {/* Main Workspace Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Workspace Header */}
          <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-[#F6F7F5]/90 px-4 py-3 backdrop-blur-md dark:border-[#222B26] dark:bg-[#0B0F0D]/90 sm:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="rounded-lg border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-50 dark:border-[#222B26] dark:bg-[#121815] dark:text-stone-300 lg:hidden"
                  aria-label="Buka navigasi"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-2 text-sm">
                  <span className="hidden text-stone-400 dark:text-stone-500 sm:inline">
                    Opak Dolar
                  </span>
                  <span className="hidden text-stone-300 dark:text-stone-700 sm:inline">
                    /
                  </span>
                  <h2 className="font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                    {SECTION_TITLES[section]}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Branch Filter */}
                <div className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 dark:border-[#222B26] dark:bg-[#121815]">
                  <Building2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  <select
                    value={cabangFilter}
                    onChange={(e) => setCabangFilter(e.target.value)}
                    disabled={!data && needsSetup}
                    className="bg-transparent text-xs font-medium text-stone-800 outline-none dark:text-stone-100"
                    aria-label="Pilih Cabang"
                  >
                    <option value="SEMUA" className="dark:bg-[#121815]">
                      Semua Cabang (Pusat)
                    </option>
                    {branchOptions.map((cab) => (
                      <option key={cab} value={cab} className="dark:bg-[#121815]">
                        Cabang: {cab}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Live Clock */}
                <div className="hidden items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 font-mono-num dark:border-[#222B26] dark:bg-[#121815] dark:text-stone-300 md:flex">
                  <Clock className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>{formatLiveClockID(now)}</span>
                </div>

                {data && (
                  <button
                    type="button"
                    onClick={() =>
                      openPdfExport(
                        section === 'penjualan'
                          ? 'penjualan'
                          : section === 'produksi' || section === 'persiapan'
                          ? 'produksi'
                          : 'keuangan',
                        cabangFilter
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-700/10 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-700/15 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
                    title="Cetak laporan PDF per cabang"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Cetak PDF</span>
                  </button>
                )}

                <PWAInstallButton />

                <button
                  type="button"
                  onClick={() => loadDashboard(scriptUrl, cabangFilter).catch(() => {})}
                  disabled={isLoading || needsSetup}
                  className="rounded-lg border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-50 disabled:opacity-50 dark:border-[#222B26] dark:bg-[#121815] dark:text-stone-200 dark:hover:bg-white/5"
                  title="Muat ulang data"
                  aria-label="Refresh data"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${
                      isLoading ? 'animate-spin text-emerald-500' : ''
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setIsDark((v) => !v)}
                  className="rounded-lg border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-50 dark:border-[#222B26] dark:bg-[#121815] dark:text-stone-200 dark:hover:bg-white/5"
                  title={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                  aria-label="Ubah tema"
                >
                  {isDark ? (
                    <Sun className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="flex-1 p-4 sm:p-6">
            <div className="mx-auto max-w-7xl space-y-5">
              {errorMsg && (
                <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">Koneksi Data Terkendala</p>
                      <p className="mt-0.5 opacity-90">{errorMsg}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="rounded-lg p-1 hover:bg-rose-500/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {needsSetup && !data ? (
                <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-stone-200 bg-white p-6 dark:border-[#222B26] dark:bg-[#121815] sm:p-8">
                  <div className="flex items-center gap-4">
                    <BrandLogo size="lg" />
                    <div>
                      <h3 className="text-base font-bold text-stone-900 dark:text-stone-50">
                        Hubungkan ke Google Sheet Opak Dolar
                      </h3>
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                        Tempel URL Web App Apps Script Anda satu kali untuk akses langsung tanpa login.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleConnectUrl} className="mt-6 space-y-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                        URL Web App Apps Script (/exec)
                      </span>
                      <input
                        type="url"
                        required
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-[#222B26] dark:bg-[#0B0F0D] dark:text-stone-100"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    >
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4" />
                      )}
                      <span>Buka Dashboard Opak Dolar</span>
                    </button>
                  </form>

                  <p className="mt-4 text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
                    Pastikan Apps Script ter-deploy dengan izin akses{' '}
                    <strong>Siapa saja (Anyone)</strong> agar aplikasi web & desktop
                    dapat membaca dan memperbarui data langsung.
                  </p>
                </div>
              ) : !data ? (
                <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-xl border border-stone-200 bg-white dark:border-[#222B26] dark:bg-[#121815]">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-600 dark:text-emerald-400" />
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Memuat data produksi, stok, penjualan, dan kas Opak Dolar...
                  </p>
                </div>
              ) : (
                <>
                  {section === 'dashboard' && (
                    <DashboardMainView
                      data={data}
                      startDate={startDate}
                      endDate={endDate}
                      onChangeDateRange={(s, e) => {
                        setStartDate(s);
                        setEndDate(e);
                      }}
                      onNavigate={setSection}
                      onMutate={handleMutate}
                    />
                  )}

                  {section === 'monitoring' && (
                    <MonitoringCabangView
                      data={data}
                      startDate={startDate}
                      endDate={endDate}
                      onSelectBranch={setCabangFilter}
                      onNavigate={setSection}
                      onOpenPdf={openPdfExport}
                    />
                  )}

                  {(section === 'produksi' || section === 'persiapan') && (
                    <ProduksiView
                      data={data}
                      mode={section}
                      startDate={startDate}
                      endDate={endDate}
                      onChangeMode={(m) => setSection(m)}
                      onMutate={handleMutate}
                      onOpenPdf={(cab) => openPdfExport('produksi', cab)}
                    />
                  )}

                  {section === 'penjualan' && (
                    <PenjualanView
                      data={data}
                      startDate={startDate}
                      endDate={endDate}
                      onMutate={handleMutate}
                      onOpenPdf={(cab) => openPdfExport('penjualan', cab)}
                    />
                  )}

                  {(section === 'payroll' ||
                    section === 'aruskas' ||
                    section === 'kasbon') && (
                    <KeuanganPayrollView
                      data={data}
                      section={section}
                      startDate={startDate}
                      endDate={endDate}
                      onMutate={handleMutate}
                      onOpenPdf={(cab) => openPdfExport('keuangan', cab)}
                    />
                  )}

                  {section === 'kelola' && (
                    <KelolaPengaturanView
                      data={data}
                      scriptUrl={scriptUrl}
                      hasDefaultServerUrl={hasDefaultServerUrl}
                      onUpdateScriptUrl={handleUpdateScriptUrl}
                      onMutate={handleMutate}
                    />
                  )}
                </>
              )}
            </div>
          </main>
        </div>
      </div>

      {data && (
        <PdfExportModal
          open={pdfModal.open}
          data={data}
          initialReportType={pdfModal.reportType}
          initialCabang={pdfModal.cabang}
          onResolveBranchData={(targetCabang) =>
            fetchDashboardBos(scriptUrl, targetCabang)
          }
          onSuccess={(fileName) =>
            showToast('success', `PDF diunduh: ${fileName}`)
          }
          onError={(msg) => showToast('error', msg)}
          onClose={() => setPdfModal((prev) => ({ ...prev, open: false }))}
        />
      )}

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className={`fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
            toast.type === 'success'
              ? 'border-emerald-500/30 bg-[#121815]/95 text-emerald-300'
              : 'border-rose-500/30 bg-[#121815]/95 text-rose-300'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
