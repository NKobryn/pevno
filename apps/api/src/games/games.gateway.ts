import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type {
  ClientToServerEvents,
  LobbyPlayer,
  ServerToClientEvents,
} from '@pevno/contract';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import { z } from 'zod';
import { codeSchema } from './games.controller.js';
import { GamesService, type Player } from './games.service.js';

/** Who is on the other end. Set by the server, so it can be trusted. */
interface Seat {
  code: string;
  /** Null for the host. */
  playerId: string | null;
}
type Data = { seat?: Seat };
type GameServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  Data
>;
type GameSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  Data
>;

const Subscribe = SubscribeMessage<keyof ClientToServerEvents>;

const withKey = z.object({ code: codeSchema, key: z.string().max(200) });
const joinBody = z.object({ code: codeSchema, name: z.string().max(200) });
const playerBody = z.object({ id: z.string().max(50) });

const gameRoom = (code: string) => `game:${code}`;
const hostRoom = (code: string) => `host:${code}`;
const playerRoom = (code: string, id: string) => `player:${code}:${id}`;

/** The lobby: who is in the game, live on the host's screen. */
@WebSocketGateway()
export class GamesGateway implements OnGatewayDisconnect<GameSocket> {
  @WebSocketServer()
  private readonly server!: GameServer;

  constructor(private readonly games: GamesService) {}

  @Subscribe('host:open')
  async open(
    @ConnectedSocket() socket: GameSocket,
    @MessageBody() body: unknown,
  ) {
    const { data } = withKey.safeParse(body);
    if (!data || !(await this.games.isHost(data.code, data.key))) {
      return { ok: false, error: 'no-game' };
    }
    await this.sit(socket, { code: data.code, playerId: null });
    return { ok: true, players: await this.lobby(data.code) };
  }

  @Subscribe('host:remove')
  async remove(
    @ConnectedSocket() socket: GameSocket,
    @MessageBody() body: unknown,
  ) {
    const code = this.hostedBy(socket);
    const { data } = playerBody.safeParse(body);
    if (code && data) {
      await this.games.removePlayer(code, data.id);
      const phones = this.server.in(playerRoom(code, data.id));
      phones.emit('player:removed');
      await this.standUp(phones);
      await this.tellHost(code);
    }
    return true; // Nest sends no answer for null
  }

  @Subscribe('host:close')
  async close(@ConnectedSocket() socket: GameSocket) {
    const code = this.hostedBy(socket);
    if (code) {
      await this.games.close(code);
      const everyone = this.server.in(gameRoom(code));
      everyone.emit('game:closed');
      await this.standUp(everyone);
    }
    return true; // Nest sends no answer for null
  }

  @Subscribe('player:join')
  async join(
    @ConnectedSocket() socket: GameSocket,
    @MessageBody() body: unknown,
  ) {
    const { data } = joinBody.safeParse(body);
    if (!data) return { ok: false, error: 'bad-name' };
    const result = await this.games.join(data.code, data.name);
    if (!result.ok) return result;
    await this.seatPlayer(socket, data.code, result.player);
    return { ok: true, name: result.player.name, key: result.key };
  }

  @Subscribe('player:resume')
  async resume(
    @ConnectedSocket() socket: GameSocket,
    @MessageBody() body: unknown,
  ) {
    const { data } = withKey.safeParse(body);
    if (!data) return { ok: false, error: 'no-game' };
    const result = await this.games.resume(data.code, data.key);
    if (!result.ok) return result;
    await this.seatPlayer(socket, data.code, result.player);
    return { ok: true, name: result.player.name };
  }

  @Subscribe('player:leave')
  async leave(@ConnectedSocket() socket: GameSocket) {
    const { seat } = socket.data;
    if (seat?.playerId) {
      await this.games.removePlayer(seat.code, seat.playerId);
      await this.standUp(this.server.in(playerRoom(seat.code, seat.playerId)));
      await this.tellHost(seat.code);
    }
    return true; // Nest sends no answer for null
  }

  /** The player stays in the game: phones fall asleep all the time. */
  async handleDisconnect(socket: GameSocket) {
    const { seat } = socket.data;
    if (seat?.playerId) await this.tellHost(seat.code);
  }

  private hostedBy({ data: { seat } }: GameSocket): string | null {
    return seat?.playerId === null ? seat.code : null;
  }

  private async seatPlayer(socket: GameSocket, code: string, { id }: Player) {
    await this.sit(socket, { code, playerId: id });
    await this.tellHost(code);
  }

  /** One tab is in one game at a time. */
  private async sit(socket: GameSocket, seat: Seat) {
    for (const room of socket.rooms) {
      if (room !== socket.id) await socket.leave(room);
    }
    socket.data.seat = seat;
    await socket.join([
      gameRoom(seat.code),
      seat.playerId === null
        ? hostRoom(seat.code)
        : playerRoom(seat.code, seat.playerId),
    ]);
  }

  private async standUp(group: ReturnType<GameServer['in']>) {
    for (const socket of await group.fetchSockets()) {
      socket.data.seat = undefined;
      for (const room of socket.rooms) {
        if (room !== socket.id) socket.leave(room);
      }
    }
  }

  private async tellHost(code: string) {
    this.server
      .to(hostRoom(code))
      .emit('lobby:players', await this.lobby(code));
  }

  /** "Online" is not stored: open connections are the only truth about it. */
  private async lobby(code: string): Promise<LobbyPlayer[]> {
    const { rooms } = this.server.sockets.adapter;
    return (await this.games.listPlayers(code)).map((player) => ({
      ...player,
      isOnline: rooms.has(playerRoom(code, player.id)),
    }));
  }
}
