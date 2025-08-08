const express = require('express');
const { authMiddleware } = require('./util');
const { Monitor, MonitorRun } = require('./models');
const { enqueueMonitor } = require('./queue/queue');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  const items = await Monitor.findAll({ where: { UserId: req.user.id }, order: [['id', 'DESC']] });
  res.json(items);
});

router.post('/', authMiddleware, async (req, res) => {
  const { url, selector, mode = 'change', keyword, regexPattern, intervalSec, webhookUrl, useJS = false } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

  const count = await Monitor.count({ where: { UserId: req.user.id } });
  const limit = req.user.Subscription?.monitorsLimit || 1;
  if (count >= limit) return res.status(403).json({ error: `Monitor limit ${limit} reached` });

  const minInterval = req.user.Subscription?.checkIntervalSec || 3600;
  if (intervalSec && intervalSec < minInterval) {
    return res.status(400).json({ error: `Minimum interval is ${minInterval} seconds` });
  }

  const monitor = await Monitor.create({
    url,
    selector,
    mode,
    keyword,
    regexPattern,
    intervalSec,
    webhookUrl,
    useJS,
    UserId: req.user.id
  });
  await enqueueMonitor(monitor.id, true);
  res.json(monitor);
});

router.post('/:id/run', authMiddleware, async (req, res) => {
  const m = await Monitor.findOne({ where: { id: req.params.id, UserId: req.user.id } });
  if (!m) return res.status(404).json({ error: 'Not found' });
  await enqueueMonitor(m.id, true);
  res.json({ queued: true });
});

// Version history listing for a monitor
router.get('/:id/history', authMiddleware, async (req, res) => {
  const m = await Monitor.findOne({ where: { id: req.params.id, UserId: req.user.id } });
  if (!m) return res.status(404).json({ error: 'Not found' });
  const runs = await MonitorRun.findAll({ where: { MonitorId: m.id }, order: [['id', 'DESC']], limit: 100 });
  res.json(runs);
});

router.put('/:id', authMiddleware, async (req, res) => {
  const m = await Monitor.findOne({ where: { id: req.params.id, UserId: req.user.id } });
  if (!m) return res.status(404).json({ error: 'Not found' });
  const updates = req.body;
  const minInterval = req.user.Subscription?.checkIntervalSec || 3600;
  if (updates.intervalSec && updates.intervalSec < minInterval) {
    return res.status(400).json({ error: `Minimum interval is ${minInterval} seconds` });
  }
  await m.update(updates);
  res.json(m);
});

router.delete('/:id', authMiddleware, async (req, res) => {
  const m = await Monitor.findOne({ where: { id: req.params.id, UserId: req.user.id } });
  if (!m) return res.status(404).json({ error: 'Not found' });
  await m.destroy();
  res.json({ deleted: true });
});

module.exports = router;
