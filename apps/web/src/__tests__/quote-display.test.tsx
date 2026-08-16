import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductsPage from '../app/products/page';
import { QuoteResult } from '../components/QuoteResult';
import { AuthProvider } from '../lib/auth/auth-context';
import type { ConsentPurposeView, ProductOption, QuoteView } from '../lib/api/types';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const lender = {
  legalName: 'Example NBFC Private Limited',
  brandName: 'ExampleLend',
  licenseType: 'NBFC',
  licenseReference: 'N-00.00000',
};

/**
 * Deliberately awkward server figures: trailing digits and precision the client
 * would destroy if it parsed them as floats or re-rounded them.
 */
const quoteFixture: QuoteView = {
  productVersionId: '3f0a1a90-0000-4000-8000-000000000001',
  lender,
  amount: '50000.10',
  tenureMonths: 12,
  annualRatePercent: '18.5000',
  interestMethodology: 'REDUCING_BALANCE',
  emi: '4587.03',
  processingFee: '1000.01',
  taxOnFee: '180.00',
  netDisbursed: '48820.09',
  totalInterest: '5044.26',
  totalCostOfCredit: '6224.27',
  totalPayable: '55044.36',
  aprPercent: '23.4567',
  feeCollection: 'DEDUCT_FROM_DISBURSEMENT',
  coolingOffDays: 3,
  allocationOrder: ['FEES', 'PENALTIES', 'INTEREST', 'PRINCIPAL'],
  schedule: [
    {
      installmentNumber: 1,
      dueDate: '2026-09-16',
      principalDue: '3816.20',
      interestDue: '770.83',
      totalDue: '4587.03',
      closingPrincipal: '46183.90',
    },
    {
      installmentNumber: 2,
      dueDate: '2026-10-16',
      principalDue: '3875.03',
      interestDue: '712.00',
      totalDue: '4587.03',
      closingPrincipal: '42308.87',
    },
  ],
};

describe('QuoteResult', () => {
  it('renders every server-computed figure verbatim, without client-side math', () => {
    render(<QuoteResult quote={quoteFixture} />);

    const section = screen.getByRole('region', { name: 'Loan quote' });
    for (const figure of [
      quoteFixture.amount,
      quoteFixture.annualRatePercent,
      quoteFixture.emi,
      quoteFixture.processingFee,
      quoteFixture.taxOnFee,
      quoteFixture.netDisbursed,
      quoteFixture.totalInterest,
      quoteFixture.totalCostOfCredit,
      quoteFixture.totalPayable,
      quoteFixture.aprPercent,
    ]) {
      expect(within(section).getAllByText(figure).length).toBeGreaterThan(0);
    }

    // Lender of record is disclosed with the quote.
    expect(section).toHaveTextContent('Example NBFC Private Limited');
    expect(section).toHaveTextContent('N-00.00000');

    // Full schedule rows are rendered exactly as returned.
    for (const row of quoteFixture.schedule) {
      expect(within(section).getAllByText(row.dueDate).length).toBeGreaterThan(0);
      expect(within(section).getAllByText(row.closingPrincipal).length).toBeGreaterThan(0);
    }
  });
});

const productFixture: ProductOption = {
  productVersionId: quoteFixture.productVersionId,
  productCode: 'PL-V1',
  productName: 'Personal loan',
  lender,
  minAmount: '10000.00',
  maxAmount: '200000.00',
  minTenureMonths: 3,
  maxTenureMonths: 24,
  annualRatePercent: '18.5000',
  interestMethodology: 'REDUCING_BALANCE',
  processingFeePercent: '2.0000',
  taxOnFeesPercent: '18.0000',
  coolingOffDays: 3,
};

const identityConsent: ConsentPurposeView = {
  code: 'IDENTITY_VERIFICATION',
  title: 'Identity verification',
  description: 'Verify identity documents.',
  dataCategories: ['KYC'],
  required: true,
  textVersion: 1,
  locale: 'en-IN',
  body: 'Wording',
  currentState: 'GRANTED',
  answeredTextVersion: 1,
};

// jsdom has no Response constructor; a minimal stub covers what the client uses.
const jsonResponse = (body: unknown, status = 200): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

describe('Products quote flow', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(
      'lending.session',
      JSON.stringify({
        accessToken: 'access',
        refreshToken: 'refresh-token-that-is-long-enough',
        refreshExpiresAt: '2026-09-15T00:00:00.000Z',
        userId: 'user-1',
      }),
    );
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('sends the amount as a decimal string and displays the returned quote verbatim', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.endsWith('/products')) return Promise.resolve(jsonResponse([productFixture]));
      if (url.includes('/consents')) return Promise.resolve(jsonResponse([identityConsent]));
      if (url.endsWith('/products/quote')) return Promise.resolve(jsonResponse(quoteFixture));
      return Promise.reject(new Error(`unexpected url ${url}`));
    });

    render(
      <AuthProvider>
        <ProductsPage />
      </AuthProvider>,
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Get a quote' }));
    await userEvent.type(screen.getByLabelText('Amount (₹)'), '50000.10');
    await userEvent.type(screen.getByLabelText('Tenure (months)'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Get server-computed quote' }));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => (url as string).endsWith('/products/quote'))).toBe(
        true,
      ),
    );
    const quoteCall = fetchMock.mock.calls.find(([url]) =>
      (url as string).endsWith('/products/quote'),
    ) as [string, RequestInit];
    const body = JSON.parse(quoteCall[1].body as string) as Record<string, unknown>;
    // The amount crosses the wire as a string, never a JS float.
    expect(body.amount).toBe('50000.10');
    expect(typeof body.amount).toBe('string');
    expect(body.tenureMonths).toBe(12);
    expect(quoteCall[1].headers).toMatchObject({ authorization: 'Bearer access' });

    const section = await screen.findByRole('region', { name: 'Loan quote' });
    expect(within(section).getAllByText('4587.03').length).toBeGreaterThan(0);
    expect(within(section).getAllByText('23.4567').length).toBeGreaterThan(0);
    expect(section).toHaveTextContent('Example NBFC Private Limited');
  });
});
