const express = require('express');
const { authMiddleware } = require('./util');
const { Monitor } = require('./models');
const { enqueueMonitor } = require('./queue/queue');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  const items = await Monitor.findAll({ where: { UserId: req.user.id }, order: [['id', 'DESC']] });
  res.json(items);
});

router.post('/', authMiddleware, async (req, res) => {
  const { url, keyword } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });
  const count = await Monitor.count({ where: { UserId: req.user.id } });
  const limit = req.user.Subscription?.monitorsLimit || 1;
  if (count >= limit) return res.status(403).json({ error: `Monitor limit ${limit} reached` });
  const monitor = await Monitor.create({ url, keyword, UserId: req.user.id });
  await enqueueMonitor(monitor.id, true);
  res.json(monitor);
});

router.post('/:id/run', authMiddleware, async (req, res) => {
  const m = await Monitor.findOne({ where: { id: req.params.id, UserId: req.user.id } });
  if (!m) return res.status(404).json({ error: 'Not found' });
  await enqueueMonitor(m.id, true);
  res.json({ queued: true });
});

module.exports = router;
