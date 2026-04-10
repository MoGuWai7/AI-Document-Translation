import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  // @google/generative-ai uses Node-only APIs (fs, etc.) — must stay external in Turbopack
  serverExternalPackages: ['@google/generative-ai'],
};

export default nextConfig;
