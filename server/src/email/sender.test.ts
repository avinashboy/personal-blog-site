import { describe, expect, it, vi } from 'vitest';
import { EmailError, resendSender, RETRIES } from './sender.ts';

const email = { to: 'sara@example.com', subject: 'Hi', text: 'Hello' };
const reply = (status: number) => new Response('{}', { status });
const noSleep = vi.fn(async () => undefined);

describe('resendSender', () => {
  it('sends once with the key and the sender address', async () => {
    const fetch = vi.fn(async () => reply(200));
    await resendSender('re_test', 'Plainpost <a@b.c>', { fetch, sleep: noSleep }).send(email);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test');
    expect(JSON.parse(String(init.body))).toMatchObject({ from: 'Plainpost <a@b.c>', to: ['sara@example.com'] });
  });

  it('retries a 5xx up to 3 times with growing waits, then gives up with a clear error', async () => {
    const fetch = vi.fn(async () => reply(503));
    const sleep = vi.fn(async () => undefined);
    await expect(resendSender('k', 'f', { fetch, sleep }).send(email)).rejects.toThrow('HTTP 503');
    expect(fetch).toHaveBeenCalledTimes(1 + RETRIES);
    expect(sleep.mock.calls.map((c) => (c as unknown[])[0])).toEqual([500, 1000, 2000]);
  });

  it('succeeds when a brief 5xx clears up', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(reply(500)).mockResolvedValueOnce(reply(200));
    await resendSender('k', 'f', { fetch, sleep: noSleep }).send(email);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 4xx', async () => {
    const fetch = vi.fn(async () => reply(422));
    await expect(resendSender('k', 'f', { fetch, sleep: noSleep }).send(email)).rejects.toBeInstanceOf(EmailError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('abandons a service that hangs once the time limit passes', async () => {
    // Never answers; only the abort signal ends the call.
    const fetch = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_, reject) => {
      init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
    }));
    const started = Date.now();
    await expect(resendSender('k', 'f', { fetch, sleep: noSleep, timeoutMs: 50 }).send(email)).rejects.toThrow('did not answer in 50 ms');
    expect(Date.now() - started).toBeLessThan(2000);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('uses a 10-second limit by default', async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => reply(200));
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    await resendSender('k', 'f', { fetch, sleep: noSleep }).send(email);
    expect(timeout).toHaveBeenCalledWith(10_000);
    timeout.mockRestore();
  });
});
