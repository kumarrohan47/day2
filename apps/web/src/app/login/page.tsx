'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { ApiError } from '../../lib/api/client';
import { sendOtp, verifyOtp } from '../../lib/api/endpoints';
import type { OtpPurpose } from '../../lib/api/types';

const INDIAN_MOBILE = /^\+91[6-9]\d{9}$/;
const OTP_CODE = /^\d{6}$/;

const LoginPage = () => {
  const router = useRouter();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState<OtpPurpose>('LOGIN');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submitPhone = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!INDIAN_MOBILE.test(phone)) {
      setError('Enter an Indian mobile number in +91 format, e.g. +919876543210.');
      return;
    }
    setBusy(true);
    try {
      const result = await sendOtp(phone, purpose);
      setInfo(`We sent a 6-digit code. It expires in ${Math.round(result.expiresInSeconds / 60)} minutes.`);
      setStep('code');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send the code. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!OTP_CODE.test(code)) {
      setError('Enter the 6-digit code you received.');
      return;
    }
    setBusy(true);
    try {
      await verifyOtp(phone, code);
      router.push('/consents');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Sign in or register</h1>
      {step === 'phone' ? (
        <form className="card" onSubmit={submitPhone}>
          <label htmlFor="phone">Mobile number</label>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            placeholder="+919876543210"
            value={phone}
            onChange={(event) => setPhone(event.target.value.trim())}
            autoComplete="tel"
          />
          <p className="hint">Indian mobile numbers only, in +91 format.</p>
          <div className="radio-row" role="radiogroup" aria-label="Purpose">
            <label>
              <input
                type="radio"
                name="purpose"
                value="LOGIN"
                checked={purpose === 'LOGIN'}
                onChange={() => setPurpose('LOGIN')}
              />
              I already have an account
            </label>
            <label>
              <input
                type="radio"
                name="purpose"
                value="REGISTRATION"
                checked={purpose === 'REGISTRATION'}
                onChange={() => setPurpose('REGISTRATION')}
              />
              I am new here
            </label>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy}>
            Send code
          </button>
        </form>
      ) : (
        <form className="card" onSubmit={submitCode}>
          {info && <p className="success">{info}</p>}
          <label htmlFor="code">6-digit code</label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            autoComplete="one-time-code"
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy}>
            Verify and sign in
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => {
              setStep('phone');
              setCode('');
              setInfo(null);
              setError(null);
            }}
          >
            Use a different number
          </button>
        </form>
      )}
    </>
  );
};

export default LoginPage;
