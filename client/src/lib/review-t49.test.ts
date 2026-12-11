// @vitest-environment jsdom
// Security review of hostile input (T49): more Markdown and HTML payloads, and more login ?next= values.
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown.ts';
import { safeNext } from '../features/auth/next.ts';

const payloads = [
  '[x](JAVASCRIPT:alert(1))',
  '[x](javas&#99;ript:alert(1))',
  '[x](<javascript:alert(1)>)',
  '[x](  javascript:alert(1))',
  '[x](java\tscript:alert(1))',
  '<javascript:alert(1)>',
  '[x][r]\n\n[r]: javascript:alert(1)',
  '![x](javascript:alert(1))',
  '![x](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)',
  '[x](data:text/html,<script>alert(1)</script>)',
  '[x](vbscript:msgbox(1))',
  '![a](http://x.example "t\\" onmouseover=\\"alert(1))',
  '<a href="&#106;avascript:alert(1)">x</a>',
  '<a href="java&#x0A;script:alert(1)">x</a>',
  '<svg><a xlink:href="javascript:alert(1)"><text>x</text></a></svg>',
  '<svg><script>alert(1)</script></svg>',
  '<details open ontoggle="alert(1)">x</details>',
  '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
  '<base href="https://evil.example/"><meta http-equiv="refresh" content="0;url=https://evil.example">',
  '<link rel="stylesheet" href="https://evil.example/x.css">',
  '<a href="https://ok.example" target="_blank" formaction="javascript:alert(1)">x</a>',
  '<table><tr><td background="javascript:alert(1)">x</td></tr></table>',
  '<div id="root" name="csrfToken">clobber</div>',
  '```html\n<script>alert(1)</script>\n```',
  '<template><script>alert(1)</script></template>',
];

describe('T49: hostile Markdown', () => {
  it.each(payloads)('leaves nothing that can run in %s', (payload) => {
    const html = renderMarkdown(payload);
    const dom = document.createElement('div');
    dom.innerHTML = html;
    expect(dom.querySelectorAll('script, img, iframe, svg, base, meta, link, template, noscript, style, object, embed, form')).toHaveLength(0);
    for (const el of dom.querySelectorAll('*')) {
      for (const attr of el.attributes) {
        expect(attr.name).not.toMatch(/^on|^target$|^formaction$|^background$|^id$|^name$|^style$/);
        expect(attr.value.replace(/\s/g, '').toLowerCase()).not.toMatch(/^(javascript|vbscript|data):/);
      }
    }
    for (const a of dom.querySelectorAll('a')) expect(a.getAttribute('rel')).toBe('nofollow ugc noopener');
  });
});

describe('T49: login ?next= values (as the page reads them, already decoded once)', () => {
  it.each([
    '//evil.example', '/\\evil.example', '\\\\evil.example', '/\\/evil.example', '///evil.example', ' //evil.example',
    'javascript:alert(1)', '/javascript:alert(1)'.slice(1), 'JaVaScRiPt:alert(1)', 'https:evil.example', 'http://evil.example',
    '/%5Cevil.example'.replace('%5C', '\\'), '\u2215\u2215evil.example', '/\u3002evil.example', '/\uFF0Fevil.example',
    'data:text/html,x', '',
  ])('sends %j to My posts or keeps it on this site', (next) => {
    const out = safeNext(next);
    expect(new URL(out, 'https://plainpost.invalid').origin).toBe('https://plainpost.invalid');
    expect(out.startsWith('/')).toBe(true);
    expect(out.startsWith('//')).toBe(false);
    expect(out).not.toContain('\\');
  });
});
