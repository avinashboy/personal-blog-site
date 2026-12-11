// Slugs: made from a title, and made unique among one writer's posts with -2, -3...
export const SLUG_MAX = 100;
const BASE_MAX = SLUG_MAX - 10; // leaves room for a -N suffix

/** Lowercase letters, numbers and single dashes; accents dropped ("Café au lait!" -> "cafe-au-lait"). Empty when nothing is left. */
export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, BASE_MAX)
    .replace(/^-+|-+$/g, '');
}

/** Suffixes stop here, so finding a free slug is bounded work however many posts share a title. */
export const SUFFIX_MAX = 1000;

/** The part before -N: the base cut to leave room for the suffix, without trailing dashes. */
export function slugStem(base: string): string {
  return base.slice(0, BASE_MAX).replace(/-+$/, '');
}

/** Up to `count` free slugs, in order: `base`, then `stem-2`, `stem-3`... up to `stem-SUFFIX_MAX`. */
export function freeSlugs(base: string, taken: ReadonlySet<string>, count: number): string[] {
  const free = taken.has(base) ? [] : [base];
  const stem = slugStem(base);
  for (let n = 2; n <= SUFFIX_MAX && free.length < count; n++) {
    if (!taken.has(`${stem}-${n}`)) free.push(`${stem}-${n}`);
  }
  return free;
}
