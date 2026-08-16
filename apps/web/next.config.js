/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Linting is run by the workspace `lint` script with the repo-wide ESLint
  // toolchain; `next build` must not require a separate eslint-config-next.
  eslint: { ignoreDuringBuilds: true },
  async rewrites() {
    // Same-origin proxy for local development so the browser is not blocked by
    // CORS: when NEXT_PUBLIC_API_BASE_URL is unset the client calls /api/v1/*
    // on this origin and the dev server forwards to the API.
    const target = process.env.API_PROXY_TARGET ?? 'http://localhost:3000';
    return [{ source: '/api/:path*', destination: `${target}/api/:path*` }];
  },
};

module.exports = nextConfig;
