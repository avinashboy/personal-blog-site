// A stand-in email sender for tests and the browser-test API: keeps every email in memory and never calls Resend.
import type { Email, EmailSender } from './sender.ts';

export interface FakeSender extends EmailSender {
  outbox: Email[];
}

export function fakeSender(): FakeSender {
  const outbox: Email[] = [];
  return {
    outbox,
    async send(email) {
      outbox.push(email);
    },
  };
}
