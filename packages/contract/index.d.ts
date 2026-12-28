import type { Outcome, StakeId } from './stakes.js';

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

/** What a question looks like while the right answer is still a secret. */
export interface OpenQuestion {
  text: string;
  options: string[];
  seconds: number;
  imageId: string | null;
}

export interface Answer {
  /** Index of the chosen option. */
  option: number;
  stake: StakeId;
}

export interface Standing {
  id: string;
  name: string;
  points: number;
  /** Equal points share a place: 1, 2, 2, 4. */
  place: number;
}

/** One question for the whole group. */
export interface QuestionReport {
  text: string;
  /** The right answer in words. */
  right: string;
  /** How many players landed in each square of the map. */
  outcomes: Record<Outcome, number>;
  silent: number;
}

/** What is left after a game. Saved in the database as it is. */
export interface GameReport {
  standings: Standing[];
  questions: QuestionReport[];
  /** How often each stake was right: do they know when they know? */
  stakes: Record<StakeId, { right: number; total: number }>;
}

/** One question for the player who has answered it. */
export interface ReviewedQuestion {
  text: string;
  right: string;
  explanation: string;
  /** Null if there was no answer. */
  mine: { option: string; stake: StakeId; outcome: Outcome } | null;
}

/** A finished game in the host's list. */
export interface ResultSummary {
  id: string;
  title: string;
  playerCount: number;
  finishedAt: string;
}

interface Round {
  /** From 0. */
  index: number;
  total: number;
  question: OpenQuestion;
}
interface Revealed extends Round {
  phase: 'reveal';
  right: number;
  explanation: string;
}
interface Running extends Round {
  phase: 'question';
  /** By the server's clock. */
  endsAt: number;
}

/**
 * Every message carries the whole screen, not a change to it. A phone that has
 * missed something is right again after the next message.
 */
export type HostState =
  | { phase: 'lobby' }
  | (Running & { answered: number })
  | (Revealed & {
      /** For every option: how many players chose it with each stake. */
      votes: Record<StakeId, number>[];
      standings: Standing[];
    })
  | ({ phase: 'finished' } & GameReport);

export interface MyScore {
  points: number;
  place: number;
  players: number;
}

export type PlayerState =
  | { phase: 'lobby' }
  | (Running & { mine: Answer | null })
  | (Revealed & {
      mine: Answer | null;
      isRight: boolean;
      gained: number;
      score: MyScore;
    })
  | { phase: 'finished'; score: MyScore; review: ReviewedQuestion[] };

export type Phase = HostState['phase'];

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
    reply: (
      result: Result<{ players: LobbyPlayer[]; state: HostState }, 'no-game'>,
    ) => void,
  ) => void;
  'host:remove': (player: { id: string }, reply: (done: true) => void) => void;
  /**
   * Starts the game, shows the answer or opens the next question. Names the
   * screen the host sees, so a double click cannot skip a question.
   */
  'host:next': (
    from: { phase: Phase; index: number },
    reply: (done: true) => void,
  ) => void;
  'host:close': (reply: (done: true) => void) => void;

  /** The key lets the same phone come back after a reload or a lost network. */
  'player:join': (
    player: { code: string; name: string },
    reply: (
      result: Result<
        { name: string; key: string; state: PlayerState; isHostHere: boolean },
        JoinFailure
      >,
    ) => void,
  ) => void;
  'player:resume': (
    player: { code: string; key: string },
    reply: (
      result: Result<
        { name: string; state: PlayerState; isHostHere: boolean },
        'no-game' | 'no-player'
      >,
    ) => void,
  ) => void;
  /**
   * One answer to a question, for good. Asked again, the server returns the
   * answer it has, so a phone that missed the reply can simply repeat.
   */
  'player:answer': (
    answer: Answer & { index: number },
    reply: (result: Result<{ mine: Answer }, 'too-late'>) => void,
  ) => void;
  /** Like `host:next`, for a game with bots: there the player is alone. */
  'player:next': (
    from: { phase: Phase; index: number },
    reply: (done: true) => void,
  ) => void;
  'player:leave': (reply: (done: true) => void) => void;
}

/** The server tells the browser. */
export interface ServerToClientEvents {
  /** To the host: everyone who is in the game now. */
  'lobby:players': (players: LobbyPlayer[]) => void;
  'host:state': (state: HostState) => void;
  'player:state': (state: PlayerState) => void;
  /** To everyone: the host's screen has disappeared or come back. */
  'host:here': (isHere: boolean) => void;
  /** To a player whom the host has removed. */
  'player:removed': () => void;
  /** To everyone: the host has closed the game. */
  'game:closed': () => void;
}
