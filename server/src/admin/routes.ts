// HTTP routes for staff. Every route needs an admin; anyone else gets 404.
import { Router } from 'express';
import { requireAdmin } from '../auth/requireAdmin.ts';
import { logger } from '../lib/logger.ts';
import { findAccounts, findPosts, setHidden, setSuspended } from './service.ts';

export const adminRouter = Router();
adminRouter.use('/admin', requireAdmin);

adminRouter.get('/admin/accounts', async (req, res) => {
  const page = await findAccounts(req.query);
  if (!page) res.status(400).json({ error: 'Use a page number of 1 or more and a search of 254 characters or fewer.' });
  else res.json(page);
});

for (const [action, suspended] of [['suspend', true], ['unsuspend', false]] as const) {
  adminRouter.post(`/admin/accounts/:id/${action}`, async (req, res) => {
    const result = await setSuspended(req.params.id, suspended);
    if (result === 'not-found') res.status(404).json({ error: 'Not found' });
    else if (result === 'admin') res.status(400).json({ error: "Admins can't be suspended." });
    else {
      logger.info(suspended ? 'Account suspended' : 'Account unsuspended', { adminId: req.user!.id, userId: req.params.id });
      res.status(204).end();
    }
  });
}

adminRouter.get('/admin/posts', async (req, res) => {
  const page = await findPosts(req.query);
  if (!page) res.status(400).json({ error: 'Use a page number of 1 or more and a writer username of 30 characters or fewer.' });
  else res.json(page);
});

for (const [action, hidden] of [['hide', true], ['unhide', false]] as const) {
  adminRouter.post(`/admin/posts/:id/${action}`, async (req, res) => {
    if (!(await setHidden(req.params.id, hidden))) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    logger.info(hidden ? 'Post hidden' : 'Post unhidden', { adminId: req.user!.id, postId: req.params.id });
    res.status(204).end();
  });
}
