/**
 * What the API and the web app say to each other over the WebSocket. Only
 * types live here, so there is nothing to build: change an event, and the
 * compiler points at both sides that have to follow.
 */

/** The browser asks, the server answers. */
export interface ClientToServerEvents {
  /**
   * The server's clock, in milliseconds since 1970. Clocks on phones differ,
   * so every countdown is measured against this one.
   */
  'clock:read': (reply: (serverTime: number) => void) => void;
}

/** The server tells the browser. Game events come with the lobby. */
export type ServerToClientEvents = Record<never, never>;
