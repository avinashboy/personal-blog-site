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

/** The first of `base`, `base-2`, `base-3`... that `isTaken` says is free. */
export async function uniqueSlug(base: string, isTaken: (slug: string) => Promise<boolean>): Promise<string> {
  if (!(await isTaken(base))) return base;
  const stem = base.slice(0, BASE_MAX).replace(/-+$/, '');
  for (let n = 2; ; n++) {
    const candidate = `${stem}-${n}`;
    if (!(await isTaken(candidate))) return candidate;
  }
}
