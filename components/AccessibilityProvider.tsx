import React, { useState, useEffect, useCallback } from 'react';
import { 
  AccessibilityContext, 
  AccessibilityContextType, 
  LanguageNotice, 
  useAccessibility 
} from '../src/contexts/AccessibilityContext';
import { 
  translations, 
  SUPPORTED_LANGUAGES, 
  Language 
} from '../src/translations';

export { useAccessibility, AccessibilityContext };
export type { AccessibilityContextType, LanguageNotice, Language };

export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [highContrast, setHighContrast] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [language, setLanguageState] = useState<Language>('en');
  const [languageNotice, setLanguageNotice] = useState<LanguageNotice | null>(null);

  const toggleHighContrast = useCallback(() => setHighContrast(prev => !prev), []);
  const toggleVoice = useCallback(() => setVoiceEnabled(prev => !prev), []);

  const announce = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel(); // Cancel previous speech
      const utterance = new SpeechSynthesisUtterance(text);
      if (language === 'ta') {
        const voices = window.speechSynthesis.getVoices();
        const tamilVoice = voices.find(v => v.lang.includes('ta'));
        if (tamilVoice) utterance.voice = tamilVoice;
      }
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  }, [language]);

  const setLanguage = useCallback((lang: Language, announceChange: boolean = true) => {
    setLanguageState(lang);
    const langObj = SUPPORTED_LANGUAGES.find(l => l.code === lang);
    if (announceChange && langObj) {
      announce(`Language changed to ${langObj.name}`);
      setLanguageNotice({
        code: lang,
        name: langObj.name,
        nativeName: langObj.nativeName,
        text: `Switched to ${langObj.name} (${langObj.nativeName})`
      });
    }
  }, [announce]);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'en' ? 'ta' : 'en', true);
  }, [language, setLanguage]);

  const dismissLanguageNotice = useCallback(() => {
    setLanguageNotice(null);
  }, []);

  const t = useCallback((key: string, fallback?: string): string => {
    const langDict = translations[language];
    if (langDict && langDict[key]) return langDict[key];
    const enDict = translations['en'];
    if (enDict && enDict[key]) return enDict[key];
    return fallback || key;
  }, [language]);

  useEffect(() => {
    if (highContrast) {
      document.body.classList.add('high-contrast');
    } else {
      document.body.classList.remove('high-contrast');
    }
  }, [highContrast]);

  const contextValue: AccessibilityContextType = {
    highContrast,
    toggleHighContrast,
    voiceEnabled,
    toggleVoice,
    language,
    setLanguage,
    toggleLanguage,
    announce,
    t,
    languageNotice,
    dismissLanguageNotice
  };

  return (
    <AccessibilityContext.Provider value={contextValue}>
      {children}
    </AccessibilityContext.Provider>
  );
};
