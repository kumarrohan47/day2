'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, api } from '../../lib/api/client';
import type { ProductOption, QuoteView } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/auth-context';
import { QuoteResult } from '../../components/QuoteResult';
import { SignInPrompt } from '../../components/SignInPrompt';

/** Mirrors QuoteRequestDto: rupees with at most two decimal places. */
const RUPEE_AMOUNT = /^\d{1,9}(\.\d{1,2})?$/;

const ProductsPage = () => {
  const { ready, isAuthenticated } = useAuth();
  const [products, setProducts] = useState<ProductOption[] | null>(null);
  const [identityConsentGranted, setIdentityConsentGranted] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<ProductOption | null>(null);
  const [amount, setAmount] = useState('');
  const [tenureMonths, setTenureMonths] = useState('');
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready || !isAuthenticated) return;
    void (async () => {
      try {
        const [list, consents] = await Promise.all([api.listProducts(), api.listConsents('en-IN')]);
        setProducts(list);
        setIdentityConsentGranted(
          consents.some((c) => c.code === 'IDENTITY_VERIFICATION' && c.currentState === 'GRANTED'),
        );
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Could not load products.');
      }
    })();
  }, [ready, isAuthenticated]);

  const requestQuote = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setError(null);
    setQuote(null);
    const trimmedAmount = amount.trim();
    if (!RUPEE_AMOUNT.test(trimmedAmount)) {
      setError('Enter the amount in rupees with at most two decimal places, e.g. 50000 or 50000.50.');
      return;
    }
    const tenure = Number(tenureMonths);
    if (!Number.isInteger(tenure) || tenure < 1 || tenure > 120) {
      setError('Tenure must be a whole number of months between 1 and 120.');
      return;
    }
    setBusy(true);
    try {
      // amount is sent as a decimal string, never a JS number.
      const result = await api.requestQuote({
        productVersionId: selected.productVersionId,
        amount: trimmedAmount,
        tenureMonths: tenure,
      });
      setQuote(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not compute a quote.');
    } finally {
      setBusy(false);
    }
  };

  if (!ready) return null;
  if (!isAuthenticated) return <SignInPrompt purpose="view products and quotes" />;

  return (
    <div>
      <h1>Loan products</h1>
      <p className="muted">
        Every product is originated by the RBI-regulated lender of record shown on it. This
        platform is the technology layer only.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {products === null && !error && <p className="muted">Loading…</p>}
      {products?.length === 0 && (
        <p className="card muted">No loan products are currently offered.</p>
      )}

      {products?.map((product) => (
        <section key={product.productVersionId} className="card" aria-label={product.productName}>
          <h2>{product.productName}</h2>
          <p className="muted">
            Lender of record: {product.lender.legalName} ({product.lender.brandName}),{' '}
            {product.lender.licenseType} — licence {product.lender.licenseReference}
          </p>
          <dl className="figures">
            <dt>Amount range (₹)</dt>
            <dd>
              {product.minAmount} – {product.maxAmount}
            </dd>
            <dt>Tenure</dt>
            <dd>
              {product.minTenureMonths} – {product.maxTenureMonths} months
            </dd>
            <dt>Annual interest rate (%)</dt>
            <dd>{product.annualRatePercent}</dd>
            <dt>Interest methodology</dt>
            <dd>{product.interestMethodology}</dd>
            <dt>Processing fee (%)</dt>
            <dd>{product.processingFeePercent}</dd>
            <dt>Tax on fees (%)</dt>
            <dd>{product.taxOnFeesPercent}</dd>
            <dt>Cooling-off period</dt>
            <dd>{product.coolingOffDays} days</dd>
          </dl>
          <button
            type="button"
            onClick={() => {
              setSelected(product);
              setQuote(null);
              setError(null);
            }}
          >
            Get a quote
          </button>
        </section>
      ))}

      {selected && (
        <section className="card" aria-label="Quote request">
          <h2>Quote for {selected.productName}</h2>
          {identityConsentGranted === false && (
            <p className="error">
              A quote requires the identity-verification consent to be granted first.{' '}
              <Link href="/consents">Review your consents</Link> and grant IDENTITY_VERIFICATION to
              continue.
            </p>
          )}
          <form onSubmit={requestQuote}>
            <label htmlFor="amount">Amount (₹)</label>
            <input
              id="amount"
              type="text"
              inputMode="decimal"
              placeholder={`${selected.minAmount} – ${selected.maxAmount}`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <label htmlFor="tenure">Tenure (months)</label>
            <input
              id="tenure"
              type="number"
              min={selected.minTenureMonths}
              max={selected.maxTenureMonths}
              step={1}
              placeholder={`${selected.minTenureMonths} – ${selected.maxTenureMonths}`}
              value={tenureMonths}
              onChange={(e) => setTenureMonths(e.target.value)}
            />
            <button type="submit" disabled={busy || identityConsentGranted === false}>
              Get server-computed quote
            </button>
          </form>
        </section>
      )}

      {quote && <QuoteResult quote={quote} />}
    </div>
  );
};

export default ProductsPage;
