import 'server-only';

const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

/** Where people open the site: services and QR codes lead to this address. */
const SITE_URL =
  process.env.SITE_URL ??
  (vercelHost ? `https://${vercelHost}` : 'http://localhost:3200');

export const siteUrl = (path: string) => new URL(path, SITE_URL);
