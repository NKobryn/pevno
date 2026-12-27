import { Logger, type OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { z } from 'zod';
import { PlayService } from './play.service.js';
import {
  type GameServer,
  type GameSocket,
  hostedBy,
  hostRoom,
  playerRoom,
  Subscribe,
} from './seats.js';
import { hostView, playerView, standingsOf, type Turn } from './views.js';

/** An answer sent in the last moment still has to travel here. */
const GRACE_MS = 500;

const turnBody = z.object({
  phase: z.enum(['lobby', 'question', 'reveal', 'finished']),
  index: z.int().min(0),
});
const answerBody = z.object({
  index: z.int().min(0),
  option: z.int().min(0),
  stake: z.enum(['guess', 'think', 'sure']),
});

/** The game itself: questions, answers and whose turn it is. */
@WebSocketGateway()
export class PlayGateway implements OnModuleDestroy {
  private readonly logger = new Logger(PlayGateway.name);
  /** One per game. The end time is in Redis, so a lost timer can be set anew. */
  private readonly timers = new Map<string, NodeJS.Timeout>();

  @WebSocketServer()
  private readonly server!: GameServer;

  constructor(private readonly play: PlayService) {}

  onModuleDestroy() {
    this.timers.forEach((timer) => clearTimeout(timer));
  }

  @Subscribe('host:next')
  async next(
    @ConnectedSocket() socket: GameSocket,
    @MessageBody() body: unknown,
  ) {
    const code = hostedBy(socket);
    const { data } = turnBody.safeParse(body);
    if (code && data) await this.move(code, data);
    return true;
  }

  @Subscribe('player:answer')
  async answer(
    @ConnectedSocket() socket: GameSocket,
    @MessageBody() body: unknown,
  ) {
    const { seat } = socket.data;
    const { data } = answerBody.safeParse(body);
    const snapshot = seat && (await this.play.getSnapshot(seat.code));
    if (
      !seat?.playerId ||
      !data ||
      !snapshot?.questions[data.index]?.options[data.option]
    ) {
      return { ok: false, error: 'too-late' };
    }
    const { code, playerId } = seat;
    const result = await this.play.answer(code, playerId, data.index, data);
    if (result.ok) await this.afterAnswer(code);
    return result;
  }

  /** What the host has to see right now. */
  async hostState(code: string) {
    const snapshot = await this.play.getSnapshot(code);
    if (!snapshot) return null;
    // After a restart of the server nobody else would end the question.
    if (snapshot.turn.phase === 'question' && !this.timers.has(code)) {
      this.startTimer(code, snapshot.turn);
    }
    return hostView(snapshot);
  }

  async playerState(code: string, id: string) {
    const snapshot = await this.play.getSnapshot(code);
    return snapshot && playerView(snapshot, id);
  }

  stopTimer(code: string) {
    clearTimeout(this.timers.get(code));
    this.timers.delete(code);
  }

  private async move(code: string, from: Pick<Turn, 'phase' | 'index'>) {
    const turn = await this.play.next(code, from);
    if (!turn) return; // somebody was faster
    this.stopTimer(code);
    if (turn.phase === 'question') this.startTimer(code, turn);
    await this.tellEveryone(code);
  }

  private startTimer(code: string, turn: Turn) {
    const timer = setTimeout(
      () => {
        this.move(code, turn).catch((error: unknown) =>
          // The host still has the button that shows the answer.
          this.logger.error(`Could not end a question: ${String(error)}`),
        );
      },
      Math.max(0, turn.endsAt - Date.now()) + GRACE_MS,
    );
    this.timers.set(code, timer);
  }

  /** Nobody has to wait for the timer when everyone has answered. */
  private async afterAnswer(code: string) {
    const snapshot = await this.play.getSnapshot(code);
    if (snapshot?.turn.phase !== 'question') return;
    const { turn, players, answerOf } = snapshot;
    const isWaiting = players.some(
      ({ id }) => this.isOnline(code, id) && !answerOf(turn.index, id),
    );
    if (isWaiting) {
      this.server.to(hostRoom(code)).emit('host:state', hostView(snapshot));
    } else {
      await this.move(code, turn);
    }
  }

  private async tellEveryone(code: string) {
    const snapshot = await this.play.getSnapshot(code);
    if (!snapshot) return;
    this.server.to(hostRoom(code)).emit('host:state', hostView(snapshot));
    const standings = standingsOf(snapshot);
    for (const { id } of snapshot.players) {
      this.server
        .to(playerRoom(code, id))
        .emit('player:state', playerView(snapshot, id, standings));
    }
  }

  private isOnline(code: string, id: string) {
    return this.server.sockets.adapter.rooms.has(playerRoom(code, id));
  }
}
