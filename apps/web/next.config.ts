import type { NextConfig } from 'next';

// Without it the public site would quietly look for the API on localhost.
if (process.env.VERCEL && !process.env.NEXT_PUBLIC_API_URL) {
  throw new Error('Set NEXT_PUBLIC_API_URL to the address of the API');
}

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
