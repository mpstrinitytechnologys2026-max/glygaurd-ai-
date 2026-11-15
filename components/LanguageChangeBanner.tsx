import React from 'react';
import { useAccessibility } from '../src/contexts/AccessibilityContext';

export const LanguageChangeBanner: React.FC = () => {
  const { languageNotice, dismissLanguageNotice } = useAccessibility();

  if (!languageNotice) return null;

  return (
    <div 
      className="fixed top-16 left-0 right-0 z-50 px-4 pointer-events-none flex justify-center animate-in fade-in slide-in-from-top-4 duration-300"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-auto max-w-md w-full bg-slate-900/95 text-white backdrop-blur-xl border border-primary/40 rounded-2xl shadow-2xl p-4 flex items-center justify-between gap-3.5 ring-4 ring-primary/10">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary to-blue-600 text-white flex items-center justify-center text-lg font-bold shadow-md shrink-0 ring-2 ring-white/20">
            <i className="fas fa-language"></i>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                ✓ Language Changed
              </span>
              <span className="text-[11px] font-mono text-slate-400 uppercase">
                {languageNotice.code}
              </span>
            </div>
            <p className="font-bold text-base text-white truncate mt-0.5 leading-tight">
              {languageNotice.text}
            </p>
            <p className="text-xs text-slate-300 font-medium">
              {languageNotice.nativeName} ({languageNotice.name})
            </p>
          </div>
        </div>

        <button
          onClick={dismissLanguageNotice}
          className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer active:scale-95"
          aria-label="Dismiss language confirmation"
        >
          <i className="fas fa-times text-xs"></i>
        </button>
      </div>
    </div>
  );
};

export default LanguageChangeBanner;
