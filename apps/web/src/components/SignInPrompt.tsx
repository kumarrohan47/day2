import Link from 'next/link';

export const SignInPrompt = ({ purpose }: { purpose: string }) => (
  <div className="card">
    <p>
      Please <Link href="/login">sign in</Link> to {purpose}.
    </p>
  </div>
);
