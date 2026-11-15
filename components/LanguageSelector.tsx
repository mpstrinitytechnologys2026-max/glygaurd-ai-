import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useAccessibility } from '../src/contexts/AccessibilityContext';
import { SUPPORTED_LANGUAGES, Language, LanguageOption } from '../src/translations';

interface LanguageSelectorProps {
  variant?: 'compact' | 'full' | 'dropdown' | 'quick-bar';
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({ 
  variant = 'compact',
  className = ''
}) => {
  const { language, setLanguage, t } = useAccessibility();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<'All' | 'South' | 'National' | 'West' | 'East' | 'North'>('All');
  const containerRef = useRef<HTMLDivElement>(null);
  const lastActionTime = useRef<number>(0);

  const currentLang = SUPPORTED_LANGUAGES.find(l => l.code === language) || SUPPORTED_LANGUAGES[0];

  // Guaranteed single-tap selection with debounce guard to prevent accidental bounce
  const handleSelect = useCallback((code: Language) => {
    const now = Date.now();
    if (now - lastActionTime.current < 150) return;
    lastActionTime.current = now;
    
    setLanguage(code, true);
    setIsOpen(false);
    setSearchQuery('');
  }, [setLanguage]);

  // Reliable outside-click and outside-touch dismisser
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [isOpen]);

  // Close on Escape key press for accessibility
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Filter languages by search and region
  const filteredLanguages = useMemo(() => {
    return SUPPORTED_LANGUAGES.filter(l => {
      const matchesSearch = 
        l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.nativeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.code.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesRegion = selectedRegion === 'All' || l.region === selectedRegion;
      return matchesSearch && matchesRegion;
    });
  }, [searchQuery, selectedRegion]);

  // Full variant: Used in Settings/Profile page with compact clinical dropdown & region tabs
  if (variant === 'full') {
    return (
      <div ref={containerRef} className={`relative ${className}`}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <i className="fas fa-globe text-primary"></i>
            <span>{t('select_language')}</span>
          </label>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
            22 Indian Languages + EN
          </span>
        </div>
        
        {/* Compact trigger button for Settings */}
        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          className="w-full p-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 flex items-center justify-between cursor-pointer select-none active:scale-[0.99] transition-all shadow-xs"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xs sm:text-sm shrink-0 uppercase font-mono">
              {currentLang.code}
            </div>
            <div className="text-left">
              <p className="font-bold text-sm sm:text-base text-slate-900 leading-tight">{currentLang.nativeName}</p>
              <p className="text-xs text-slate-500 font-medium">{currentLang.name} · Tap to change</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-lg">
              Change
            </span>
            <i className={`fas fa-chevron-down text-xs text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}></i>
          </div>
        </button>

        {/* Dropdown list of all 22+1 Indian languages */}
        {isOpen && (
          <div 
            className="mt-2 w-full bg-white border border-slate-200 rounded-2xl shadow-xl p-3 z-30 animate-in fade-in zoom-in-95 duration-150"
            role="listbox"
          >
            {/* Quick Regional Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none border-b border-slate-100">
              {(['All', 'South', 'National', 'West', 'East', 'North'] as const).map(reg => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setSelectedRegion(reg)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    selectedRegion === reg
                      ? 'bg-primary text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {reg === 'South' ? 'South India (5)' : reg}
                </button>
              ))}
            </div>

            {/* Quick Search Input */}
            <div className="relative my-2">
              <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search language or script..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            {/* Languages Grid */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto p-1 overscroll-contain">
              {filteredLanguages.map((lang: LanguageOption) => {
                const isSelected = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(lang.code)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer select-none active:scale-95 touch-manipulation ${
                      isSelected
                        ? 'border-primary bg-primary/10 text-primary shadow-xs ring-1 ring-primary/30 font-bold'
                        : 'border-slate-100 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-sm leading-tight">{lang.nativeName}</p>
                      <p className="text-[11px] text-slate-500 font-medium">{lang.name}</p>
                    </div>
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center text-[10px] shadow-xs shrink-0 ml-1">
                        <i className="fas fa-check"></i>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Single-Button Language Selector for header
  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {/* Unified Single Button Trigger */}
      <button
        type="button"
        id="glyguard-language-btn"
        onClick={() => setIsOpen(prev => !prev)}
        className="h-8 px-1.5 sm:px-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-800 text-slate-200 hover:text-white font-medium text-xs flex items-center gap-1.5 sm:gap-2 border border-slate-700/80 shadow-xs cursor-pointer touch-manipulation select-none active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-primary/40 shrink-0"
        aria-label={`Language selector: current is ${currentLang.name}`}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <i className="fas fa-globe text-primary text-xs shrink-0"></i>
        <span className="hidden sm:inline font-bold text-[12px] tracking-tight">{currentLang.nativeName}</span>
        <span className="text-[10px] uppercase font-mono px-1 py-0.5 rounded bg-black/40 text-slate-300 border border-white/10 shrink-0">
          {currentLang.code}
        </span>
        <i className={`fas fa-chevron-down text-[9px] text-slate-400 transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180' : ''}`}></i>
      </button>

      {/* Dropdown Menu displaying 23 languages on a single tap */}
      {isOpen && (
        <div 
          className="absolute right-0 top-full mt-2 w-72 bg-slate-900/95 border border-slate-700 rounded-2xl shadow-2xl p-2 z-[100] animate-in fade-in zoom-in-95 duration-150 backdrop-blur-xl"
          role="listbox"
          aria-label="Available languages"
        >
          <div className="px-2 py-1.5 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <i className="fas fa-globe text-primary"></i>
              <span>{t('select_language')}</span>
            </span>
            <span className="text-[10px] text-emerald-400 lowercase font-medium">23 languages</span>
          </div>

          {/* Quick Region Bar */}
          <div className="flex items-center gap-1 overflow-x-auto py-1.5 border-b border-slate-800 scrollbar-none">
            {(['All', 'South', 'National', 'West', 'East', 'North'] as const).map(reg => (
              <button
                key={reg}
                type="button"
                onClick={() => setSelectedRegion(reg)}
                className={`px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  selectedRegion === reg
                    ? 'bg-primary text-white font-bold'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                {reg === 'South' ? 'South (5)' : reg}
              </button>
            ))}
          </div>

          <div className="p-1 max-h-80 overflow-y-auto space-y-1 overscroll-contain">
            {filteredLanguages.map((lang: LanguageOption) => {
              const isSelected = language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(lang.code)}
                  className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs flex items-center justify-between transition-all cursor-pointer select-none active:scale-95 touch-manipulation ${
                    isSelected
                      ? 'bg-primary text-white font-bold shadow-xs'
                      : 'text-slate-200 hover:bg-slate-800 hover:text-white font-medium'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] uppercase font-mono px-1.5 py-0.5 rounded min-w-[28px] text-center font-bold border ${
                      isSelected 
                        ? 'bg-white/20 border-white/30 text-white' 
                        : 'bg-black/40 border-white/10 text-slate-400'
                    }`}>
                      {lang.code}
                    </span>
                    <div>
                      <span className="text-xs font-semibold block leading-tight">{lang.nativeName}</span>
                      <span className={`text-[9px] block ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>{lang.name}</span>
                    </div>
                  </div>
                  {isSelected && (
                    <div className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center shrink-0 ml-1">
                      <i className="fas fa-check text-[10px] text-white"></i>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;
