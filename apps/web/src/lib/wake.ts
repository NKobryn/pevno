import { API_URL } from './api-url';

/** Free hosting puts the API to sleep; the first request wakes it up. */
export async function isAwake(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/api/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Resolves to false if the server does not answer for two minutes. */
export async function waitUntilAwake(): Promise<boolean> {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (await isAwake()) return true;
    await pause(2_000);
  }
  return false;
}
