// Account rules: sign up and log in. Knows nothing about HTTP, so it can be tested on its own.
import { signUpSchema, logInSchema, fieldErrors, MESSAGES, type FieldErrors } from './validation.ts';
import { checkAgainstNothing, checkPassword, hashPassword } from './passwords.ts';
import { CLEARED, failedLoginUpdate, isLocked, notLockedAt } from './lockout.ts';
import {
  createUser, emailExists, findUserByEmail, isDuplicateKey, setLoginCountersIf, toPublicUser, updateLoginCounters,
  usernameExists, type PublicUser,
} from '../users/repository.ts';

export type SignUpResult =
  | { ok: true; user: PublicUser }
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
    return { ok: true, user: toPublicUser(user) };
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

export type LogInResult = { ok: true; user: PublicUser } | { ok: false; reason: 'wrong' | 'locked' | 'suspended' };

export async function logIn(input: unknown, now = new Date()): Promise<LogInResult> {
  const parsed = logInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'wrong' };
  const user = await findUserByEmail(parsed.data.email);
  if (!user) {
    await checkAgainstNothing(parsed.data.password);
    return { ok: false, reason: 'wrong' };
  }
  if (isLocked(user, now)) return { ok: false, reason: 'locked' };
  if (!(await checkPassword(parsed.data.password, user.passwordHash))) {
    await updateLoginCounters(user._id, failedLoginUpdate(now));
    return { ok: false, reason: 'wrong' };
  }
  if (user.suspended) return { ok: false, reason: 'suspended' };
  // Re-checks the lock in the same write: guesses still in flight may have locked the account since it was read.
  if (!(await setLoginCountersIf(user._id, notLockedAt(now), CLEARED))) return { ok: false, reason: 'locked' };
  return { ok: true, user: toPublicUser(user) };
}
