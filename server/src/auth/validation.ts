// Input rules for account forms, with one plain message per field.
import { z } from 'zod';

export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  'admin', 'administrator', 'api', 'staff', 'support', 'help', 'root', 'system', 'login', 'logout',
  'signup', 'dashboard', 'write', 'settings', 'forgot-password', 'reset-password',
]);

export const MESSAGES = {
  usernameLength: 'Use 3 to 30 characters.',
  usernameChars: 'Use only lowercase letters, numbers, - and _.',
  usernameReserved: 'This username is reserved. Choose another one.',
  usernameTaken: 'This username is taken',
  email: 'Enter an email address like name@example.com.',
  emailTaken: 'This email already has an account. Log in or reset your password.',
  passwordLength: 'Use 8 to 72 characters.',
  passwordBytes: 'That password is too long. Use fewer or simpler characters.',
} as const;

const text = (message: string) => z.string({ error: message });

export const username = text(MESSAGES.usernameLength)
  .min(3, MESSAGES.usernameLength)
  .max(30, MESSAGES.usernameLength)
  .regex(/^[a-z0-9_-]+$/, MESSAGES.usernameChars)
  .refine((u) => !RESERVED_USERNAMES.has(u), MESSAGES.usernameReserved);

export const email = text(MESSAGES.email)
  .trim()
  .toLowerCase()
  .max(254, MESSAGES.email)
  .pipe(z.email({ error: MESSAGES.email }));

// bcrypt ignores anything past 72 bytes, hence the upper limit; letters like é take 2 or more bytes each.
export const MAX_PASSWORD_BYTES = 72;
export const password = text(MESSAGES.passwordLength)
  .min(8, MESSAGES.passwordLength)
  .max(72, MESSAGES.passwordLength)
  .refine((p) => Buffer.byteLength(p, 'utf8') <= MAX_PASSWORD_BYTES, MESSAGES.passwordBytes);

// Unknown keys (role, suspended, ...) are dropped, so a request can't set them.
export const signUpSchema = z.object({ username, email, password });

// Login only checks shape and size: the rules above apply when the password is made.
export const logInSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().max(200),
});

export type FieldErrors = Partial<Record<string, string>>;

/** The first problem for each field, keyed by field name. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    out[key] ??= issue.message;
  }
  return out;
}
