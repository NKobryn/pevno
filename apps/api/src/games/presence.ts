import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { GameServer } from './seats.js';

/** A blink of the network or a page reload is not leaving. */
export const AWAY_MS = 5_000;

/**
 * Who is here. Open connections are the only truth about it, except that
 * someone who has just disappeared still counts for a few seconds.
 */
@Injectable()
export class Presence implements OnModuleDestroy {
  private readonly leaving = new Map<string, NodeJS.Timeout>();
  private readonly checks = new Set<NodeJS.Timeout>();

  onModuleDestroy() {
    this.leaving.forEach((timer) => clearTimeout(timer));
    this.checks.forEach((timer) => clearTimeout(timer));
  }

  isConnected(server: GameServer, room: string): boolean {
    return server.sockets.adapter.rooms.has(room);
  }

  isHere(server: GameServer, room: string): boolean {
    return this.isConnected(server, room) || this.leaving.has(room);
  }

  /** Calls back if nobody returns to the room in time. */
  watch(server: GameServer, room: string, onGone: () => void): void {
    if (this.isConnected(server, room)) return; // another tab is still open
    clearTimeout(this.leaving.get(room));
    const timer = setTimeout(() => {
      this.leaving.delete(room);
      if (!this.isConnected(server, room)) onGone();
    }, AWAY_MS);
    this.leaving.set(room, timer);
  }

  /** Calls back when everyone else has had time to return too. */
  afterGrace(check: () => void): void {
    const timer = setTimeout(() => {
      this.checks.delete(timer);
      check();
    }, AWAY_MS);
    this.checks.add(timer);
  }
}
