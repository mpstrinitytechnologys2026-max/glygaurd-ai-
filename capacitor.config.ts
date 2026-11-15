import type { CapacitorConfig } from '@capacitor/cli';

const DEPLOYED_BACKEND_HOST = 'ais-pre-l5jadu25splfbtm6evgtfb-751954135152.asia-northeast1.run.app';

const resolveBackendHost = (): string | null => {
  const rawUrl = process.env.VITE_API_BASE_URL?.trim();
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).hostname || null;
  } catch {
    return null;
  }
};

const customBackendHost = resolveBackendHost();

const allowNavigation = Array.from(
  new Set([
    ...(customBackendHost ? [customBackendHost] : []),
    DEPLOYED_BACKEND_HOST,
    '*.run.app',
    '*.googleapis.com',
    '*.gstatic.com',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'maps.google.com',
    'cdnjs.cloudflare.com',
  ])
);

const config: CapacitorConfig = {
  appId: 'com.glyguard.ai',
  appName: 'GlyGuard AI',
  webDir: 'dist',
  server: {
    hostname: 'localhost',
    androidScheme: 'https',
    iosScheme: 'capacitor',
    cleartext: false,
    allowNavigation,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1400,
      launchAutoHide: true,
      backgroundColor: '#0f172a',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0f172a',
      overlaysWebView: false,
    },
  },
};

export default config;
