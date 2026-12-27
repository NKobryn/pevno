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
