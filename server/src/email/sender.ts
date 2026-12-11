// Sends email through Resend's HTTP API: each try gives up after 10 seconds, a 5xx is retried up to 3 times with growing waits.
export interface Email {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSender {
  send(email: Email): Promise<void>;
}

export class EmailError extends Error {}

const RESEND_URL = 'https://api.resend.com/emails';
export const TIMEOUT_MS = 10_000;
export const RETRIES = 3;
const FIRST_WAIT_MS = 500;

interface Options {
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function resendSender(apiKey: string, from: string, opts: Options = {}): EmailSender {
  const { fetch: doFetch = fetch, sleep = wait, timeoutMs = TIMEOUT_MS } = opts;
  return {
    async send(email) {
      for (let attempt = 0; ; attempt++) {
        let res: Response;
        try {
          res = await doFetch(RESEND_URL, {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from, to: [email.to], subject: email.subject, text: email.text }),
            signal: AbortSignal.timeout(timeoutMs),
          });
        } catch (err) {
          // A hang is abandoned, not retried: three more 10-second waits would leave the request open for 40 seconds.
          if (err instanceof Error && err.name === 'TimeoutError') throw new EmailError(`Email service did not answer in ${timeoutMs} ms`);
          if (attempt >= RETRIES) throw new EmailError(`Email service unreachable: ${err instanceof Error ? err.message : String(err)}`);
          await sleep(FIRST_WAIT_MS * 2 ** attempt);
          continue;
        }
        if (res.ok) return;
        // 4xx (bad key, bad address) can never succeed, so it is not retried.
        if (res.status < 500 || attempt >= RETRIES) throw new EmailError(`Email service refused the email: HTTP ${res.status}`);
        await sleep(FIRST_WAIT_MS * 2 ** attempt);
      }
    },
  };
}
