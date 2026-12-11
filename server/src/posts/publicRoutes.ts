// Public HTTP routes: reading published posts, Home's feed and writer pages needs no login. Every case that isn't public is the same 404.
import { Router } from 'express';
import { pageFrom } from './validation.ts';
import { getHomeFeed, getPublicPost, getWriterFeed } from './publicService.ts';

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

publicPostsRouter.get('/feed', async (req, res) => {
  const page = pageFrom(req.query, res);
  if (page !== null) res.json(await getHomeFeed(page));
});

publicPostsRouter.get('/writers/:username', async (req, res) => {
  const page = pageFrom(req.query, res);
  if (page === null) return;
  const feed = await getWriterFeed(req.params.username, page);
  if (!feed) {
    res.status(404).json(NOT_FOUND);
    return;
  }
  res.json(feed);
});
