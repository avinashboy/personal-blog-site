// Password hashing with bcrypt (salted, slow on purpose). Plain passwords are never stored or logged.
import bcrypt from 'bcryptjs';

const COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function checkPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// A real hash of a throwaway value, so checking a password for an unknown email costs the same time as a known one.
const DUMMY_HASH = bcrypt.hashSync('no account has this password', COST);

export function checkAgainstNothing(plain: string): Promise<boolean> {
  return bcrypt.compare(plain, DUMMY_HASH);
}
