// HTTP routes for a writer's own posts. Every route needs a login and only ever reaches the writer's own posts.
import { Router } from 'express';
import { requireUser } from '../auth/requireUser.ts';
import { logger } from '../lib/logger.ts';
import { z } from 'zod';
import { getOwnPost, listOwn, publishPost, savePost, unpublishPost, type SaveResult } from './service.ts';

export const postsRouter = Router();
postsRouter.use('/posts', requireUser);

const NOT_FOUND = { error: 'Not found' };

const pageQuery = z.object({ page: z.coerce.number().int().min(1).max(100_000).default(1) });

function sendSave(res: import('express').Response, result: SaveResult, created: boolean, error = 'Check the fields marked below.') {
  if (!result.ok) {
    if (result.reason === 'not-found') res.status(404).json(NOT_FOUND);
    else res.status(400).json({ error, fields: result.fields });
    return;
  }
  res.status(created ? 201 : 200).json({ post: result.post });
}

postsRouter.get('/posts/mine', async (req, res) => {
  const query = pageQuery.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: 'Use a page number of 1 or more.' });
    return;
  }
  res.json(await listOwn(req.user!.id, query.data.page));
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
