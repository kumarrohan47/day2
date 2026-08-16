'use client';

import Link from 'next/link';
import { useAuth } from '../lib/auth/auth-context';

const HomePage = () => {
  const { ready, isAuthenticated } = useAuth();

  return (
    <div>
      <h1>Personal loan journey</h1>
      <p className="muted">
        This platform is the technology layer only: every loan is originated by the RBI-regulated
        lender of record named on the product. Quotes and pricing are computed by the lender
        platform server and shown to you exactly as returned.
      </p>

      {ready && !isAuthenticated && (
        <div className="card">
          <h2>Get started</h2>
          <p>Sign in or register with your mobile number.</p>
          <Link href="/login">Sign in / Register</Link>
        </div>
      )}

      <div className="card">
        <h2>1. Consents</h2>
        <p className="muted">
          Review each data-use purpose separately and grant or decline it. Optional purposes can be
          declined without affecting your journey, and granted consent can be withdrawn at any time.
        </p>
        <Link href="/consents">Manage consents</Link>
      </div>

      <div className="card">
        <h2>2. KYC</h2>
        <p className="muted">
          Verify your identity with PAN and offline Aadhaar. Document numbers are never shown back
          or stored in plain text.
        </p>
        <Link href="/kyc">Verify identity</Link>
      </div>

      <div className="card">
        <h2>3. Products &amp; quote</h2>
        <p className="muted">
          Browse loan products with the lender of record for each, and get a server-computed
          indicative quote: EMI, fees, taxes, APR and the full repayment schedule.
        </p>
        <Link href="/products">View products</Link>
      </div>
    </div>
  );
};

export default HomePage;
