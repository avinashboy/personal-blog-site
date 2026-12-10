// The excerpt shown in lists: the first 200 characters of the text with Markdown stripped.
export const EXCERPT_LENGTH = 200;

export function makeExcerpt(markdown: string): string {
  const plain = markdown
    .replace(/^ {0,3}(```|~~~).*$/gm, '') // code fence lines (the code inside is kept)
    .replace(/<[^>]*>/g, '') // raw HTML tags
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1') // links and images keep their text
    .replace(/^ {0,3}(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/gm, '') // headings, quotes, list markers
    .replace(/^ {0,3}([-*_]\s*){3,}$/gm, '') // horizontal rules
    .replace(/^\s*\|?[\s:|-]+\|[\s:|-]*$/gm, '') // table divider rows
    .replace(/[*_~`|]/g, '') // emphasis, code and table marks
    .replace(/\s+/g, ' ')
    .trim();
  return [...plain].slice(0, EXCERPT_LENGTH).join('').trimEnd();
}
