import { ask } from './socket';

let offset = 0;

/** Learns how far this device's clock is from the server's. */
export async function syncClock(): Promise<void> {
  const sent = Date.now();
  const serverTime = await ask('clock:read');
  // The server answered about halfway between the question and the answer.
  offset = serverTime - (sent + Date.now()) / 2;
}

export const serverNow = () => Date.now() + offset;
