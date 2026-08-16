'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../../lib/api/client';
import type { OtpPurpose } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/auth-context';
import { getInstallationId } from '../../lib/auth/storage';

/** Mirrors SendOtpDto: E.164 restricted to Indian mobile numbers. */
const INDIAN_MOBILE = /^\+91[6-9]\d{9}$/;
const OTP_CODE = /^\d{6}$/;

const LoginPage = () => {
  const router = useRouter();
  const { establishSession } = useAuth();

  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState<OtpPurpose>('LOGIN');
  const [code, setCode] = useState('');
  const [expiresInSeconds, setExpiresInSeconds] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sendOtp = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const trimmed = phone.trim();
    if (!INDIAN_MOBILE.test(trimmed)) {
      setError('Enter an Indian mobile number in +91 format, e.g. +919876543210.');
      return;
    }
    setBusy(true);
    try {
      const response = await api.sendOtp({ phone: trimmed, purpose });
      setExpiresInSeconds(response.expiresInSeconds);
      setStep('code');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send the code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!OTP_CODE.test(code)) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    try {
      const response = await api.verifyOtp({
        phone: phone.trim(),
        code,
        device: { installationId: getInstallationId() },
      });
      establishSession(response);
      router.push('/consents');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1>Sign in or register</h1>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {step === 'phone' && (
        <form className="card" onSubmit={sendOtp}>
          <label htmlFor="phone">Mobile number</label>
          <input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+919876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <fieldset>
            <legend>I want to</legend>
            <div className="choice-row">
              <label>
                <input
                  type="radio"
                  name="purpose"
                  value="LOGIN"
                  checked={purpose === 'LOGIN'}
                  onChange={() => setPurpose('LOGIN')}
                />
                Sign in
              </label>
              <label>
                <input
                  type="radio"
                  name="purpose"
                  value="REGISTRATION"
                  checked={purpose === 'REGISTRATION'}
                  onChange={() => setPurpose('REGISTRATION')}
                />
                Register
              </label>
            </div>
          </fieldset>
          <button type="submit" disabled={busy}>
            Send verification code
          </button>
        </form>
      )}

      {step === 'code' && (
        <form className="card" onSubmit={verifyOtp}>
          <p>
            A 6-digit code was sent to the mobile number you entered
            {expiresInSeconds ? `. It is valid for ${Math.round(expiresInSeconds / 60)} minutes.` : '.'}
          </p>
          <label htmlFor="code">Verification code</label>
          <input
            id="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <button type="submit" disabled={busy}>
            Verify and continue
          </button>
          <button
            type="button"
            className="secondary"
            style={{ marginLeft: 12 }}
            onClick={() => {
              setStep('phone');
              setCode('');
              setError(null);
            }}
          >
            Use a different number
          </button>
        </form>
      )}
    </div>
  );
};

export default LoginPage;
