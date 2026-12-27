import type { NextConfig } from 'next';

const siteUrl = process.env.SITE_URL;

const nextConfig: NextConfig = {
  // `npm run dev:phone` opens the site by the computer's network address.
  allowedDevOrigins: siteUrl ? [new URL(siteUrl).hostname] : [],
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
};

export default nextConfig;
