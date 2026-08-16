import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Header } from '../components/Header';
import { AuthProvider } from '../lib/auth/auth-context';
import './globals.css';

export const metadata: Metadata = {
  title: 'Lending platform',
  description:
    'Technology platform for a digital personal-loan journey. Loans are originated by an RBI-regulated lender of record.',
};

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang="en">
    <body>
      <AuthProvider>
        <Header />
        <main>{children}</main>
      </AuthProvider>
    </body>
  </html>
);

export default RootLayout;
