import 'server-only';
import { API_URL } from './api-url';

const TIMEOUT_MS = 8_000;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    path: string,
  ) {
    super(`API ${status}: ${path}`);
    this.name = 'ApiError';
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** A file is sent as it is, anything else as JSON. */
  body?: unknown;
  /** The session token of the signed-in user. */
  token?: string;
}

/** Calls the API from the server, so the session token never reaches the page. */
export async function api<T>(
  path: string,
  { method = 'GET', body, token }: Options = {},
): Promise<T> {
  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: {
      accept: 'application/json',
      ...(body !== undefined && {
        'content-type': body instanceof Blob ? body.type : 'application/json',
      }),
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body:
      body === undefined || body instanceof Blob ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new ApiError(response.status, path);
  }
  // 204 has no body.
  return (response.status === 204 ? undefined : await response.json()) as T;
}
