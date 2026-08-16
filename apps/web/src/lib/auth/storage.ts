import type { TokenPair } from '../api/types';

const TOKENS_KEY = 'lending.tokens';
const INSTALLATION_ID_KEY = 'lending.installationId';

const storage = (): Storage | null =>
  typeof window === 'undefined' ? null : window.localStorage;

export const loadTokens = (): TokenPair | null => {
  const store = storage();
  if (!store) return null;
  const raw = store.getItem(TOKENS_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as TokenPair;
  } catch {
    store.removeItem(TOKENS_KEY);
    return null;
  }
};

/**
 * Always overwrites the whole pair. Refresh tokens rotate server-side: only the
 * newest refresh token is valid and replaying an old one revokes the session
 * family, so a stale pair must never survive a successful refresh.
 */
export const saveTokens = (tokens: TokenPair): void => {
  storage()?.setItem(TOKENS_KEY, JSON.stringify(tokens));
};

export const clearTokens = (): void => {
  storage()?.removeItem(TOKENS_KEY);
};

/** Stable per-browser installation id (8–128 chars) required by the device registry. */
export const getInstallationId = (): string => {
  const store = storage();
  if (!store) return 'server-render-placeholder';
  let id = store.getItem(INSTALLATION_ID_KEY);
  if (!id || id.length < 8 || id.length > 128) {
    id = crypto.randomUUID();
    store.setItem(INSTALLATION_ID_KEY, id);
  }
  return id;
};
