'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, api } from '../../lib/api/client';
import type { KycStatusView } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/auth-context';
import { SignInPrompt } from '../../components/SignInPrompt';

/** Mirrors VerifyPanDto. */
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const AADHAAR = /^[0-9]{12}$/;
const SIX_DIGITS = /^[0-9]{6}$/;

const statusLabel: Record<KycStatusView['status'], string> = {
  INITIATED: 'Not started',
  AWAITING_OTP: 'Awaiting OTP',
  VERIFIED: 'Verified',
  FAILED: 'Failed',
  MANUAL_REVIEW: 'Under manual review',
};

const KycPage = () => {
  const { ready, isAuthenticated } = useAuth();
  const [statuses, setStatuses] = useState<KycStatusView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [pan, setPan] = useState('');
  const [panName, setPanName] = useState('');
  const [panDob, setPanDob] = useState('');

  const [aadhaar, setAadhaar] = useState('');
  const [aadhaarVerificationId, setAadhaarVerificationId] = useState<string | null>(null);
  const [aadhaarOtp, setAadhaarOtp] = useState('');

  const load = useCallback(async () => {
    try {
      setStatuses(await api.kycStatus());
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load KYC status.');
    }
  }, []);

  useEffect(() => {
    if (ready && isAuthenticated) void load();
  }, [ready, isAuthenticated, load]);

  const panStatus = statuses?.find((s) => s.method === 'PAN');
  const aadhaarStatus = statuses?.find((s) => s.method === 'AADHAAR_OFFLINE_XML');

  const submitPan = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const normalizedPan = pan.trim().toUpperCase();
    const name = panName.trim();
    if (!PAN.test(normalizedPan)) {
      setError('PAN must be 10 characters: five letters, four digits, one letter.');
      return;
    }
    if (name.length < 2 || name.length > 120) {
      setError('Enter your name as printed on the PAN (2–120 characters).');
      return;
    }
    if (!ISO_DATE.test(panDob)) {
      setError('Enter your date of birth as YYYY-MM-DD.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.verifyPan({ pan: normalizedPan, name, dateOfBirth: panDob });
      setNotice(`PAN ${statusLabel[result.status].toLowerCase()}.`);
      setPan('');
      setPanName('');
      setPanDob('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'PAN verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const requestAadhaarOtp = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!AADHAAR.test(aadhaar.trim())) {
      setError('Aadhaar number must be exactly 12 digits.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.initiateAadhaar({ aadhaar: aadhaar.trim() });
      setAadhaarVerificationId(result.verificationId);
      setAadhaar('');
      setNotice('OTP requested. Check the mobile number registered with your Aadhaar.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not request the Aadhaar OTP.');
    } finally {
      setBusy(false);
    }
  };

  const submitAadhaarOtp = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!aadhaarVerificationId) return;
    if (!SIX_DIGITS.test(aadhaarOtp)) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.verifyAadhaarOtp({
        verificationId: aadhaarVerificationId,
        otp: aadhaarOtp,
      });
      setNotice(`Aadhaar ${statusLabel[result.status].toLowerCase()}.`);
      setAadhaarVerificationId(null);
      setAadhaarOtp('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Aadhaar verification failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!ready) return null;
  if (!isAuthenticated) return <SignInPrompt purpose="verify your identity" />;

  return (
    <div>
      <h1>Identity verification (KYC)</h1>
      <p className="muted">
        Document numbers are used only for verification: they are stored encrypted and are never
        shown back. Identity verification requires the corresponding consent to be granted first.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p className="success">{notice}</p>}

      <section className="card" aria-label="PAN verification">
        <h2>
          PAN
          {panStatus && <span className={`badge state-${panStatus.status}`}>{statusLabel[panStatus.status]}</span>}
        </h2>
        {panStatus && (
          <p className="muted">
            {panStatus.documentLast4 && <>Document ending {panStatus.documentLast4}. </>}
            {panStatus.verifiedAt && <>Verified on {panStatus.verifiedAt.slice(0, 10)}. </>}
            Attempts remaining: {panStatus.attemptsRemaining}.
            {panStatus.failureCode && <> Last failure: {panStatus.failureCode}.</>}
          </p>
        )}
        {panStatus?.status !== 'VERIFIED' && (
          <form onSubmit={submitPan}>
            <label htmlFor="pan">PAN</label>
            <input
              id="pan"
              type="text"
              maxLength={10}
              value={pan}
              onChange={(e) => setPan(e.target.value.toUpperCase())}
              placeholder="ABCDE1234F"
            />
            <label htmlFor="pan-name">Name as on PAN</label>
            <input id="pan-name" type="text" maxLength={120} value={panName} onChange={(e) => setPanName(e.target.value)} />
            <label htmlFor="pan-dob">Date of birth</label>
            <input id="pan-dob" type="date" value={panDob} onChange={(e) => setPanDob(e.target.value)} />
            <button type="submit" disabled={busy}>
              Verify PAN
            </button>
          </form>
        )}
      </section>

      <section className="card" aria-label="Aadhaar verification">
        <h2>
          Offline Aadhaar
          {aadhaarStatus && (
            <span className={`badge state-${aadhaarStatus.status}`}>{statusLabel[aadhaarStatus.status]}</span>
          )}
        </h2>
        <p className="muted">
          The OTP is sent by the issuing authority (UIDAI) to the mobile number registered against
          your Aadhaar — it is not sent by this platform.
        </p>
        {aadhaarStatus && (
          <p className="muted">
            {aadhaarStatus.documentLast4 && <>Document ending {aadhaarStatus.documentLast4}. </>}
            {aadhaarStatus.verifiedAt && <>Verified on {aadhaarStatus.verifiedAt.slice(0, 10)}. </>}
            Attempts remaining: {aadhaarStatus.attemptsRemaining}.
            {aadhaarStatus.failureCode && <> Last failure: {aadhaarStatus.failureCode}.</>}
          </p>
        )}
        {aadhaarStatus?.status !== 'VERIFIED' &&
          (aadhaarVerificationId === null ? (
            <form onSubmit={requestAadhaarOtp}>
              <label htmlFor="aadhaar">Aadhaar number</label>
              <input
                id="aadhaar"
                type="text"
                inputMode="numeric"
                maxLength={12}
                value={aadhaar}
                onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, ''))}
              />
              <button type="submit" disabled={busy}>
                Request OTP
              </button>
            </form>
          ) : (
            <form onSubmit={submitAadhaarOtp}>
              <label htmlFor="aadhaar-otp">OTP from the issuing authority</label>
              <input
                id="aadhaar-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={aadhaarOtp}
                onChange={(e) => setAadhaarOtp(e.target.value.replace(/\D/g, ''))}
              />
              <button type="submit" disabled={busy}>
                Verify OTP
              </button>
              <button
                type="button"
                className="secondary"
                style={{ marginLeft: 12 }}
                onClick={() => {
                  setAadhaarVerificationId(null);
                  setAadhaarOtp('');
                }}
              >
                Start over
              </button>
            </form>
          ))}
      </section>
    </div>
  );
};

export default KycPage;
