import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@pevno/contract';
import { io, type Socket } from 'socket.io-client';
import { API_URL } from './api-url';

/** One connection for the whole tab. It opens when somebody needs it. */
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  API_URL,
  { autoConnect: false, transports: ['websocket'] },
);

type Call<Event extends keyof ClientToServerEvents> =
  Parameters<ClientToServerEvents[Event]> extends [
    ...infer Body,
    (answer: infer Answer) => void,
  ]
    ? { body: Body; answer: Answer }
    : never;

/** Sends an event and waits for the answer, but not longer than 5 seconds. */
export function ask<Event extends keyof ClientToServerEvents>(
  event: Event,
  ...body: Call<Event>['body']
): Promise<Call<Event>['answer']> {
  // The library loses the type of the answer when there is a timeout.
  const untyped = socket as unknown as Socket;
  return untyped.timeout(5_000).emitWithAck(event, ...body);
}

let isSeated = false;
const waiting = new Set<() => void>();

/** Whether the server knows who is in this tab: see `useLive`. */
export function setSeated(value: boolean) {
  isSeated = value;
  if (!value) return;
  waiting.forEach((go) => go());
  waiting.clear();
}

function seated(): Promise<void> {
  if (isSeated) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const go = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      waiting.delete(go);
      reject(new Error('No connection'));
    }, 10_000);
    waiting.add(go);
  });
}

/**
 * For events that only a player or a host may send. The library sends what
 * was asked for offline as soon as it connects, before the server knows whose
 * event it is, so these wait until the tab has introduced itself.
 */
export async function askSeated<Event extends keyof ClientToServerEvents>(
  event: Event,
  ...body: Call<Event>['body']
): Promise<Call<Event>['answer']> {
  await seated();
  return ask(event, ...body);
}
