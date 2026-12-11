// Turns a post's Markdown into safe HTML for the editor preview and the post page (marked, then DOMPurify).
import { Marked, Renderer, type Tokens } from 'marked';
import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
  'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 'del', 'code', 'pre', 'blockquote',
  'ul', 'ol', 'li', 'a', 'div', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
];
const ALLOWED_ATTR = ['href', 'title', 'align', 'class', 'start'];
export const LINK_REL = 'nofollow ugc noopener';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Every link that survives cleaning gets the same rel, whatever the writer typed; classes are kept only where
// the renderer itself adds them, so typed HTML can't borrow the app's own styles.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') node.setAttribute('rel', LINK_REL);
  const cls = node.getAttribute('class');
  if (cls !== null && !(node.tagName === 'DIV' && cls === 'table-wrap') && !(node.tagName === 'CODE' && /^language-[\w-]+$/.test(cls))) {
    node.removeAttribute('class');
  }
  // Code blocks and tables scroll sideways inside themselves, so keyboard users must be able to reach them.
  if (node.tagName === 'PRE' || node.getAttribute('class') === 'table-wrap') node.setAttribute('tabindex', '0');
});

function markedFor(headingOffset: number) {
  return new Marked({
    gfm: true,
    breaks: true,
    renderer: {
      // Text-only site: an image becomes a link to it, labelled with its alt text.
      image({ href, title, text }: Tokens.Image) {
        const label = escapeHtml(text || href);
        return `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ''}>${label}</a>`;
      },
      heading({ tokens, depth }: Tokens.Heading) {
        const level = Math.min(6, depth + headingOffset);
        return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
      },
      table(token: Tokens.Table) {
        return `<div class="table-wrap">${Renderer.prototype.table.call(this, token)}</div>`;
      },
    },
  });
}

/** headingOffset pushes headings down a level (the preview's title is an h2, so "## x" becomes an h3 there). */
export function renderMarkdown(markdown: string, headingOffset = 0): string {
  const html = markedFor(headingOffset).parse(markdown, { async: false });
  return DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false });
}
