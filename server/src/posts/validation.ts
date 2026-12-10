// Input rules for saving a post, with one plain message per field.
import { z } from 'zod';
import { SLUG_MAX } from './slug.ts';

export const TITLE_MAX = 200;
export const MARKDOWN_MAX = 100_000;

export const POST_MESSAGES = {
  title: `Use ${TITLE_MAX} characters or fewer for the title.`,
  slug: `Use only lowercase letters, numbers and -, up to ${SLUG_MAX} characters.`,
  markdown: `Use ${MARKDOWN_MAX.toLocaleString('en')} characters or fewer for the text.`,
} as const;

// Unknown keys (status, hidden, userId, ...) are dropped, so a save can't set them.
export const savePostSchema = z.object({
  title: z.string({ error: POST_MESSAGES.title }).max(TITLE_MAX, POST_MESSAGES.title).default(''),
  /** Empty means "make it from the title". */
  slug: z
    .string({ error: POST_MESSAGES.slug })
    .max(SLUG_MAX, POST_MESSAGES.slug)
    .regex(/^[a-z0-9-]*$/, POST_MESSAGES.slug)
    .refine((s) => s === '' || /[a-z0-9]/.test(s), POST_MESSAGES.slug)
    .default(''),
  markdown: z.string({ error: POST_MESSAGES.markdown }).max(MARKDOWN_MAX, POST_MESSAGES.markdown).default(''),
});

export type SavePostInput = z.infer<typeof savePostSchema>;
