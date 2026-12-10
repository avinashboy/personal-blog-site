// Account rules: sign up. Knows nothing about HTTP, so it can be tested on its own.
import { signUpSchema, fieldErrors, MESSAGES, type FieldErrors } from './validation.ts';
import { hashPassword } from './passwords.ts';
import { createUser, emailExists, isDuplicateKey, toPublicUser, usernameExists, type PublicUser } from '../users/repository.ts';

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
