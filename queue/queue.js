const { Queue } = require('bullmq');
const Redis = require('ioredis');
const { Monitor } = require('../models');

// Build Redis connection options from env vars
const connection = new Redis({
  host: process.env.REDIS_HOST,
  port: parseInt(process.env.REDIS_PORT, 10),
  username: process.env.REDIS_USERNAME,
  password: process.env.REDIS_PASSWORD,
  tls: process.env.REDIS_TLS === 'true' ? {} : undefined
});

// Create the monitor queue
const monitorQueue = new Queue('monitor', { connection });

// Function to enqueue a single monitor job
async function enqueueMonitor(monitorId, immediate = false) {
  await monitorQueue.add(
    'check',
    { monitorId },
    {
      removeOnComplete: true,
      delay: immediate ? 0 : 1000
    }
  );
}

// Create or update a repeatable job for a monitor according to its interval
async function scheduleMonitor(monitor) {
  const interval = monitor.intervalSec || monitor.User?.Subscription?.checkIntervalSec || parseInt(process.env.DEFAULT_INTERVAL_SEC || '3600', 10);
  // Remove existing repeatable jobs for this monitor
  const repeatable = await monitorQueue.getRepeatableJobs();
  await Promise.all(repeatable.filter((r) => r.name === 'check' && r.id === String(monitor.id)).map((r) => monitorQueue.removeRepeatableByKey(r.key)));
  await monitorQueue.add(
    'check',
    { monitorId: monitor.id },
    {
      removeOnComplete: true,
      repeat: { every: interval * 1000 },
      jobId: String(monitor.id)
    }
  );
}

async function bootstrapSchedules() {
  const monitors = await Monitor.findAll({ where: { active: true } });
  for (const m of monitors) {
    await scheduleMonitor(m);
  }
}

module.exports = { monitorQueue, enqueueMonitor, scheduleMonitor, bootstrapSchedules };
