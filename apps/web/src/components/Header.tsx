'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../lib/auth/auth-context';

export const Header = () => {
  const { ready, isAuthenticated, logout } = useAuth();
  const router = useRouter();

  const onLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <header>
      <div className="site-header">
        <div className="bar">
          <Link className="brand" href="/">
            Lending platform
          </Link>
          <nav>
            <Link href="/consents">Consents</Link>
            <Link href="/kyc">KYC</Link>
            <Link href="/products">Products</Link>
          </nav>
          <span style={{ marginLeft: 'auto' }}>
            {ready && isAuthenticated ? (
              <button type="button" className="secondary" style={{ margin: 0 }} onClick={onLogout}>
                Sign out
              </button>
            ) : ready ? (
              <Link href="/login">Sign in</Link>
            ) : null}
          </span>
        </div>
      </div>
      <div className="disclosure">
        <div className="bar">
          This is a technology platform, not a lender. Loans are originated by an RBI-regulated
          lender — the lender of record is shown with every product and quote.
        </div>
      </div>
    </header>
  );
};
