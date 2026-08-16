'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../lib/api/client';
import {
  initiateAadhaar,
  kycStatus,
  verifyAadhaarOtp,
  verifyPan,
} from '../../lib/api/endpoints';
import type { KycStatusView } from '../../lib/api/types';

const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const AADHAAR = /^[0-9]{12}$/;
const OTP = /^[0-9]{6}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const statusLabel: Record<string, string> = {
  INITIATED: 'Not started',
  AWAITING_OTP: 'Waiting for OTP',
  VERIFIED: 'Verified',
  FAILED: 'Failed',
  MANUAL_REVIEW: 'Under manual review',
};

const KycPage = () => {
  const [status, setStatus] = useState<KycStatusView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [pan, setPan] = useState('');
  const [name, setName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');

  const [aadhaar, setAadhaar] = useState('');
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [aadhaarOtp, setAadhaarOtp] = useState('');

  const reload = useCallback(async () => {
    try {
      setStatus(await kycStatus());
    } catch (err) {
      setStatus([]);
      setError(
        err instanceof ApiError && err.status === 401
          ? 'Please sign in first.'
          : 'Could not load your verification status.',
      );
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const panState = status?.find((row) => row.method === 'PAN');
  const aadhaarState = status?.find((row) => row.method === 'AADHAAR_OFFLINE_XML');

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitPan = (event: FormEvent) => {
    event.preventDefault();
    const normalised = pan.toUpperCase();
    if (!PAN.test(normalised)) {
      setError('PAN must be 10 characters: five letters, four digits, one letter.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Enter your name as it appears on the PAN.');
      return;
    }
    if (!ISO_DATE.test(dateOfBirth)) {
      setError('Enter your date of birth as YYYY-MM-DD.');
      return;
    }
    void run(async () => {
      const result = await verifyPan(normalised, name.trim(), dateOfBirth);
      setNotice(`PAN ending ${result.documentLast4 ?? '????'} verified.`);
      setPan('');
      setName('');
      setDateOfBirth('');
    });
  };

  const submitAadhaar = (event: FormEvent) => {
    event.preventDefault();
    if (!AADHAAR.test(aadhaar)) {
      setError('Aadhaar must be exactly 12 digits.');
      return;
    }
    void run(async () => {
      const result = await initiateAadhaar(aadhaar);
      setVerificationId(result.verificationId);
      setNotice(
        'An OTP has been sent by the Aadhaar issuing authority (UIDAI) to the mobile number registered against your Aadhaar — not by this platform.',
      );
    });
  };

  const submitAadhaarOtp = (event: FormEvent) => {
    event.preventDefault();
    if (!verificationId) return;
    if (!OTP.test(aadhaarOtp)) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    void run(async () => {
      const result = await verifyAadhaarOtp(verificationId, aadhaarOtp);
      setNotice(`Aadhaar ending ${result.documentLast4 ?? '????'} verified.`);
      setVerificationId(null);
      setAadhaar('');
      setAadhaarOtp('');
    });
  };

  return (
    <>
      <h1>Identity verification (KYC)</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && <p className="success">{notice}</p>}
      {status === null && <p>Loading…</p>}

      <div className="card">
        <h2>
          PAN{' '}
          {panState && (
            <span className={`tag${panState.status === 'VERIFIED' ? ' ok' : ''}`}>
              {statusLabel[panState.status] ?? panState.status}
            </span>
          )}
        </h2>
        {panState?.status === 'VERIFIED' ? (
          <p>
            PAN ending {panState.documentLast4} verified
            {panState.verifiedAt ? ` on ${panState.verifiedAt.slice(0, 10)}` : ''}.
          </p>
        ) : (
          <form onSubmit={submitPan}>
            <label htmlFor="pan">PAN</label>
            <input
              id="pan"
              value={pan}
              onChange={(event) => setPan(event.target.value.toUpperCase())}
              maxLength={10}
              placeholder="ABCDE1234F"
            />
            <label htmlFor="pan-name">Name (as on PAN)</label>
            <input id="pan-name" value={name} onChange={(event) => setName(event.target.value)} />
            <label htmlFor="pan-dob">Date of birth</label>
            <input
              id="pan-dob"
              type="date"
              value={dateOfBirth}
              onChange={(event) => setDateOfBirth(event.target.value)}
            />
            {panState && <p className="hint">Attempts remaining: {panState.attemptsRemaining}</p>}
            <button type="submit" disabled={busy}>
              Verify PAN
            </button>
          </form>
        )}
      </div>

      <div className="card">
        <h2>
          Aadhaar (offline verification){' '}
          {aadhaarState && (
            <span className={`tag${aadhaarState.status === 'VERIFIED' ? ' ok' : ''}`}>
              {statusLabel[aadhaarState.status] ?? aadhaarState.status}
            </span>
          )}
        </h2>
        <p className="hint">
          The one-time password is sent by the issuing authority (UIDAI) to the mobile number
          registered against your Aadhaar. This platform never sees or sends that OTP.
        </p>
        {aadhaarState?.status === 'VERIFIED' ? (
          <p>
            Aadhaar ending {aadhaarState.documentLast4} verified
            {aadhaarState.verifiedAt ? ` on ${aadhaarState.verifiedAt.slice(0, 10)}` : ''}.
          </p>
        ) : verificationId ? (
          <form onSubmit={submitAadhaarOtp}>
            <label htmlFor="aadhaar-otp">OTP from UIDAI</label>
            <input
              id="aadhaar-otp"
              inputMode="numeric"
              maxLength={6}
              value={aadhaarOtp}
              onChange={(event) => setAadhaarOtp(event.target.value.replace(/\D/g, ''))}
            />
            <button type="submit" disabled={busy}>
              Verify OTP
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                setVerificationId(null);
                setAadhaarOtp('');
              }}
            >
              Start over
            </button>
          </form>
        ) : (
          <form onSubmit={submitAadhaar}>
            <label htmlFor="aadhaar">Aadhaar number</label>
            <input
              id="aadhaar"
              inputMode="numeric"
              maxLength={12}
              value={aadhaar}
              onChange={(event) => setAadhaar(event.target.value.replace(/\D/g, ''))}
            />
            {aadhaarState && (
              <p className="hint">Attempts remaining: {aadhaarState.attemptsRemaining}</p>
            )}
            <button type="submit" disabled={busy}>
              Request OTP
            </button>
          </form>
        )}
      </div>
    </>
  );
};

export default KycPage;
