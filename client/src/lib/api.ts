// Calls the API with the session cookie and, for changes, the CSRF token. Failures become ApiError with a plain message.
export type FieldErrors = Partial<Record<string, string>>;

export class ApiError extends Error {
  readonly status: number;
  readonly fields: FieldErrors;
  readonly code: string;
  constructor(status: number, message: string, fields: FieldErrors = {}, code = '') {
    super(message);
    this.status = status;
    this.fields = fields;
    this.code = code;
  }
}

export const NETWORK_ERROR = "Couldn't reach Plainpost. Check your connection and try again.";
export const GENERIC_ERROR = 'Something went wrong. Please try again.';

type Options = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown };

let csrfToken: string | null = null;
let sessionRequest: Promise<unknown> | null = null;

/** Forget the token, e.g. after logging out. */
export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const method = options.method ?? 'GET';
  if (path === '/auth/session' && method === 'GET') {
    // One session request at a time: two in parallel would start two sessions, and the token and cookie would disagree.
    sessionRequest ??= send(path, options).finally(() => (sessionRequest = null));
    return sessionRequest as Promise<T>;
  }
  if (method !== 'GET' && !csrfToken) await api('/auth/session');
  try {
    return await send<T>(path, options);
  } catch (err) {
    // The session behind our token has ended (logged out elsewhere, expired): get the current token and try once more.
    if (!(err instanceof ApiError && err.status === 403 && err.code === 'csrf')) throw err;
    await api('/auth/session');
    return send<T>(path, options);
  }
}

async function send<T>(path: string, options: Options): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  // Session responses carry the current CSRF token.
  if (typeof data.csrfToken === 'string') csrfToken = data.csrfToken;
  if (!res.ok) throw new ApiError(res.status, typeof data.error === 'string' ? data.error : GENERIC_ERROR, data.fields ?? {}, typeof data.code === 'string' ? data.code : '');
  return data as T;
}
