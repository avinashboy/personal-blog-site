import { describe, expect, it } from 'vitest';
import { deleteSummary } from './settingsApi.ts';

const account = (total: number, trashed: number) => ({ username: 'sara', email: 'sara@example.com', posts: { total, trashed } });

describe('deleteSummary', () => {
  it('says how many posts go, and how many of them are in the trash', () => {
    expect(deleteSummary(account(11, 3))).toBe('sara and all 11 posts, including the 3 in the trash, are deleted now. Nobody can bring them back, not even staff.');
    expect(deleteSummary(account(2, 0))).toBe('sara and all 2 posts are deleted now. Nobody can bring them back, not even staff.');
    expect(deleteSummary(account(1, 0))).toBe('sara and its 1 post are deleted now. Nobody can bring them back, not even staff.');
  });

  it('speaks of the account alone when there are no posts', () => {
    expect(deleteSummary(account(0, 0))).toBe('sara is deleted now. Nobody can bring it back, not even staff.');
  });
});
