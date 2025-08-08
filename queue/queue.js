const { Queue } = require('bullmq');
const Redis = require('ioredis');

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

// Function to enqueue a monitor job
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

module.exports = { monitorQueue, enqueueMonitor };
