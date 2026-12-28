import { Logger, type OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { z } from 'zod';
import { botAnswer, botDelay } from './bots.js';
import { PlayService } from './play.service.js';
import { ResultsService } from '../results/results.service.js';
import { Presence } from './presence.js';
import { reportOf } from './report.js';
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

  private readonly botTimers = new Set<NodeJS.Timeout>();

  @WebSocketServer()
  private readonly server!: GameServer;

  constructor(
    private readonly play: PlayService,
    private readonly presence: Presence,
    private readonly results: ResultsService,
  ) {}

  onModuleDestroy() {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.botTimers.forEach((timer) => clearTimeout(timer));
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

  @Subscribe('player:next')
  async nextAlone(
    @ConnectedSocket() socket: GameSocket,
    @MessageBody() body: unknown,
  ) {
    const { seat } = socket.data;
    const { data } = turnBody.safeParse(body);
    const snapshot = seat?.playerId && (await this.play.getSnapshot(seat.code));
    if (data && snapshot && snapshot.isDemo) await this.move(seat.code, data);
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
    if (result.ok) await this.checkWaiting(code);
    return result;
  }

  /** What the host has to see right now. */
  async hostState(code: string) {
    const snapshot = await this.enter(code);
    return snapshot && hostView(snapshot);
  }

  async playerState(code: string, id: string) {
    const snapshot = await this.enter(code);
    return snapshot && playerView(snapshot, id);
  }

  stopTimer(code: string) {
    clearTimeout(this.timers.get(code));
    this.timers.delete(code);
  }

  /** After a restart of the server the first who returns starts the timer. */
  private async enter(code: string) {
    const snapshot = await this.play.getSnapshot(code);
    if (snapshot?.turn.phase === 'question' && !this.timers.has(code)) {
      this.startTimer(code, snapshot.turn);
    }
    return snapshot;
  }

  private async move(code: string, from: Pick<Turn, 'phase' | 'index'>) {
    const turn = await this.play.next(code, from);
    if (!turn) return; // somebody was faster
    this.stopTimer(code);
    if (turn.phase === 'question') this.startTimer(code, turn);
    await this.tellEveryone(code);
    if (turn.phase === 'finished') await this.save(code);
  }

  /** Only the one who moved the game gets here, so it is saved once. */
  private async save(code: string) {
    const snapshot = await this.play.getSnapshot(code);
    if (!snapshot || snapshot.isDemo || snapshot.players.length === 0) return;
    const { ownerId, title } = snapshot;
    await this.results
      .save(ownerId, title, reportOf(snapshot))
      .catch((error: unknown) =>
        // Everyone already sees the result, so the game is not spoiled.
        this.logger.error(`Could not save a game: ${String(error)}`),
      );
  }

  private startTimer(code: string, turn: Turn) {
    const timer = setTimeout(
      () => {
        this.move(code, turn).catch((error: unknown) => {
          this.logger.error(`Could not end a question: ${String(error)}`);
          // Redis may be back in a moment.
          if (this.timers.get(code) === timer) this.startTimer(code, turn);
        });
      },
      Math.max(0, turn.endsAt - Date.now()) + GRACE_MS,
    );
    this.timers.set(code, timer);
    this.askBots(code, turn.index).catch((error: unknown) =>
      // People can play without them.
      this.logger.warn(`Bots are silent: ${String(error)}`),
    );
  }

  private async askBots(code: string, index: number) {
    const snapshot = await this.play.getSnapshot(code);
    if (!snapshot) return;
    const question = snapshot.questions[index];
    for (const { id, isBot } of snapshot.players) {
      if (!isBot) continue;
      const timer = setTimeout(() => {
        this.botTimers.delete(timer);
        this.play
          .answer(code, id, index, botAnswer(question))
          .then(({ ok }) => (ok ? this.checkWaiting(code) : undefined))
          .catch((error: unknown) =>
            this.logger.warn(`A bot could not answer: ${String(error)}`),
          );
      }, botDelay(question));
      this.botTimers.add(timer);
    }
  }

  /** Ends the question early if everyone who is here has answered. */
  async checkWaiting(code: string) {
    const snapshot = await this.play.getSnapshot(code);
    if (snapshot?.turn.phase !== 'question') return;
    const { turn, players, answerOf } = snapshot;
    const here = players.filter(
      ({ id, isBot }) =>
        isBot || this.presence.isHere(this.server, playerRoom(code, id)),
    );
    // If everyone has disappeared, the timer gives them time to return.
    if (here.length > 0 && here.every(({ id }) => answerOf(turn.index, id))) {
      await this.move(code, turn);
    } else {
      this.server.to(hostRoom(code)).emit('host:state', hostView(snapshot));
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
}
