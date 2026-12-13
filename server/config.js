// Defaults preserve the isolated local demonstration and existing environment contract.
export const config = {
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 3000),
  get databasePath() {
    return process.env.DB_PATH || 'data/nexabank.sqlite';
  },
  get secureCookies() {
    return process.env.COOKIE_SECURE === 'true';
  },
  get requestLogging() {
    return process.env.NODE_ENV === 'development';
  },
};
export const SESSION_COOKIE = 'nexa_session';
export const DAY_SECONDS = 86400;
export const LOGIN_WINDOW_MS = 60000;
export const LOGIN_ATTEMPT_LIMIT = 30;
export const MAX_TRANSFER_CENTS = 100000000;
export const HISTORY_MONTHS = 6;
