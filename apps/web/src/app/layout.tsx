import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteHeader } from '../components/SiteHeader';
import './globals.css';

export const metadata: Metadata = {
  title: 'Lending platform',
  description:
    'Customer journey for a digital personal-loan platform. Loans are originated by an RBI-regulated lender of record; this site is the technology platform.',
};

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang="en">
    <body>
      <SiteHeader />
      <main>{children}</main>
    </body>
  </html>
);

export default RootLayout;
