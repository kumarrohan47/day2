/** Browser-side session storage. Tokens live in localStorage for this phase. */

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: string;
  userId: string;
}

const SESSION_KEY = 'lending.session';
const INSTALLATION_KEY = 'lending.installationId';

const hasStorage = (): boolean => typeof window !== 'undefined' && !!window.localStorage;

export const getSession = (): StoredSession | null => {
  if (!hasStorage()) return null;
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
};

export const setSession = (session: StoredSession): void => {
  if (!hasStorage()) return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

export const clearSession = (): void => {
  if (!hasStorage()) return;
  window.localStorage.removeItem(SESSION_KEY);
};

const randomUuid = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

/** Stable per-browser installation id (8-128 chars required by the API). */
export const getInstallationId = (): string => {
  if (!hasStorage()) return randomUuid();
  let id = window.localStorage.getItem(INSTALLATION_KEY);
  if (!id || id.length < 8) {
    id = randomUuid();
    window.localStorage.setItem(INSTALLATION_KEY, id);
  }
  return id;
};
