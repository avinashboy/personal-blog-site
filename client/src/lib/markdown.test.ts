// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown.ts';

const fixture = `# Big
## What changed

A paragraph with **bold**, *em*, ~~gone~~ and \`code\`.
Second line.

- one
- two

1. first
2. second

> A quote

\`\`\`js
const x = 1 < 2;
\`\`\`

| Name | Count |
|------|------:|
| a    | 1     |

[a link](https://example.com/page)
`;

const domOf = (html: string) => {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div;
};

describe('renderMarkdown', () => {
  it('renders every GitHub-flavoured feature the plan lists', () => {
    const dom = domOf(renderMarkdown(fixture));
    expect(dom.querySelector('h1')?.textContent).toBe('Big');
    expect(dom.querySelector('h2')?.textContent).toBe('What changed');
    expect(dom.querySelector('p strong')?.textContent).toBe('bold');
    expect(dom.querySelector('p em')?.textContent).toBe('em');
    expect(dom.querySelector('p del')?.textContent).toBe('gone');
    expect(dom.querySelector('p br')).not.toBeNull();
    expect(dom.querySelectorAll('ul li')).toHaveLength(2);
    expect(dom.querySelectorAll('ol li')).toHaveLength(2);
    expect(dom.querySelector('blockquote')?.textContent?.trim()).toBe('A quote');
    expect(dom.querySelector('pre code.language-js')?.textContent).toBe('const x = 1 < 2;\n');
    expect(dom.querySelector('div.table-wrap table th')?.textContent).toBe('Name');
    expect(dom.querySelector('td[align="right"]')?.textContent).toBe('1');
    // Both scroll sideways inside themselves, so they take keyboard focus.
    expect(dom.querySelector('pre')?.getAttribute('tabindex')).toBe('0');
    expect(dom.querySelector('div.table-wrap')?.getAttribute('tabindex')).toBe('0');
    expect(dom.querySelector('a')?.getAttribute('href')).toBe('https://example.com/page');
  });

  it('pushes headings down by the offset, never past h6', () => {
    const dom = domOf(renderMarkdown('## Two\n\n###### Six', 1));
    expect(dom.querySelector('h3')?.textContent).toBe('Two');
    expect(dom.querySelector('h6')?.textContent).toBe('Six');
    expect(dom.querySelector('h7, h2')).toBeNull();
  });

  it('shows an image as a link labelled with its text', () => {
    const html = renderMarkdown('![cat](https://example.com/cat.jpg)');
    expect(html).not.toContain('<img');
    const a = domOf(html).querySelector('a');
    expect(a?.textContent).toBe('cat');
    expect(a?.getAttribute('href')).toBe('https://example.com/cat.jpg');
  });

  it('labels an image without text with its address, and escapes the label', () => {
    expect(domOf(renderMarkdown('![](https://example.com/a.png)')).querySelector('a')?.textContent).toBe('https://example.com/a.png');
    const html = renderMarkdown('![<b>x</b>](https://example.com/a.png)');
    expect(html).not.toContain('<b>');
  });

  it('gives every link rel="nofollow ugc noopener", including typed HTML links', () => {
    const dom = domOf(renderMarkdown('[a](https://a.example) <a href="https://b.example" rel="opener">b</a> ![c](https://c.example/c.png) <https://d.example>'));
    const links = [...dom.querySelectorAll('a')];
    expect(links).toHaveLength(4);
    for (const a of links) expect(a.getAttribute('rel')).toBe('nofollow ugc noopener');
  });

  const payloads = [
    '<script>alert(1)</script>',
    '<img src=x onerror="alert(1)">',
    '[click](javascript:alert(1))',
    '<a href="javascript:alert(1)">x</a>',
    '<a href="JaVaScRiPt:alert(1)">x</a>',
    '<iframe src="https://evil.example"></iframe>',
    '<svg onload="alert(1)"><circle /></svg>',
    '<p onclick="alert(1)" style="color:red">hi</p>',
    '<object data="x"></object><embed src="x">',
    '<form action="https://evil.example"><input name="p"></form>',
    '<math><mi xlink:href="javascript:alert(1)">x</mi></math>',
    '<a href="data:text/html,<script>alert(1)</script>">x</a>',
    '<style>body{display:none}</style>',
    '<div class="btn btn-primary">fake button</div>',
  ];

  it.each(payloads)('strips the unsafe parts of %s', (payload) => {
    const html = renderMarkdown(payload).toLowerCase();
    for (const bad of ['<script', '<img', '<iframe', '<svg', '<object', '<embed', '<form', '<input', '<math', '<style', 'javascript:', 'data:', 'onerror', 'onload', 'onclick', 'style=', 'btn']) {
      expect(html).not.toContain(bad);
    }
  });

  it('keeps the text of a script tag out of the page but shows inline text around it', () => {
    const dom = domOf(renderMarkdown('Hello <script>alert(1)</script> world'));
    expect(dom.textContent).toContain('Hello');
    expect(dom.textContent).not.toContain('alert');
  });
});
