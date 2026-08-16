'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { logout } from '../lib/api/endpoints';
import { clearTokens, loadTokens } from '../lib/auth/storage';

export const SiteHeader = () => {
  const router = useRouter();
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setSignedIn(loadTokens() !== null);
  }, [pathname]);

  const onLogout = async () => {
    try {
      await logout();
    } catch {
      // The local session is cleared regardless; the server session expires on its own.
    }
    clearTokens();
    setSignedIn(false);
    router.push('/login');
  };

  return (
    <header className="site-header">
      <div className="inner">
        <strong>Lending platform</strong>
        <nav>
          <Link href="/">Home</Link>
          <Link href="/consents">Consents</Link>
          <Link href="/kyc">KYC</Link>
          <Link href="/products">Products</Link>
        </nav>
        {signedIn ? (
          <button type="button" className="secondary" style={{ margin: 0 }} onClick={onLogout}>
            Sign out
          </button>
        ) : (
          <Link href="/login">Sign in</Link>
        )}
      </div>
    </header>
  );
};
