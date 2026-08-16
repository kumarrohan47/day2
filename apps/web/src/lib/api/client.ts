import { clearSession, getSession, setSession } from '../auth/storage';
import type {
  ApiErrorBody,
  ConsentPurposeView,
  InitiateAadhaarRequest,
  InitiateAadhaarResponse,
  KycResultView,
  KycStatusView,
  ProductOption,
  QuoteRequest,
  QuoteView,
  RecordConsentsRequest,
  RecordConsentsResponse,
  SendOtpRequest,
  SendOtpResponse,
  TokenPair,
  VerifyAadhaarOtpRequest,
  VerifyOtpRequest,
  VerifyOtpResponse,
  VerifyPanRequest,
  WithdrawConsentRequest,
  WithdrawConsentResponse,
} from './types';

const rawBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000';

/** Everything is mounted under /api with URI versioning v1. */
export const apiBaseUrl = `${rawBase.replace(/\/+$/, '')}/api/v1`;

/** Structured error surfaced from the API's global exception filter. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const parseError = async (res: Response): Promise<ApiError> => {
  try {
    const body = (await res.json()) as ApiErrorBody;
    if (body && body.error && typeof body.error.code === 'string') {
      return new ApiError(res.status, body.error.code, body.error.message, body.error.requestId, body.error.details);
    }
  } catch {
    // fall through to the generic error below
  }
  return new ApiError(res.status, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
};

/**
 * Refresh tokens rotate: only the newest refresh token is valid and replay is
 * detected server-side. A single in-flight refresh is shared so concurrent
 * 401s never present the same (already rotated) token twice.
 */
let refreshInFlight: Promise<boolean> | null = null;

const refreshTokens = (): Promise<boolean> => {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const session = getSession();
      if (!session) return false;
      try {
        const res = await fetch(`${apiBaseUrl}/auth/token/refresh`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ refreshToken: session.refreshToken }),
        });
        if (!res.ok) {
          clearSession();
          return false;
        }
        const pair = (await res.json()) as TokenPair;
        // Always overwrite with the newest pair; the old refresh token is dead.
        setSession({
          accessToken: pair.accessToken,
          refreshToken: pair.refreshToken,
          refreshExpiresAt: pair.refreshExpiresAt,
          userId: session.userId,
        });
        return true;
      } catch {
        return false;
      }
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
};

interface RequestOptions {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  body?: unknown;
  auth?: boolean;
  query?: Record<string, string>;
}

const request = async <T>(options: RequestOptions): Promise<T> => {
  const query = options.query ? `?${new URLSearchParams(options.query).toString()}` : '';
  const url = `${apiBaseUrl}/${options.path}${query}`;

  const doFetch = (): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) headers['content-type'] = 'application/json';
    if (options.auth) {
      const session = getSession();
      if (session) headers['authorization'] = `Bearer ${session.accessToken}`;
    }
    return fetch(url, {
      method: options.method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  };

  let res = await doFetch();
  if (res.status === 401 && options.auth) {
    const refreshed = await refreshTokens();
    if (refreshed) res = await doFetch();
  }

  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
};

export const api = {
  sendOtp: (body: SendOtpRequest) =>
    request<SendOtpResponse>({ method: 'POST', path: 'auth/otp/send', body }),
  verifyOtp: (body: VerifyOtpRequest) =>
    request<VerifyOtpResponse>({ method: 'POST', path: 'auth/otp/verify', body }),
  logout: () => request<void>({ method: 'POST', path: 'auth/logout', auth: true }),

  listConsents: (locale = 'en-IN') =>
    request<ConsentPurposeView[]>({ method: 'GET', path: 'consents', auth: true, query: { locale } }),
  recordConsents: (body: RecordConsentsRequest, locale = 'en-IN') =>
    request<RecordConsentsResponse>({ method: 'POST', path: 'consents', body, auth: true, query: { locale } }),
  withdrawConsent: (body: WithdrawConsentRequest) =>
    request<WithdrawConsentResponse>({ method: 'POST', path: 'consents/withdraw', body, auth: true }),

  kycStatus: () => request<KycStatusView[]>({ method: 'GET', path: 'kyc/status', auth: true }),
  verifyPan: (body: VerifyPanRequest) =>
    request<KycResultView>({ method: 'POST', path: 'kyc/pan', body, auth: true }),
  initiateAadhaar: (body: InitiateAadhaarRequest) =>
    request<InitiateAadhaarResponse>({ method: 'POST', path: 'kyc/aadhaar/otp', body, auth: true }),
  verifyAadhaarOtp: (body: VerifyAadhaarOtpRequest) =>
    request<KycResultView>({ method: 'POST', path: 'kyc/aadhaar/verify', body, auth: true }),

  listProducts: () => request<ProductOption[]>({ method: 'GET', path: 'products', auth: true }),
  requestQuote: (body: QuoteRequest) =>
    request<QuoteView>({ method: 'POST', path: 'products/quote', body, auth: true }),
};
