'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { LenderCard } from '../../components/LenderCard';
import { PlatformDisclosure } from '../../components/PlatformDisclosure';
import { ApiError } from '../../lib/api/client';
import { listProducts, requestQuote } from '../../lib/api/endpoints';
import type { ProductOption, QuoteView } from '../../lib/api/types';

const RUPEE_AMOUNT = /^\d{1,9}(\.\d{1,2})?$/;

const ProductsPage = () => {
  const [products, setProducts] = useState<ProductOption[] | null>(null);
  const [selected, setSelected] = useState<ProductOption | null>(null);
  const [amount, setAmount] = useState('');
  const [tenureMonths, setTenureMonths] = useState('');
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consentNeeded, setConsentNeeded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listProducts()
      .then(setProducts)
      .catch((err) => {
        setProducts([]);
        setError(
          err instanceof ApiError && err.status === 401
            ? 'Please sign in first.'
            : 'Could not load products.',
        );
      });
  }, []);

  const submitQuote = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setError(null);
    setConsentNeeded(false);
    setQuote(null);
    if (!RUPEE_AMOUNT.test(amount)) {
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
      setQuote(
        await requestQuote({
          productVersionId: selected.productVersionId,
          amount,
          tenureMonths: tenure,
        }),
      );
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONSENT_REQUIRED') {
        setConsentNeeded(true);
      } else {
        setError(err instanceof ApiError ? err.message : 'Could not fetch a quote.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Loan products</h1>
      <PlatformDisclosure />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {products === null && <p>Loading…</p>}
      {products !== null && products.length === 0 && !error && (
        <p>No loan products are currently available.</p>
      )}
      {products?.map((product) => (
        <div className="card" key={product.productVersionId}>
          <h2>
            {product.productName} <span className="tag">{product.productCode}</span>
          </h2>
          <LenderCard lender={product.lender} />
          <dl className="figures">
            <dt>Amount range</dt>
            <dd>
              ₹{product.minAmount} – ₹{product.maxAmount}
            </dd>
            <dt>Tenure</dt>
            <dd>
              {product.minTenureMonths}–{product.maxTenureMonths} months
            </dd>
            <dt>Annual rate</dt>
            <dd>
              {product.annualRatePercent}% ({product.interestMethodology.replace(/_/g, ' ').toLowerCase()})
            </dd>
            <dt>Processing fee</dt>
            <dd>
              {product.processingFeePercent}% (+ {product.taxOnFeesPercent}% tax on fees)
            </dd>
            <dt>Cooling-off period</dt>
            <dd>{product.coolingOffDays} days</dd>
          </dl>
          <button
            type="button"
            className={selected?.productVersionId === product.productVersionId ? undefined : 'secondary'}
            onClick={() => {
              setSelected(product);
              setQuote(null);
              setError(null);
              setConsentNeeded(false);
            }}
          >
            {selected?.productVersionId === product.productVersionId
              ? 'Selected'
              : 'Get an indicative quote'}
          </button>
        </div>
      ))}

      {selected && (
        <form className="card" onSubmit={submitQuote}>
          <h2>Quote for {selected.productName}</h2>
          <LenderCard lender={selected.lender} />
          <label htmlFor="amount">Amount (₹)</label>
          <input
            id="amount"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value.trim())}
            placeholder={`${selected.minAmount} – ${selected.maxAmount}`}
          />
          <label htmlFor="tenure">Tenure (months)</label>
          <input
            id="tenure"
            inputMode="numeric"
            value={tenureMonths}
            onChange={(event) => setTenureMonths(event.target.value.trim())}
            placeholder={`${selected.minTenureMonths} – ${selected.maxTenureMonths}`}
          />
          {consentNeeded && (
            <p className="error" role="alert">
              A quote needs your identity-verification consent first. Please grant it on the{' '}
              <Link href="/consents">consents page</Link>, then try again.
            </p>
          )}
          <button type="submit" disabled={busy}>
            Get quote
          </button>
        </form>
      )}

      {quote && (
        <div className="card" aria-label="Quote result">
          <h2>Your indicative quote</h2>
          <LenderCard lender={quote.lender} />
          <p className="hint">
            All figures are computed by the lender&apos;s configured pricing and shown exactly as
            returned. A quote is indicative until an offer is issued.
          </p>
          <dl className="figures">
            <dt>Amount</dt>
            <dd>₹{quote.amount}</dd>
            <dt>Tenure</dt>
            <dd>{quote.tenureMonths} months</dd>
            <dt>Annual rate</dt>
            <dd>{quote.annualRatePercent}%</dd>
            <dt>Monthly EMI</dt>
            <dd>₹{quote.emi}</dd>
            <dt>Processing fee</dt>
            <dd>₹{quote.processingFee}</dd>
            <dt>Tax on fee</dt>
            <dd>₹{quote.taxOnFee}</dd>
            <dt>Net amount disbursed</dt>
            <dd>₹{quote.netDisbursed}</dd>
            <dt>Total interest</dt>
            <dd>₹{quote.totalInterest}</dd>
            <dt>Total cost of credit</dt>
            <dd>₹{quote.totalCostOfCredit}</dd>
            <dt>Total payable</dt>
            <dd>₹{quote.totalPayable}</dd>
            <dt>APR</dt>
            <dd>{quote.aprPercent}%</dd>
            <dt>Cooling-off period</dt>
            <dd>{quote.coolingOffDays} days</dd>
          </dl>
          <h2>Repayment schedule</h2>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Due date</th>
                <th>Principal</th>
                <th>Interest</th>
                <th>Total due</th>
                <th>Balance after</th>
              </tr>
            </thead>
            <tbody>
              {quote.schedule.map((row) => (
                <tr key={row.installmentNumber}>
                  <td>{row.installmentNumber}</td>
                  <td>{row.dueDate}</td>
                  <td>₹{row.principalDue}</td>
                  <td>₹{row.interestDue}</td>
                  <td>₹{row.totalDue}</td>
                  <td>₹{row.closingPrincipal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
};

export default ProductsPage;
