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
