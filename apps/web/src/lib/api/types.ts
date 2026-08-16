/**
 * Request and response shapes mirrored from the @lending/api services. The
 * server serialises Date values to ISO strings, so every timestamp here is a
 * string. Money is always a decimal string — never a JavaScript number.
 */

export type OtpPurpose = 'REGISTRATION' | 'LOGIN';

export interface DeviceInfo {
  installationId: string;
  model?: string;
  osVersion?: string;
  appVersion?: string;
  integrityVerdict?: string;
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

export interface LenderView {
  legalName: string;
  brandName: string;
  licenseType: string;
  licenseReference: string;
}

export interface ProductOption {
  productVersionId: string;
  productCode: string;
  productName: string;
  lender: LenderView;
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
  /** Rupees as a decimal string with at most two decimal places. */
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
  lender: LenderView;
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

/** Error envelope produced by AppException on the server. */
export interface ApiErrorBody {
  code?: string;
  message?: string | string[];
  details?: Record<string, unknown>;
  statusCode?: number;
}
