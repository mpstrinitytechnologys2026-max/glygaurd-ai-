import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { usePWAInstall } from '../src/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'button' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  variant = 'button',
}) => {
  const { isInstallable, isInstalled, isIOS, isNative, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [platformTab, setPlatformTab] = useState<'android' | 'ios'>(isIOS ? 'ios' : 'android');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setPlatformTab(isIOS ? 'ios' : 'android');
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  if (isNative || isInstalled) {
    if (variant !== 'card') return null;

    return (
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <i className="fas fa-mobile-screen-button text-lg"></i>
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-slate-800 text-sm">
              {isNative ? 'GlyGuard Mobile App' : 'Installed on Your Phone'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Running in full-screen standalone app mode.
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-emerald-600 shrink-0">Active</span>
      </div>
    );
  }

  const guideModal =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-guide-title"
          >
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 text-slate-800 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                    <i className="fas fa-mobile-screen-button text-lg"></i>
                  </div>
                  <div>
                    <h3 id="install-guide-title" className="text-base font-bold text-slate-900">
                      Install GlyGuard on Phone
                    </h3>
                    <p className="text-xs text-slate-500">
                      Add directly to your home screen as an app
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                  aria-label="Close install guide"
                >
                  <i className="fas fa-xmark text-base"></i>
                </button>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl mb-4">
                <button
                  type="button"
                  onClick={() => setPlatformTab('android')}
                  className={`flex-1 min-h-[44px] rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    platformTab === 'android'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <i className="fab fa-android text-emerald-600"></i>
                  <span>Android Phone</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlatformTab('ios')}
                  className={`flex-1 min-h-[44px] rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    platformTab === 'ios'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <i className="fab fa-apple text-slate-800"></i>
                  <span>iPhone / iPad</span>
                </button>
              </div>

              {platformTab === 'android' ? (
                <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <p className="font-bold text-slate-800">01. Open in Google Chrome on Android</p>
                    <p>
                      Open the app link below directly in Chrome on your phone (outside any preview frame).
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <p className="font-bold text-slate-800">02. Install to Home Screen</p>
                    <p>
                      Tap the Chrome menu <strong>⋮</strong> in the top-right corner, then tap{' '}
                      <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                    <p className="font-bold text-slate-800">03. Android APK Sideload Ready</p>
                    <p>
                      For standalone APK distribution, build with Capacitor Android scripts using your live server URL.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <p className="font-bold text-slate-800">01. Open in Safari</p>
                    <p>Open the app link in Safari on your iPhone or iPad.</p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <p className="font-bold text-slate-800">02. Add to Home Screen</p>
                    <p>
                      Tap the <strong>Share</strong> icon in Safari, scroll down, and tap{' '}
                      <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                    </p>
                  </div>
                </div>
              )}

              {shareUrl && (
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    aria-label="App link for mobile browser"
                    className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-700 font-medium focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="min-h-[44px] px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                  >
                    {copiedUrl ? 'Copied' : 'Copy Link'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  if (variant === 'card') {
    return (
      <>
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-100 text-sky-600 flex items-center justify-center shrink-0">
              <i className="fas fa-mobile-screen-button text-lg"></i>
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-800 text-sm">
                Download &amp; Install Mobile App
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Install GlyGuard AI directly on your Android phone or iPhone for offline access and full-screen launch.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAction}
            className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm shrink-0 cursor-pointer active:scale-95 transition-all"
          >
            <i className="fas fa-download"></i>
            <span>{isInstallable ? 'Install Now' : 'Get Phone App'}</span>
          </button>
        </div>
        {guideModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        className={
          compact
            ? 'h-8 px-2.5 sm:h-9 sm:px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 transition-all shrink-0'
            : 'w-full min-h-[44px] flex items-center justify-center gap-2 rounded-2xl bg-sky-500 hover:bg-sky-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-sky-900/20 cursor-pointer active:scale-98 transition-all'
        }
        aria-label="Install GlyGuard AI App on Phone"
      >
        <i className="fas fa-download text-xs"></i>
        <span>{compact ? 'App' : isInstallable ? 'Install GlyGuard App' : 'Download Phone App'}</span>
      </button>
      {guideModal}
    </>
  );
};

export default PWAInstallButton;
