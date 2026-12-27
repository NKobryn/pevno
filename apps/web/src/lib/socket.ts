import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@pevno/contract';
import { io, type Socket } from 'socket.io-client';

/** One connection for the whole tab. It opens when somebody needs it. */
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4200',
  { autoConnect: false, transports: ['websocket'] },
);
