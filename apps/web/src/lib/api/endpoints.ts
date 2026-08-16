import { apiFetch } from './client';
import { getInstallationId, saveTokens } from '../auth/storage';
import type {
  ConsentPurposeView,
  InitiateAadhaarResponse,
  KycResultView,
  KycStatusView,
  OtpPurpose,
  ProductOption,
  QuoteRequest,
  QuoteView,
  RecordConsentsRequest,
  RecordConsentsResponse,
  SendOtpResponse,
  VerifyOtpResponse,
  WithdrawConsentResponse,
} from './types';

export const sendOtp = (phone: string, purpose: OtpPurpose): Promise<SendOtpResponse> =>
  apiFetch<SendOtpResponse>('auth/otp/send', {
    method: 'POST',
    body: { phone, purpose },
    auth: false,
  });

export const verifyOtp = async (phone: string, code: string): Promise<VerifyOtpResponse> => {
  const result = await apiFetch<VerifyOtpResponse>('auth/otp/verify', {
    method: 'POST',
    body: { phone, code, device: { installationId: getInstallationId() } },
    auth: false,
  });
  saveTokens(result);
  return result;
};

export const logout = (): Promise<void> => apiFetch<void>('auth/logout', { method: 'POST' });

export const listConsents = (locale = 'en-IN'): Promise<ConsentPurposeView[]> =>
  apiFetch<ConsentPurposeView[]>(`consents?locale=${encodeURIComponent(locale)}`);

export const recordConsents = (body: RecordConsentsRequest): Promise<RecordConsentsResponse> =>
  apiFetch<RecordConsentsResponse>('consents', { method: 'POST', body });

export const withdrawConsent = (purposeCode: string, reason: string): Promise<WithdrawConsentResponse> =>
  apiFetch<WithdrawConsentResponse>('consents/withdraw', {
    method: 'POST',
    body: { purposeCode, reason },
  });

export const kycStatus = (): Promise<KycStatusView[]> => apiFetch<KycStatusView[]>('kyc/status');

export const verifyPan = (pan: string, name: string, dateOfBirth: string): Promise<KycResultView> =>
  apiFetch<KycResultView>('kyc/pan', { method: 'POST', body: { pan, name, dateOfBirth } });

export const initiateAadhaar = (aadhaar: string): Promise<InitiateAadhaarResponse> =>
  apiFetch<InitiateAadhaarResponse>('kyc/aadhaar/otp', { method: 'POST', body: { aadhaar } });

export const verifyAadhaarOtp = (verificationId: string, otp: string): Promise<KycResultView> =>
  apiFetch<KycResultView>('kyc/aadhaar/verify', { method: 'POST', body: { verificationId, otp } });

export const listProducts = (): Promise<ProductOption[]> => apiFetch<ProductOption[]>('products');

export const requestQuote = (body: QuoteRequest): Promise<QuoteView> =>
  apiFetch<QuoteView>('products/quote', { method: 'POST', body });
