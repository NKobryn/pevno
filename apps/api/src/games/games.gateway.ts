import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { LobbyPlayer } from '@pevno/contract';
import { z } from 'zod';
import { codeSchema } from './games.controller.js';
import { GamesService, type Player } from './games.service.js';
import { PlayGateway } from './play.gateway.js';
import {
  gameRoom,
  type GameServer,
  type GameSocket,
  hostedBy,
  hostRoom,
  playerRoom,
  type Seat,
  Subscribe,
} from './seats.js';

const withKey = z.object({ code: codeSchema, key: z.string().max(200) });
const joinBody = z.object({ code: codeSchema, name: z.string().max(200) });
const playerBody = z.object({ id: z.string().max(50) });

/** The lobby: who is in the game, live on the host's screen. */
@WebSocketGateway()
export class GamesGateway implements OnGatewayDisconnect<GameSocket> {
  @WebSocketServer()
  private readonly server!: GameServer;

  constructor(
    private readonly games: GamesService,
    private readonly play: PlayGateway,
  ) {}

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
    const [players, state] = await Promise.all([
      this.lobby(data.code),
      this.play.hostState(data.code),
    ]);
    return state
      ? { ok: true, players, state }
      : { ok: false, error: 'no-game' };
  }

  @Subscribe('host:remove')
  async remove(
    @ConnectedSocket() socket: GameSocket,
    @MessageBody() body: unknown,
  ) {
    const code = hostedBy(socket);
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
    const code = hostedBy(socket);
    if (code) {
      this.play.stopTimer(code);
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
    const { id, name } = result.player;
    const state = await this.play.playerState(data.code, id);
    return state
      ? { ok: true, name, key: result.key, state }
      : { ok: false, error: 'no-game' };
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
    const { id, name } = result.player;
    const state = await this.play.playerState(data.code, id);
    return state ? { ok: true, name, state } : { ok: false, error: 'no-game' };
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
