import { describe, expect, it } from 'vitest';
import { afterSave, freshDoc, inputOf, isDirty, openedDoc, publishBlock, withSlug, withTitle } from './editorDoc.ts';
import type { OwnPost } from '../posts/postsApi.ts';

const post = (over: Partial<OwnPost> = {}): OwnPost => ({
  id: 'a1', title: 'Hello world', slug: 'hello-world-2', markdown: 'text', excerpt: 'text', status: 'draft', hidden: false,
  createdAt: '2026-12-10T10:00:00.000Z', updatedAt: '2026-12-10T10:00:00.000Z', firstPublishedAt: null, ...over,
});

describe('editor document', () => {
  it('makes the slug from the title until the writer edits the slug', () => {
    let doc = withTitle(freshDoc('new'), 'My First Post');
    expect(doc.slug).toBe('my-first-post');
    doc = withSlug(doc, 'mine');
    expect(withTitle(doc, 'Changed').slug).toBe('mine');
  });

  it('counts typing as a change, but not a made-up slug alone', () => {
    const fresh = freshDoc('new');
    expect(isDirty(fresh)).toBe(false);
    expect(isDirty(withTitle(fresh, 'x'))).toBe(true);
    expect(isDirty({ ...fresh, markdown: 'x' })).toBe(true);
    expect(isDirty(withSlug(fresh, 'own'))).toBe(true);
  });

  it('is clean after a save and takes the slug the server gave', () => {
    const doc = withTitle(freshDoc('new'), 'Hello world');
    const sent = inputOf(doc);
    const saved = afterSave(doc, sent, post({ markdown: '' }));
    expect(saved.slug).toBe('hello-world-2');
    expect(saved.saved?.id).toBe('a1');
    expect(isDirty(saved)).toBe(false);
  });

  it('keeps a slug typed while the save was on its way', () => {
    const doc = withTitle(freshDoc('new'), 'Hello world');
    const sent = inputOf(doc);
    const typed = withSlug(doc, 'typed-meanwhile');
    expect(afterSave(typed, sent, post()).slug).toBe('typed-meanwhile');
  });

  it('keeps following the title for a reopened draft whose slug came from it, but not for a custom one', () => {
    expect(openedDoc('a1', post()).slugAuto).toBe(true);
    expect(openedDoc('a1', post({ slug: 'custom' })).slugAuto).toBe(false);
    expect(openedDoc('a1', post({ status: 'published' })).slugAuto).toBe(false);
  });
});

describe('publishing rules', () => {
  it('needs a title and some text to publish', () => {
    expect(publishBlock({ title: '', markdown: 'text' })).toBe('Add a title to publish');
    expect(publishBlock({ title: 'Hi', markdown: ' \n ' })).toBe('Add some text to publish');
    expect(publishBlock({ title: 'Hi', markdown: 'text' })).toBeNull();
  });

  it('stops the slug following the title once the post is published', () => {
    const doc = withTitle(freshDoc('new'), 'Hello world');
    const published = afterSave(doc, inputOf(doc), post({ status: 'published', slug: 'hello-world' }));
    expect(withTitle(published, 'A new title').slug).toBe('hello-world');
  });
});
