require('dotenv').config();
const crypto = require('crypto');
const fetch = require('node-fetch');
const { Worker } = require('bullmq');
const Redis = require('ioredis');
const { chromium } = require('playwright');
const { Monitor, MonitorRun, User, Subscription } = require('../models');
const { sendMail } = require('../email');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const pixelmatch = require('pixelmatch');

const connection = new Redis(process.env.REDIS_URL);

function hash(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

async function fetchPlain(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'KeywordWatchBot/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

async function fetchWithJS(url, screenshotPath) {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    const timeout = parseInt(process.env.PLAYWRIGHT_TIMEOUT_MS || '15000');
    await page.goto(url, { timeout, waitUntil: 'domcontentloaded' });
    try {
      await page.waitForLoadState('networkidle', { timeout: 5000 });
    } catch (_) {}
    const content = await page.content();
    if (screenshotPath) {
      await page.screenshot({ path: screenshotPath, fullPage: true });
    }
    return content;
  } finally {
    await browser.close();
  }
}

async function getPageHtml(url, useJS, screenshotPath) {
  try {
    const html = await fetchPlain(url);
    if (html && html.length > 500) return html;
    throw new Error('Plain fetch returned insufficient content');
  } catch (e) {
    if (String(process.env.ENABLE_PLAYWRIGHT).toLowerCase() === 'true' || useJS) {
      return await fetchWithJS(url, screenshotPath);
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
      // Prepare snapshot directories
      const baseDir = process.env.SNAPSHOTS_DIR || path.join(process.cwd(), 'snapshots');
      if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
      const monitorDir = path.join(baseDir, String(m.id));
      if (!fs.existsSync(monitorDir)) fs.mkdirSync(monitorDir, { recursive: true });

      const timestamp = Date.now();
      const currentPng = path.join(monitorDir, `${timestamp}.png`);

      const html = await getPageHtml(m.url, m.useJS || m.mode === 'visual', m.mode === 'visual' ? currentPng : undefined);
      let contentForHash = html;
      // Element-level extraction if selector is set
      if (m.selector) {
        try {
          const $ = cheerio.load(html);
          const selected = $(m.selector).text() || $(m.selector).html() || '';
          if (selected) contentForHash = selected;
        } catch (_) {}
      }
      const currentHash = hash(contentForHash);
      let status = 'ok';
      let message = 'No changes';
      const keyword = (m.keyword || '').trim();

      if (m.mode === 'regex' && m.regexPattern) {
        try {
          const re = new RegExp(m.regexPattern, 'i');
          if (re.test(html)) {
            status = 'keyword_found';
            message = `Regex matched: ${m.regexPattern}`;
          }
        } catch (_) {}
      } else if (keyword && html.toLowerCase().includes(keyword.toLowerCase())) {
        status = 'keyword_found';
        message = `Keyword "${keyword}" found`;
      } else if (m.mode === 'visual' && m.lastHash) {
        // Visual diff: compare latest screenshot to previous
        // Find previous snapshot in dir (last .png by name)
        let diffScore = 0;
        try {
          const files = fs
            .readdirSync(monitorDir)
            .filter((f) => f.endsWith('.png') && f !== path.basename(currentPng))
            .sort();
          const previous = files[files.length - 1];
          if (previous) {
            const prevPath = path.join(monitorDir, previous);
            const img1 = PNG.sync.read(fs.readFileSync(prevPath));
            const img2 = PNG.sync.read(fs.readFileSync(currentPng));
            const { width, height } = img1;
            const diff = new PNG({ width, height });
            const numDiffPixels = pixelmatch(img1.data, img2.data, diff.data, width, height, { threshold: 0.1 });
            diffScore = numDiffPixels / (width * height);
            const diffPath = path.join(monitorDir, `${timestamp}-diff.png`);
            fs.writeFileSync(diffPath, PNG.sync.write(diff));
            if (diffScore > parseFloat(process.env.VISUAL_DIFF_THRESHOLD || '0.01')) {
              status = 'changed';
              message = `Visual change detected (${(diffScore * 100).toFixed(2)}% pixels differ)`;
              await MonitorRun.create({ MonitorId: m.id, status, message, snapshotPath: currentPng, diffPath, diffScore });
            }
          }
        } catch (_) {}
      } else if (!keyword && m.lastHash && m.lastHash !== currentHash) {
        status = 'changed';
        message = 'Page changed';
      }

      if (status !== 'ok') {
        await sendMail(m.User.email, `KeywordWatch alert for ${m.url}`, `<p>${message}</p>`);
        if (m.webhookUrl) {
          try {
            await fetch(m.webhookUrl, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                monitorId: m.id,
                url: m.url,
                status,
                message,
                ts: Date.now()
              })
            });
          } catch (_) {}
        }
      }

      await m.update({ lastHash: currentHash });
      if (m.mode !== 'visual') {
        await MonitorRun.create({ MonitorId: m.id, status, message });
      }
    } catch (e) {
      await MonitorRun.create({ MonitorId: m.id, status: 'error', message: e.message });
    }
  },
  { connection }
);

console.log('Worker started');
