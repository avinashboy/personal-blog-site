// HTTP routes for a writer's own posts. Every route needs a login and only ever reaches the writer's own posts.
import { Router } from 'express';
import { requireUser } from '../auth/requireUser.ts';
import { logger } from '../lib/logger.ts';
import { getOwnPost, listOwn, savePost, type SaveResult } from './service.ts';

export const postsRouter = Router();
postsRouter.use('/posts', requireUser);

const NOT_FOUND = { error: 'Not found' };

function sendSave(res: import('express').Response, result: SaveResult, created: boolean) {
  if (!result.ok) {
    if (result.reason === 'not-found') res.status(404).json(NOT_FOUND);
    else res.status(400).json({ error: 'Check the fields marked below.', fields: result.fields });
    return;
  }
  res.status(created ? 201 : 200).json({ post: result.post });
}

postsRouter.get('/posts/mine', async (req, res) => {
  res.json({ posts: await listOwn(req.user!.id) });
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
