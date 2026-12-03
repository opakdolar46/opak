import React, { useState } from 'react';
import { Check, Copy, ExternalLink, MonitorDown, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { safeCopyToClipboard } from '../utils/formatters';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isEmbeddedFrame, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyCurrentUrl = async () => {
    const ok = await safeCopyToClipboard(window.location.href);
    if (ok) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:bg-[#121815] dark:text-stone-200 dark:hover:bg-white/5 whitespace-nowrap shrink-0"
        title="Pasang dashboard sebagai aplikasi desktop"
      >
        <MonitorDown className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
        <span className="hidden sm:inline">Pasang ke Desktop</span>
        <span className="sm:hidden">Pasang</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-[#222B26] dark:bg-[#121815]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="pwa-guide-title"
                  className="text-base font-semibold text-stone-900 dark:text-stone-100"
                >
                  Pasang Opak Dolar ke Desktop
                </h2>
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  Jadikan dashboard ini aplikasi mandiri di taskbar/desktop Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-white/5"
                aria-label="Tutup panduan instalasi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                <li>
                  1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah
                  Safari.
                </li>
                <li>
                  2. Gulir ke bawah lalu pilih{' '}
                  <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
              </ol>
            ) : (
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                {isEmbeddedFrame && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                    Saat ini aplikasi sedang dibuka di dalam pratinjau tersemat.
                    Buka alamat dashboard di tab browser penuh terlebih dahulu
                    agar tombol instalasi desktop Chrome/Edge aktif.
                  </div>
                )}

                <ol className="space-y-2">
                  <li>
                    1. Buka URL aplikasi di <strong>Google Chrome</strong> atau{' '}
                    <strong>Microsoft Edge</strong> pada tab penuh.
                  </li>
                  <li>
                    2. Klik ikon <strong>Pasang / Install</strong> di sisi kanan
                    kolom alamat browser (atau klik menu{' '}
                    <strong>⋮ → Cast, save, and share → Install page as app</strong>).
                  </li>
                  <li>
                    3. Centang opsi <strong>Pin to taskbar / Create desktop shortcut</strong>{' '}
                    agar langsung terbuka dari layar desktop.
                  </li>
                </ol>

                <div className="flex flex-wrap gap-2 pt-2">
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    <span>Buka di Tab Penuh</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyCurrentUrl}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-[#222B26] dark:text-stone-200 dark:hover:bg-white/5"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Link Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Salin Link Aplikasi</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-md dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Mode Offline · Menampilkan data terakhir yang tersimpan</span>
    </div>
  );
};
