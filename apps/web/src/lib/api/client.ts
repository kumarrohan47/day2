import { clearTokens, loadTokens, saveTokens } from '../auth/storage';
import type { ApiErrorBody, TokenPair } from './types';

/**
 * Effective base is `${NEXT_PUBLIC_API_BASE_URL}/api/v1`. When the env var is
 * unset the path is same-origin and served by the Next dev-server rewrite.
 */
export const apiBaseUrl = (): string =>
  `${process.env.NEXT_PUBLIC_API_BASE_URL ?? ''}/api/v1`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const parseError = async (response: Response): Promise<ApiError> => {
  let body: ApiErrorBody = {};
  try {
    body = (await response.json()) as ApiErrorBody;
  } catch {
    // Non-JSON error body; fall through to the generic message.
  }
  const message = Array.isArray(body.message)
    ? body.message.join('; ')
    : (body.message ?? `Request failed with status ${response.status}`);
  return new ApiError(response.status, body.code ?? 'UNKNOWN', message, body.details);
};

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  /** Attach the bearer token and enable the single 401 refresh-and-retry. */
  auth?: boolean;
}

/**
 * Single-flight refresh: concurrent 401s share one rotation, because a refresh
 * token is valid exactly once — a second concurrent refresh with the same token
 * would be treated as replay and revoke the whole session family.
 */
let refreshInFlight: Promise<TokenPair | null> | null = null;

const refreshTokens = (): Promise<TokenPair | null> => {
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
};

const doRefresh = async (): Promise<TokenPair | null> => {
  const current = loadTokens();
  if (!current?.refreshToken) return null;
  const response = await fetch(`${apiBaseUrl()}/auth/token/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken: current.refreshToken }),
  });
  if (!response.ok) {
    clearTokens();
    return null;
  }
  const pair = (await response.json()) as TokenPair;
  saveTokens(pair);
  return pair;
};

const execute = async (path: string, options: RequestOptions, accessToken?: string): Promise<Response> => {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  return fetch(`${apiBaseUrl()}/${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
};

export const apiFetch = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
  const auth = options.auth ?? true;
  let response = await execute(path, options, auth ? loadTokens()?.accessToken : undefined);

  if (auth && response.status === 401) {
    const refreshed = await refreshTokens();
    if (!refreshed) throw new ApiError(401, 'UNAUTHENTICATED', 'Please sign in again.');
    response = await execute(path, options, refreshed.accessToken);
  }

  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
};
