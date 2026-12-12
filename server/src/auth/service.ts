// Account rules: sign up and log in. Knows nothing about HTTP, so it can be tested on its own.
import { signUpSchema, logInSchema, fieldErrors, MESSAGES, type FieldErrors } from './validation.ts';
import { checkAgainstNothing, hashPassword } from './passwords.ts';
import { checkPasswordWithLock } from './passwordLock.ts';
import {
  createUser, emailExists, findUserByEmail, isDuplicateKey, toPublicUser, usernameExists, type PublicUser,
} from '../users/repository.ts';

export type SignUpResult =
  | { ok: true; user: PublicUser; passwordVersion: number }
  | { ok: false; reason: 'invalid' | 'taken'; fields: FieldErrors };

export async function signUp(input: unknown): Promise<SignUpResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'invalid', fields: fieldErrors(parsed.error) };
  const { username, email, password } = parsed.data;

  const [nameTaken, emailTaken] = await Promise.all([usernameExists(username), emailExists(email)]);
  const taken = takenFields(nameTaken, emailTaken);
  if (taken) return { ok: false, reason: 'taken', fields: taken };

  try {
    const user = await createUser({ username, email, passwordHash: await hashPassword(password) });
    return { ok: true, user: toPublicUser(user), passwordVersion: user.passwordVersion };
  } catch (err) {
    // Two sign-ups racing for the same name or email: the unique index decides.
    const raced = takenFields(isDuplicateKey(err, 'username'), isDuplicateKey(err, 'email'));
    if (raced) return { ok: false, reason: 'taken', fields: raced };
    throw err;
  }
}

function takenFields(username: boolean, email: boolean): FieldErrors | null {
  if (!username && !email) return null;
  return {
    ...(username && { username: MESSAGES.usernameTaken }),
    ...(email && { email: MESSAGES.emailTaken }),
  };
}

export type LogInResult =
  | { ok: true; user: PublicUser; passwordVersion: number }
  | { ok: false; reason: 'wrong' | 'locked' | 'suspended' };

export async function logIn(input: unknown, now = new Date()): Promise<LogInResult> {
  const parsed = logInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'wrong' };
  const user = await findUserByEmail(parsed.data.email);
  if (!user) {
    await checkAgainstNothing(parsed.data.password);
    return { ok: false, reason: 'wrong' };
  }
  const checked = await checkPasswordWithLock(user._id, parsed.data.password, now);
  if (typeof checked === 'string') return { ok: false, reason: checked };
  if (checked.suspended) return { ok: false, reason: 'suspended' };
  return { ok: true, user: toPublicUser(checked), passwordVersion: checked.passwordVersion };
}
