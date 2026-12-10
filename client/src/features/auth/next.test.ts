import { describe, expect, it } from 'vitest';
import { loginPath, safeNext } from './next.ts';

describe('safeNext', () => {
  it.each([
    ['https://evil.example', '/dashboard'],
    ['//evil.example', '/dashboard'],
    ['/\\evil.example', '/dashboard'],
    ['javascript:alert(1)', '/dashboard'],
    ['/\t/evil.example', '/dashboard'],
    ['/\n/evil.example', '/dashboard'],
    ['/\r/evil.example', '/dashboard'],
    ['/\u0000/evil.example', '/dashboard'],
    ['/a\\b', '/dashboard'],
    ['/dashboard?x=1#top', '/dashboard?x=1#top'],
    [null, '/dashboard'],
    ['', '/dashboard'],
    ['/write/new', '/write/new'],
    ['/@sara/my-post?x=1', '/@sara/my-post?x=1'],
  ])('%s goes to %s', (next, expected) => {
    expect(safeNext(next)).toBe(expected);
  });

  // T28: values that make new URL throw must fall back instead of crashing the login page.
  it.each(['//[', '//[::1', '//a b', '//%', '//a:99999'])('%s falls back without throwing', (next) => {
    expect(() => safeNext(next)).not.toThrow();
    expect(safeNext(next)).toBe('/dashboard');
  });

  it('/[ parses as a path on this site, so it is kept and does not throw', () => {
    expect(safeNext('/[')).toBe('/[');
  });
});

describe('loginPath', () => {
  it('keeps slashes readable and escapes the rest', () => {
    expect(loginPath('/dashboard')).toBe('/login?next=/dashboard');
    expect(loginPath('/write/new?a=1&b=2')).toBe('/login?next=/write/new%3Fa%3D1%26b%3D2');
  });
});
