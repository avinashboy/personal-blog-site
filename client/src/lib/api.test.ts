import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, NETWORK_ERROR, setCsrfToken } from './api.ts';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => {
  vi.unstubAllGlobals();
  setCsrfToken(null);
});

describe('api', () => {
  it('sends the CSRF token with changes, fetching a session first if it has none', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json(200, { user: null, csrfToken: 'tok' }))
      .mockResolvedValueOnce(json(201, { ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await api('/auth/signup', { method: 'POST', body: { a: 1 } })).toEqual({ ok: true });
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/auth/session');
    expect(fetchMock.mock.calls[1]![1].headers).toEqual({ 'Content-Type': 'application/json', 'X-CSRF-Token': 'tok' });
  });

  it('shares one in-flight session request', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => json(200, { user: null, csrfToken: 'tok' }));
    vi.stubGlobal('fetch', fetchMock);
    await Promise.all([api('/auth/session'), api('/auth/session')]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('turns an error response into ApiError with the message and field errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(409, { error: 'Check the fields', fields: { username: 'This username is taken' } })));
    const err = await api('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 409, message: 'Check the fields', fields: { username: 'This username is taken' } });
  });

  it('fetches the current token and tries once more when the server says the token is stale', async () => {
    setCsrfToken('old');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json(403, { error: 'Your session has expired.', code: 'csrf' }))
      .mockResolvedValueOnce(json(200, { user: null, csrfToken: 'new' }))
      .mockResolvedValueOnce(json(401, { error: 'Log in first' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(api('/posts', { method: 'POST', body: {} })).rejects.toMatchObject({ status: 401 });
    expect(fetchMock.mock.calls[1]![0]).toBe('/api/auth/session');
    expect(fetchMock.mock.calls[2]![1].headers['X-CSRF-Token']).toBe('new');
  });

  it('does not retry a 403 that is not about the token', async () => {
    setCsrfToken('tok');
    const fetchMock = vi.fn().mockResolvedValue(json(403, { error: 'Not allowed' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(api('/posts/1', { method: 'DELETE' })).rejects.toMatchObject({ status: 403, message: 'Not allowed' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('gives a plain message when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api('/x')).rejects.toMatchObject({ status: 0, message: NETWORK_ERROR });
  });
});
