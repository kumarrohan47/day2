/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Linting runs through the repository-wide `npm run lint` (root ESLint config).
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
