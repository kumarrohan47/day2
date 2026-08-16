'use client';

import { useCallback, useEffect, useState } from 'react';
import { PlatformDisclosure } from '../../components/PlatformDisclosure';
import { ApiError } from '../../lib/api/client';
import { listConsents, recordConsents, withdrawConsent } from '../../lib/api/endpoints';
import type { ConsentPurposeView } from '../../lib/api/types';

type Decision = 'granted' | 'declined' | undefined;

const stateLabel: Record<ConsentPurposeView['currentState'], string> = {
  GRANTED: 'Granted',
  DECLINED: 'Declined',
  WITHDRAWN: 'Withdrawn',
  NOT_ANSWERED: 'Not answered yet',
};

const ConsentsPage = () => {
  const [purposes, setPurposes] = useState<ConsentPurposeView[] | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');

  const reload = useCallback(async () => {
    setError(null);
    try {
      setPurposes(await listConsents('en-IN'));
      setDecisions({});
    } catch (err) {
      setPurposes([]);
      setError(
        err instanceof ApiError && err.status === 401
          ? 'Please sign in first.'
          : 'Could not load consent purposes.',
      );
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const submit = async () => {
    if (!purposes) return;
    setError(null);
    setNotice(null);
    const payload = purposes
      .filter((purpose) => decisions[purpose.code] !== undefined)
      .map((purpose) => ({
        purposeCode: purpose.code,
        textVersion: purpose.textVersion,
        granted: decisions[purpose.code] === 'granted',
      }));
    if (payload.length === 0) {
      setError('Choose at least one decision to submit.');
      return;
    }
    setBusy(true);
    try {
      const result = await recordConsents({ decisions: payload });
      setNotice(`Recorded ${result.recorded} decision${result.recorded === 1 ? '' : 's'}.`);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not record your decisions.');
    } finally {
      setBusy(false);
    }
  };

  const submitWithdrawal = async (purposeCode: string) => {
    if (withdrawReason.trim().length === 0) {
      setError('Please give a short reason for the withdrawal.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await withdrawConsent(purposeCode, withdrawReason.trim());
      setNotice('Consent withdrawn.');
      setWithdrawing(null);
      setWithdrawReason('');
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not withdraw this consent.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Your consents</h1>
      <PlatformDisclosure />
      <p className="hint">
        Each purpose below is decided on its own. Declining an optional purpose does not block
        anything else, and you can withdraw a granted consent at any time.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && <p className="success">{notice}</p>}
      {purposes === null && <p>Loading…</p>}
      {purposes?.map((purpose) => (
        <fieldset key={purpose.code}>
          <legend>
            {purpose.title}
            {purpose.required ? (
              <span className="tag required">Required for the loan journey</span>
            ) : (
              <span className="tag">Optional</span>
            )}
            {purpose.currentState === 'GRANTED' && <span className="tag ok">Granted</span>}
          </legend>
          <p>{purpose.description}</p>
          <p className="consent-body">{purpose.body}</p>
          <p className="hint">
            Data involved: {purpose.dataCategories.join(', ')} · Wording version{' '}
            {purpose.textVersion} · Current state: {stateLabel[purpose.currentState]}
          </p>
          <div className="radio-row" role="radiogroup" aria-label={`Decision for ${purpose.title}`}>
            <label>
              <input
                type="radio"
                name={`decision-${purpose.code}`}
                checked={decisions[purpose.code] === 'granted'}
                onChange={() => setDecisions((d) => ({ ...d, [purpose.code]: 'granted' }))}
              />
              I agree
            </label>
            <label>
              <input
                type="radio"
                name={`decision-${purpose.code}`}
                checked={decisions[purpose.code] === 'declined'}
                onChange={() => setDecisions((d) => ({ ...d, [purpose.code]: 'declined' }))}
              />
              I decline
            </label>
          </div>
          {purpose.currentState === 'GRANTED' &&
            (withdrawing === purpose.code ? (
              <div>
                <label htmlFor={`reason-${purpose.code}`}>Reason for withdrawal</label>
                <input
                  id={`reason-${purpose.code}`}
                  value={withdrawReason}
                  onChange={(event) => setWithdrawReason(event.target.value)}
                  maxLength={500}
                />
                <button type="button" disabled={busy} onClick={() => submitWithdrawal(purpose.code)}>
                  Confirm withdrawal
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    setWithdrawing(null);
                    setWithdrawReason('');
                  }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setWithdrawing(purpose.code)}
              >
                Withdraw this consent
              </button>
            ))}
        </fieldset>
      ))}
      {purposes && purposes.length > 0 && (
        <button type="button" disabled={busy} onClick={submit}>
          Submit my decisions
        </button>
      )}
    </>
  );
};

export default ConsentsPage;
