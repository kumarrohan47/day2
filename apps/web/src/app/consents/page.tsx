'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '../../lib/api/client';
import type { ConsentPurposeView } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/auth-context';
import { SignInPrompt } from '../../components/SignInPrompt';

type Choice = 'GRANT' | 'DECLINE';

const stateLabel: Record<ConsentPurposeView['currentState'], string> = {
  GRANTED: 'Granted',
  DECLINED: 'Declined',
  WITHDRAWN: 'Withdrawn',
  NOT_ANSWERED: 'Not answered',
};

const ConsentsPage = () => {
  const { ready, isAuthenticated } = useAuth();
  const [purposes, setPurposes] = useState<ConsentPurposeView[] | null>(null);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPurposes(await api.listConsents('en-IN'));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load consents.');
    }
  }, []);

  useEffect(() => {
    if (ready && isAuthenticated) void load();
  }, [ready, isAuthenticated, load]);

  const submit = async () => {
    if (!purposes) return;
    setError(null);
    setNotice(null);
    const decisions = purposes
      .filter((p) => choices[p.code] !== undefined)
      .map((p) => ({
        purposeCode: p.code,
        textVersion: p.textVersion,
        granted: choices[p.code] === 'GRANT',
      }));
    if (decisions.length === 0) {
      setError('Choose grant or decline for at least one purpose first.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.recordConsents({ decisions }, 'en-IN');
      setNotice(`Recorded ${result.recorded} decision${result.recorded === 1 ? '' : 's'}.`);
      setChoices({});
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not record your decisions.');
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async (purposeCode: string) => {
    const reason = withdrawReason.trim();
    if (reason.length < 1 || reason.length > 500) {
      setError('Give a short reason (1–500 characters) for the withdrawal.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.withdrawConsent({ purposeCode, reason });
      setNotice('Consent withdrawn.');
      setWithdrawing(null);
      setWithdrawReason('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not withdraw this consent.');
    } finally {
      setBusy(false);
    }
  };

  if (!ready) return null;
  if (!isAuthenticated) return <SignInPrompt purpose="manage your consents" />;

  return (
    <div>
      <h1>Consents</h1>
      <p className="muted">
        Each purpose below is decided on its own. Declining an optional purpose does not block your
        journey, and you can withdraw a granted consent at any time.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p className="success">{notice}</p>}
      {purposes === null && !error && <p className="muted">Loading…</p>}

      {purposes?.map((purpose) => (
        <section key={purpose.code} className="card" aria-label={purpose.title}>
          <h2>
            {purpose.title}
            {purpose.required ? (
              <span className="badge required">Required for the loan journey</span>
            ) : (
              <span className="badge">Optional</span>
            )}
            <span className={`badge state-${purpose.currentState}`}>
              {stateLabel[purpose.currentState]}
            </span>
          </h2>
          <p className="muted">{purpose.description}</p>
          <p className="muted">Data used: {purpose.dataCategories.join(', ')}</p>
          <div className="consent-body">{purpose.body}</div>
          <p className="muted">
            Wording version {purpose.textVersion} ({purpose.locale})
          </p>

          <div className="choice-row" role="radiogroup" aria-label={`Decision for ${purpose.title}`}>
            <label>
              <input
                type="radio"
                name={`choice-${purpose.code}`}
                checked={choices[purpose.code] === 'GRANT'}
                onChange={() => setChoices((c) => ({ ...c, [purpose.code]: 'GRANT' }))}
              />
              Grant
            </label>
            <label>
              <input
                type="radio"
                name={`choice-${purpose.code}`}
                checked={choices[purpose.code] === 'DECLINE'}
                onChange={() => setChoices((c) => ({ ...c, [purpose.code]: 'DECLINE' }))}
              />
              Decline
            </label>
          </div>

          {purpose.currentState === 'GRANTED' &&
            (withdrawing === purpose.code ? (
              <div>
                <label htmlFor={`reason-${purpose.code}`}>Reason for withdrawal</label>
                <textarea
                  id={`reason-${purpose.code}`}
                  maxLength={500}
                  value={withdrawReason}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                />
                <div>
                  <button type="button" disabled={busy} onClick={() => withdraw(purpose.code)}>
                    Confirm withdrawal
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    style={{ marginLeft: 12 }}
                    onClick={() => {
                      setWithdrawing(null);
                      setWithdrawReason('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setWithdrawing(purpose.code);
                  setWithdrawReason('');
                }}
              >
                Withdraw this consent
              </button>
            ))}
        </section>
      ))}

      {purposes && purposes.length > 0 && (
        <button type="button" disabled={busy} onClick={submit}>
          Save my decisions
        </button>
      )}
    </div>
  );
};

export default ConsentsPage;
