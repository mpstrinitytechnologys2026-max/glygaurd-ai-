// Centralized runtime modes. Client-side flags control presentation only; they are not a security boundary.
type AppMode = 'demo' | 'production' | 'lab';
type AuthMode = 'demo' | 'provider';

const configuredAppMode = import.meta.env.VITE_APP_MODE as AppMode | undefined;
export const APP_MODE: AppMode =
  configuredAppMode === 'demo' || configuredAppMode === 'lab' || configuredAppMode === 'production'
    ? configuredAppMode
    : (import.meta.env.DEV ? 'demo' : 'production');

// Production can never fall back to local demo authentication, even during local development.
const configuredAuthMode = import.meta.env.VITE_AUTH_MODE as AuthMode | undefined;
export const AUTH_MODE: AuthMode =
  APP_MODE === 'production'
    ? 'provider'
    : configuredAuthMode === 'demo' || configuredAuthMode === 'provider'
      ? configuredAuthMode
      : 'demo';

export const IS_DEMO_AUTH = APP_MODE !== 'production' && AUTH_MODE === 'demo';
export const IS_SIMULATION_ALLOWED = APP_MODE === 'demo' || APP_MODE === 'lab';
