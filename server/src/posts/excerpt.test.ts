import { describe, expect, it } from 'vitest';
import { makeExcerpt } from './excerpt.ts';

describe('makeExcerpt', () => {
  it('strips Markdown and keeps the words', () => {
    const md = '# Title\n\nSome **bold** and _soft_ text with a [link](https://x.test) and ![pic](a.png).\n\n> quoted\n\n- one\n- two\n\n```js\ncode()\n```\n<b>tag</b>';
    expect(makeExcerpt(md)).toBe('Title Some bold and soft text with a link and pic. quoted one two code() tag');
  });

  it('cuts at 200 characters', () => {
    expect(makeExcerpt('word '.repeat(100))).toHaveLength(199); // 200 then the trailing space is trimmed
    expect(makeExcerpt('x'.repeat(500))).toHaveLength(200);
  });
});
