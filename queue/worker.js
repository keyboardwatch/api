require('dotenv').config();
const crypto = require('crypto');
const fetch = require('node-fetch');
const { Worker } = require('bullmq');
const Redis = require('ioredis');
const { chromium } = require('playwright');
const { Monitor, MonitorRun, User, Subscription } = require('../models');
const { sendMail } = require('../email');

const connection = new Redis(process.env.REDIS_URL);

function hash(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

async function fetchPlain(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'KeywordWatchBot/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

async function fetchWithJS(url) {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    const timeout = parseInt(process.env.PLAYWRIGHT_TIMEOUT_MS || '15000');
    await page.goto(url, { timeout, waitUntil: 'domcontentloaded' });
    try {
      await page.waitForLoadState('networkidle', { timeout: 5000 });
    } catch (_) {}
    const content = await page.content();
    return content;
  } finally {
    await browser.close();
  }
}

async function getPageHtml(url) {
  try {
    const html = await fetchPlain(url);
    if (html && html.length > 500) return html;
    throw new Error('Plain fetch returned insufficient content');
  } catch (e) {
    if (String(process.env.ENABLE_PLAYWRIGHT).toLowerCase() === 'true') {
      return await fetchWithJS(url);
    }
    throw e;
  }
}

const worker = new Worker(
  'monitor',
  async (job) => {
    const { monitorId } = job.data;
    const m = await Monitor.findByPk(monitorId, { include: [{ model: User, include: [Subscription] }] });
    if (!m || !m.active) return;
    try {
      const html = await getPageHtml(m.url);
      const currentHash = hash(html);
      let status = 'ok';
      let message = 'No changes';
      const keyword = (m.keyword || '').trim();

      if (keyword && html.toLowerCase().includes(keyword.toLowerCase())) {
        status = 'keyword_found';
        message = `Keyword "${keyword}" found`;
      } else if (!keyword && m.lastHash && m.lastHash !== currentHash) {
        status = 'changed';
        message = 'Page changed';
      }

      if (status !== 'ok') {
        await sendMail(m.User.email, `KeywordWatch alert for ${m.url}`, `<p>${message}</p>`);
      }

      await m.update({ lastHash: currentHash });
      await MonitorRun.create({ MonitorId: m.id, status, message });
    } catch (e) {
      await MonitorRun.create({ MonitorId: m.id, status: 'error', message: e.message });
    }
  },
  { connection }
);

console.log('Worker started');
