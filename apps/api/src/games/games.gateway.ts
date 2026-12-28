import { Logger } from '@nestjs/common';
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
import { Presence } from './presence.js';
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
  private readonly logger = new Logger(GamesGateway.name);

  @WebSocketServer()
  private readonly server!: GameServer;

  constructor(
    private readonly games: GamesService,
    private readonly play: PlayGateway,
    private readonly presence: Presence,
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
    this.server.to(gameRoom(data.code)).emit('host:here', true);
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
      await this.play.checkWaiting(code);
    }
    return true; // Nest sends no answer for null
  }

  @Subscribe('host:close')
  async close(@ConnectedSocket() socket: GameSocket) {
    const code = hostedBy(socket);
    // After the final the phones keep their maps until the game expires.
    if (code && !(await this.games.isFinished(code))) {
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
      ? {
          ok: true,
          name,
          key: result.key,
          state,
          isHostHere: this.isHostHere(data.code),
        }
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
    const room = playerRoom(data.code, result.player.id);
    if (!this.presence.isHere(this.server, room)) {
      // Perhaps everyone who is here now has already answered. But after a
      // restart of the server all come back at once, so the rest get time.
      this.presence.afterGrace(() => {
        this.play.checkWaiting(data.code).catch(this.warn);
      });
    }
    await this.seatPlayer(socket, data.code, result.player);
    const { id, name } = result.player;
    const state = await this.play.playerState(data.code, id);
    return state
      ? { ok: true, name, state, isHostHere: this.isHostHere(data.code) }
      : { ok: false, error: 'no-game' };
  }

  @Subscribe('player:leave')
  async leave(@ConnectedSocket() socket: GameSocket) {
    const { seat } = socket.data;
    if (seat?.playerId) {
      await this.games.removePlayer(seat.code, seat.playerId);
      await this.standUp(this.server.in(playerRoom(seat.code, seat.playerId)));
      await this.tellHost(seat.code);
      await this.play.checkWaiting(seat.code);
    }
    return true; // Nest sends no answer for null
  }

  /** The player stays in the game: phones fall asleep all the time. */
  async handleDisconnect(socket: GameSocket) {
    const { seat } = socket.data;
    if (!seat) return;
    const { code, playerId } = seat;
    if (playerId === null) {
      this.presence.watch(this.server, hostRoom(code), () =>
        this.server.to(gameRoom(code)).emit('host:here', false),
      );
      return;
    }
    this.presence.watch(this.server, playerRoom(code, playerId), () => {
      this.play.checkWaiting(code).catch(this.warn);
    });
    await this.tellHost(code).catch(this.warn);
  }

  /** Nobody asked for this, so there is nobody to answer if Redis is away. */
  private readonly warn = (error: unknown) =>
    this.logger.warn(`Could not tell who is here: ${String(error)}`);

  private isHostHere(code: string) {
    return this.presence.isHere(this.server, hostRoom(code));
  }

  private async seatPlayer(socket: GameSocket, code: string, { id }: Player) {
    await this.sit(socket, { code, playerId: id });
    await this.tellHost(code);
  }

  /** One tab is in one game at a time. */
  private async sit(socket: GameSocket, seat: Seat) {
    const rooms = [
      gameRoom(seat.code),
      seat.playerId === null
        ? hostRoom(seat.code)
        : playerRoom(seat.code, seat.playerId),
    ];
    // Joining comes first: a phone that only introduces itself again must not
    // be missing for a moment, or its answer would not end the question.
    socket.data.seat = seat;
    await socket.join(rooms);
    for (const room of socket.rooms) {
      if (room !== socket.id && !rooms.includes(room)) await socket.leave(room);
    }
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
    if (!this.presence.isConnected(this.server, hostRoom(code))) return;
    this.server
      .to(hostRoom(code))
      .emit('lobby:players', await this.lobby(code));
  }

  private async lobby(code: string): Promise<LobbyPlayer[]> {
    return (await this.games.listPlayers(code)).map(({ isBot, ...player }) => ({
      ...player,
      isOnline:
        isBot ||
        this.presence.isConnected(this.server, playerRoom(code, player.id)),
    }));
  }
}
