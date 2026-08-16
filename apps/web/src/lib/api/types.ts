/**
 * Request and response shapes for the @lending/api customer endpoints.
 *
 * Request types mirror the API DTOs (apps/api src/modules dto.ts files)
 * exactly: the server runs a whitelist ValidationPipe with
 * forbidNonWhitelisted, so a body must never carry properties beyond the ones
 * listed here.
 *
 * Response types mirror the service-layer view interfaces (the service.ts
 * files under apps/api src/modules). All monetary figures are decimal strings
 * computed by the server; the client displays them verbatim.
 */

export type OtpPurpose = 'REGISTRATION' | 'LOGIN';

export interface DeviceInfo {
  installationId: string;
  model?: string;
  osVersion?: string;
  appVersion?: string;
}

export interface SendOtpRequest {
  phone: string;
  purpose: OtpPurpose;
}

export interface SendOtpResponse {
  expiresInSeconds: number;
}

export interface VerifyOtpRequest {
  phone: string;
  code: string;
  device: DeviceInfo;
}

export interface TokenPair {
  accessToken: string;
  expiresInSeconds: number;
  refreshToken: string;
  refreshExpiresAt: string;
}

export interface VerifyOtpResponse extends TokenPair {
  userId: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export type ConsentState = 'GRANTED' | 'WITHDRAWN' | 'DECLINED' | 'NOT_ANSWERED';

export interface ConsentPurposeView {
  code: string;
  title: string;
  description: string;
  dataCategories: string[];
  required: boolean;
  textVersion: number;
  locale: string;
  body: string;
  currentState: ConsentState;
  answeredTextVersion: number | null;
}

export interface ConsentDecision {
  purposeCode: string;
  textVersion: number;
  granted: boolean;
}

export interface RecordConsentsRequest {
  decisions: ConsentDecision[];
}

export interface RecordConsentsResponse {
  recorded: number;
}

export interface WithdrawConsentRequest {
  purposeCode: string;
  reason: string;
}

export interface WithdrawConsentResponse {
  withdrawnAt: string;
}

export type KycMethod = 'PAN' | 'AADHAAR_OFFLINE_XML';

export type KycStatus = 'INITIATED' | 'AWAITING_OTP' | 'VERIFIED' | 'FAILED' | 'MANUAL_REVIEW';

export interface KycStatusView {
  method: KycMethod;
  status: KycStatus;
  verifiedAt: string | null;
  documentLast4: string | null;
  failureCode: string | null;
  attemptsRemaining: number;
}

export interface VerifyPanRequest {
  pan: string;
  name: string;
  dateOfBirth: string;
}

export interface KycResultView {
  verificationId: string;
  status: KycStatus;
  method: KycMethod;
  documentLast4: string | null;
  name?: string;
  dateOfBirth?: string;
}

export interface InitiateAadhaarRequest {
  aadhaar: string;
}

export interface InitiateAadhaarResponse {
  verificationId: string;
  status: KycStatus;
}

export interface VerifyAadhaarOtpRequest {
  verificationId: string;
  otp: string;
}

export interface LenderOfRecord {
  legalName: string;
  brandName: string;
  licenseType: string;
  licenseReference: string;
}

export interface ProductOption {
  productVersionId: string;
  productCode: string;
  productName: string;
  lender: LenderOfRecord;
  minAmount: string;
  maxAmount: string;
  minTenureMonths: number;
  maxTenureMonths: number;
  annualRatePercent: string;
  interestMethodology: string;
  processingFeePercent: string;
  taxOnFeesPercent: string;
  coolingOffDays: number;
}

export interface QuoteRequest {
  productVersionId: string;
  /** Rupees as a decimal string with at most two decimal places, never a float. */
  amount: string;
  tenureMonths: number;
}

export interface ScheduleInstallment {
  installmentNumber: number;
  dueDate: string;
  principalDue: string;
  interestDue: string;
  totalDue: string;
  closingPrincipal: string;
}

export interface QuoteView {
  productVersionId: string;
  lender: LenderOfRecord;
  amount: string;
  tenureMonths: number;
  annualRatePercent: string;
  interestMethodology: string;
  emi: string;
  processingFee: string;
  taxOnFee: string;
  netDisbursed: string;
  totalInterest: string;
  totalCostOfCredit: string;
  totalPayable: string;
  aprPercent: string;
  feeCollection: string;
  coolingOffDays: number;
  allocationOrder: string[];
  schedule: ScheduleInstallment[];
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: Record<string, unknown>;
  };
}
