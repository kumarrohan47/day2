import type { QuoteView } from '../lib/api/types';

/**
 * Renders a server-computed quote exactly as returned. No figure is computed,
 * rounded or reformatted on the client: the backend is authoritative.
 */
export const QuoteResult = ({ quote }: { quote: QuoteView }) => (
  <section className="card" aria-label="Loan quote">
    <h2>Indicative quote</h2>
    <p className="muted">
      Lender of record: {quote.lender.legalName} ({quote.lender.brandName}),{' '}
      {quote.lender.licenseType} — licence {quote.lender.licenseReference}. All figures are
      computed by the server and shown exactly as returned. This quote is indicative until an
      offer is issued against a completed application.
    </p>
    <dl className="figures">
      <dt>Loan amount (₹)</dt>
      <dd>{quote.amount}</dd>
      <dt>Tenure</dt>
      <dd>{quote.tenureMonths} months</dd>
      <dt>Annual interest rate (%)</dt>
      <dd>{quote.annualRatePercent}</dd>
      <dt>Interest methodology</dt>
      <dd>{quote.interestMethodology}</dd>
      <dt>Monthly EMI (₹)</dt>
      <dd>{quote.emi}</dd>
      <dt>Processing fee (₹)</dt>
      <dd>{quote.processingFee}</dd>
      <dt>Tax on fee (₹)</dt>
      <dd>{quote.taxOnFee}</dd>
      <dt>Fee collection</dt>
      <dd>{quote.feeCollection}</dd>
      <dt>Net amount disbursed (₹)</dt>
      <dd>{quote.netDisbursed}</dd>
      <dt>Total interest (₹)</dt>
      <dd>{quote.totalInterest}</dd>
      <dt>Total cost of credit (₹)</dt>
      <dd>{quote.totalCostOfCredit}</dd>
      <dt>Total payable (₹)</dt>
      <dd>{quote.totalPayable}</dd>
      <dt>APR (%)</dt>
      <dd>{quote.aprPercent}</dd>
      <dt>Cooling-off period</dt>
      <dd>{quote.coolingOffDays} days</dd>
      <dt>Repayment allocation order</dt>
      <dd>{quote.allocationOrder.join(' → ')}</dd>
    </dl>

    <h3>Repayment schedule</h3>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Due date</th>
          <th>Principal (₹)</th>
          <th>Interest (₹)</th>
          <th>Total due (₹)</th>
          <th>Closing principal (₹)</th>
        </tr>
      </thead>
      <tbody>
        {quote.schedule.map((row) => (
          <tr key={row.installmentNumber}>
            <td>{row.installmentNumber}</td>
            <td>{row.dueDate}</td>
            <td>{row.principalDue}</td>
            <td>{row.interestDue}</td>
            <td>{row.totalDue}</td>
            <td>{row.closingPrincipal}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </section>
);
