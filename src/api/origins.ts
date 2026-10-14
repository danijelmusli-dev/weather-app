/**
 * The only origins the app may talk to. Single source of truth: used by the
 * request layer (allowlist) and by the Content-Security-Policy `connect-src`.
 */
export const API_ORIGINS = [
  'https://api.open-meteo.com',
  'https://geocoding-api.open-meteo.com',
] as const
