/**
 * What the API and the web app say to each other over the WebSocket. Only
 * types live here, so there is nothing to build: change an event, and the
 * compiler points at both sides that have to follow.
 */

export type Result<Value, Failure extends string> =
  ({ ok: true } & Value) | { ok: false; error: Failure };

export interface LobbyPlayer {
  id: string;
  name: string;
  /** False while their phone is asleep or out of network. */
  isOnline: boolean;
}

export type JoinFailure = 'no-game' | 'bad-name' | 'name-taken' | 'full';

/** The browser asks, the server answers. */
export interface ClientToServerEvents {
  /**
   * The server's clock, in milliseconds since 1970. Clocks on phones differ,
   * so every countdown is measured against this one.
   */
  'clock:read': (reply: (serverTime: number) => void) => void;

  /** Opens the host's screen. The key comes from the API, for the owner only. */
  'host:open': (
    game: { code: string; key: string },
    reply: (result: Result<{ players: LobbyPlayer[] }, 'no-game'>) => void,
  ) => void;
  'host:remove': (player: { id: string }, reply: (done: true) => void) => void;
  'host:close': (reply: (done: true) => void) => void;

  /** The key lets the same phone come back after a reload or a lost network. */
  'player:join': (
    player: { code: string; name: string },
    reply: (result: Result<{ name: string; key: string }, JoinFailure>) => void,
  ) => void;
  'player:resume': (
    player: { code: string; key: string },
    reply: (result: Result<{ name: string }, 'no-game' | 'no-player'>) => void,
  ) => void;
  'player:leave': (reply: (done: true) => void) => void;
}

/** The server tells the browser. */
export interface ServerToClientEvents {
  /** To the host: everyone who is in the game now. */
  'lobby:players': (players: LobbyPlayer[]) => void;
  /** To a player whom the host has removed. */
  'player:removed': () => void;
  /** To everyone: the host has closed the game. */
  'game:closed': () => void;
}
