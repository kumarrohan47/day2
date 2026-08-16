'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PlatformDisclosure } from '../components/PlatformDisclosure';
import { loadTokens } from '../lib/auth/storage';

const HomePage = () => {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setSignedIn(loadTokens() !== null);
  }, []);

  return (
    <>
      <h1>Personal-loan journey</h1>
      <PlatformDisclosure />
      <div className="card">
        <h2>Available steps</h2>
        <ol>
          <li>
            <Link href="/login">Sign in / register</Link> with your mobile number and a one-time
            code.
          </li>
          <li>
            <Link href="/consents">Review consents</Link> — each purpose is decided separately, and
            optional purposes can be declined without affecting anything else.
          </li>
          <li>
            <Link href="/kyc">Verify your identity</Link> (PAN and offline Aadhaar).
          </li>
          <li>
            <Link href="/products">Browse products and get a quote</Link> — every figure comes from
            the lender&apos;s configured pricing, computed server-side.
          </li>
        </ol>
        {!signedIn && (
          <p className="hint">You are not signed in. Start with the sign-in step above.</p>
        )}
      </div>
      <p className="hint">
        Applications, offers, e-signing, disbursement and repayments are not yet available.
      </p>
    </>
  );
};

export default HomePage;
