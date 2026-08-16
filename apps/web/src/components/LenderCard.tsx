import type { LenderView } from '../lib/api/types';

/** The regulated lender of record, shown wherever product or quote data appears. */
export const LenderCard = ({ lender }: { lender: LenderView }) => (
  <p className="hint">
    Lender of record: <strong>{lender.legalName}</strong> ({lender.brandName}) —{' '}
    {lender.licenseType}, licence {lender.licenseReference}
  </p>
);
