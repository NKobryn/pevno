import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@pevno/contract';
import { SubscribeMessage } from '@nestjs/websockets';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';

/** Who is on the other end. Set by the server, so it can be trusted. */
export interface Seat {
  code: string;
  /** Null for the host. */
  playerId: string | null;
}
type Data = { seat?: Seat };

export type GameServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  Data
>;
export type GameSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  Data
>;

export const Subscribe = SubscribeMessage<keyof ClientToServerEvents>;

export const gameRoom = (code: string) => `game:${code}`;
export const hostRoom = (code: string) => `host:${code}`;
export const playerRoom = (code: string, id: string) => `player:${code}:${id}`;

/** The code of the game this socket is the host of. */
export const hostedBy = ({ data: { seat } }: GameSocket): string | null =>
  seat?.playerId === null ? seat.code : null;
