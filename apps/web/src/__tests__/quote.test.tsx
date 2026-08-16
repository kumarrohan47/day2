import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductsPage from '../app/products/page';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const jsonResponse = (body: unknown, status = 200): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }) as Response;

const lender = {
  legalName: 'Example Finance Private Limited',
  brandName: 'ExampleFin',
  licenseType: 'NBFC',
  licenseReference: 'N-00.00000',
};

const product = {
  productVersionId: 'f3b9c9a2-5c1e-4f0a-9d3e-2b7a8c6d5e4f',
  productCode: 'PL-DEV',
  productName: 'Personal Loan (Dev)',
  lender,
  minAmount: '10000.00',
  maxAmount: '500000.00',
  minTenureMonths: 3,
  maxTenureMonths: 36,
  annualRatePercent: '18.0000',
  interestMethodology: 'REDUCING_BALANCE',
  processingFeePercent: '2.0000',
  taxOnFeesPercent: '18.0000',
  coolingOffDays: 3,
};

/**
 * Deliberately awkward server figures: the UI must render them verbatim, never
 * reformat, round, or recompute them.
 */
const quote = {
  productVersionId: product.productVersionId,
  lender,
  amount: '50000.00',
  tenureMonths: 12,
  annualRatePercent: '18.0000',
  interestMethodology: 'REDUCING_BALANCE',
  emi: '4584.04',
  processingFee: '1000.00',
  taxOnFee: '180.00',
  netDisbursed: '48820.00',
  totalInterest: '5008.48',
  totalCostOfCredit: '6188.48',
  totalPayable: '55008.48',
  aprPercent: '23.4567',
  feeCollection: 'DEDUCT_FROM_DISBURSEMENT',
  coolingOffDays: 3,
  allocationOrder: ['FEES', 'INTEREST', 'PRINCIPAL'],
  schedule: [
    {
      installmentNumber: 1,
      dueDate: '2026-02-01',
      principalDue: '3834.04',
      interestDue: '750.00',
      totalDue: '4584.04',
      closingPrincipal: '46165.96',
    },
    {
      installmentNumber: 2,
      dueDate: '2026-03-01',
      principalDue: '3891.55',
      interestDue: '692.49',
      totalDue: '4584.04',
      closingPrincipal: '42274.41',
    },
  ],
};

describe('Quote display', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    localStorage.clear();
    fetchMock = jest.fn();
    global.fetch = fetchMock as typeof fetch;
  });

  it('requests a quote with the exact allowed fields and renders server figures verbatim', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse([product]))
      .mockResolvedValueOnce(jsonResponse(quote));
    render(<ProductsPage />);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Get an indicative quote' }),
    );
    await userEvent.type(screen.getByLabelText('Amount (₹)'), '50000.00');
    await userEvent.type(screen.getByLabelText('Tenure (months)'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Get quote' }));

    const result = within(await screen.findByLabelText('Quote result'));

    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe('/api/v1/products/quote');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({
      productVersionId: product.productVersionId,
      amount: '50000.00',
      tenureMonths: 12,
    });

    // Figures exactly as returned by the server, including trailing zeros and
    // full precision — no client-side rounding or recomputation.
    // EMI appears once in the figures and once per schedule installment.
    expect(result.getAllByText('₹4584.04')).toHaveLength(3);
    expect(result.getByText('₹1000.00')).toBeInTheDocument();
    expect(result.getByText('₹180.00')).toBeInTheDocument();
    expect(result.getByText('₹48820.00')).toBeInTheDocument();
    expect(result.getByText('₹5008.48')).toBeInTheDocument();
    expect(result.getByText('₹6188.48')).toBeInTheDocument();
    expect(result.getByText('₹55008.48')).toBeInTheDocument();
    expect(result.getByText('23.4567%')).toBeInTheDocument();
    expect(result.getByText('18.0000%')).toBeInTheDocument();

    // The lender of record is disclosed with the quote.
    expect(result.getByText('Example Finance Private Limited')).toBeInTheDocument();

    // Full schedule rows, verbatim.
    expect(result.getByText('2026-02-01')).toBeInTheDocument();
    expect(result.getByText('₹3834.04')).toBeInTheDocument();
    expect(result.getByText('₹46165.96')).toBeInTheDocument();
    expect(result.getByText('2026-03-01')).toBeInTheDocument();
    expect(result.getByText('₹3891.55')).toBeInTheDocument();
    expect(result.getByText('₹42274.41')).toBeInTheDocument();
  });

  it('points the customer to the consents page when identity consent is missing', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse([product]))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            code: 'CONSENT_REQUIRED',
            message: 'Consent for IDENTITY_VERIFICATION is required before continuing.',
          },
          403,
        ),
      );
    render(<ProductsPage />);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Get an indicative quote' }),
    );
    await userEvent.type(screen.getByLabelText('Amount (₹)'), '50000');
    await userEvent.type(screen.getByLabelText('Tenure (months)'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Get quote' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('identity-verification consent');
    expect(within(alert).getByRole('link', { name: 'consents page' })).toHaveAttribute(
      'href',
      '/consents',
    );
  });
});
