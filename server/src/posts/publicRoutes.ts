// Public HTTP routes: reading published posts needs no login. Every case that isn't public is the same 404.
import { Router } from 'express';
import { getPublicPost } from './publicService.ts';

export const publicPostsRouter = Router();

const NOT_FOUND = { error: 'Not found' };

publicPostsRouter.get('/writers/:username/posts/:slug', async (req, res) => {
  const post = await getPublicPost(req.params.username, req.params.slug);
  if (!post) {
    res.status(404).json(NOT_FOUND);
    return;
  }
  res.json({ post });
});
