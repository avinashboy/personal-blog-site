// HTTP routes for a writer's own posts. Every route needs a login and only ever reaches the writer's own posts.
import { Router } from 'express';
import { requireUser } from '../auth/requireUser.ts';
import { logger } from '../lib/logger.ts';
import { pageFrom } from './validation.ts';
import { getOwnPost, listOwn, listTrash, publishPost, restorePost, savePost, trashPost, unpublishPost, type SaveResult } from './service.ts';

export const postsRouter = Router();
postsRouter.use('/posts', requireUser);

const NOT_FOUND = { error: 'Not found' };
export const SLUG_BUSY = 'No free address for this post. Choose a different slug, or try again.';

function sendSave(res: import('express').Response, result: SaveResult, created: boolean, error = 'Check the fields marked below.') {
  if (!result.ok) {
    if (result.reason === 'not-found') res.status(404).json(NOT_FOUND);
    else if (result.reason === 'slug-busy') res.status(409).json({ error: SLUG_BUSY, fields: { slug: SLUG_BUSY } });
    else res.status(400).json({ error, fields: result.fields });
    return;
  }
  res.status(created ? 201 : 200).json({ post: result.post });
}

postsRouter.get('/posts/mine', async (req, res) => {
  const page = pageFrom(req.query, res);
  if (page !== null) res.json(await listOwn(req.user!.id, page));
});

postsRouter.get('/posts/trash', async (req, res) => {
  const page = pageFrom(req.query, res);
  if (page !== null) res.json(await listTrash(req.user!.id, page));
});

postsRouter.post('/posts', async (req, res) => {
  const result = await savePost(req.user!.id, null, req.body);
  if (result.ok) logger.info('Post created', { userId: req.user!.id, postId: result.post.id });
  sendSave(res, result, true);
});

postsRouter.get('/posts/:id', async (req, res) => {
  const post = await getOwnPost(req.user!.id, req.params.id);
  if (!post) {
    res.status(404).json(NOT_FOUND);
    return;
  }
  res.json({ post });
});

postsRouter.put('/posts/:id', async (req, res) => {
  sendSave(res, await savePost(req.user!.id, req.params.id, req.body), false);
});

postsRouter.post('/posts/:id/publish', async (req, res) => {
  const result = await publishPost(req.user!.id, req.params.id);
  if (result.ok) logger.info('Post published', { userId: req.user!.id, postId: result.post.id });
  // The first missing piece is the message, so a list screen without the fields can still say why.
  sendSave(res, result, false, result.ok || result.reason !== 'invalid' ? undefined : (result.fields.title ?? result.fields.markdown));
});

postsRouter.post('/posts/:id/unpublish', async (req, res) => {
  const result = await unpublishPost(req.user!.id, req.params.id);
  if (result.ok) logger.info('Post unpublished', { userId: req.user!.id, postId: result.post.id });
  sendSave(res, result, false);
});

postsRouter.post('/posts/:id/trash', async (req, res) => {
  if (!(await trashPost(req.user!.id, req.params.id))) {
    res.status(404).json(NOT_FOUND);
    return;
  }
  logger.info('Post moved to trash', { userId: req.user!.id, postId: req.params.id });
  res.status(204).end();
});

postsRouter.post('/posts/:id/restore', async (req, res) => {
  const result = await restorePost(req.user!.id, req.params.id);
  if (result.ok) logger.info('Post restored', { userId: req.user!.id, postId: result.post.id });
  sendSave(res, result, false);
});
