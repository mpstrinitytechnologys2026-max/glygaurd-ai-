import { createContext, useContext } from 'react';
import { Language } from '../translations';

export interface LanguageNotice {
  code: Language;
  nativeName: string;
  name: string;
  text: string;
}

export interface AccessibilityContextType {
  highContrast: boolean;
  toggleHighContrast: () => void;
  voiceEnabled: boolean;
  toggleVoice: () => void;
  language: Language;
  setLanguage: (lang: Language, announceChange?: boolean) => void;
  toggleLanguage: () => void;
  announce: (text: string) => void;
  t: (key: string, fallback?: string) => string;
  languageNotice: LanguageNotice | null;
  dismissLanguageNotice: () => void;
}

export const AccessibilityContext = createContext<AccessibilityContextType | undefined>(undefined);

export const useAccessibility = () => {
  const context = useContext(AccessibilityContext);
  if (!context) throw new Error("useAccessibility must be used within AccessibilityProvider");
  return context;
};
