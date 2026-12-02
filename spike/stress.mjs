// Phase 0 stress test: repeat the search N times with a fresh context each time
// and measure extraction success, latency, and block rate.
import { chromium } from 'playwright';

const RUNS = Number(process.argv[2] || 10);
const URL =
  process.argv[3] ||
  'https://www.flipkart.com/search?q=wireless+headphones+under+2000';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const browser = await chromium.launch({ headless: true });
const results = [];

for (let i = 1; i <= RUNS; i++) {
  const context = await browser.newContext({
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    viewport: { width: 1366, height: 900 },
    userAgent: UA,
  });
  const page = await context.newPage();
  const started = Date.now();
  let status = null;
  let blocked = false;
  let count = 0;
  let error = null;

  try {
    const response = await page.goto(URL, {
      waitUntil: 'domcontentloaded',
      timeout: 45000,
    });
    status = response?.status() ?? null;
    await page.waitForTimeout(2000);

    const bodyText = await page.evaluate(() =>
      document.body.innerText.slice(0, 3000),
    );
    blocked = /access denied|are you a robot|captcha|unusual traffic|verify you are human/i.test(
      bodyText,
    );

    count = await page.evaluate(() => {
      const seen = new Set();
      let n = 0;
      for (const anchor of document.querySelectorAll('a[href*="/p/"]')) {
        const key = (anchor.getAttribute('href') || '').split('?')[0];
        if (!key || seen.has(key)) continue;
        const card =
          anchor.closest('div[data-id]') ||
          anchor.closest('[data-id]') ||
          anchor.parentElement?.parentElement;
        if (!card) continue;
        const text = (card.innerText || '').replace(/\s+/g, ' ');
        if (!/₹\s?[\d,]+/.test(text) || !card.querySelector('img')) continue;
        seen.add(key);
        n++;
      }
      return Math.min(n, 40);
    });
  } catch (caught) {
    error = String(caught).slice(0, 200);
  }

  results.push({
    run: i,
    status,
    blocked,
    count,
    ms: Date.now() - started,
    error,
  });
  console.log(JSON.stringify(results.at(-1)));
  await context.close();
}

await browser.close();

const ok = results.filter((r) => r.count >= 10 && !r.blocked && !r.error);
const times = results.map((r) => r.ms).sort((a, b) => a - b);
const p = (q) => times[Math.min(times.length - 1, Math.floor(q * times.length))];

console.log(
  JSON.stringify(
    {
      runs: RUNS,
      passed: ok.length,
      passRate: `${Math.round((ok.length / RUNS) * 100)}%`,
      blocked: results.filter((r) => r.blocked).length,
      errors: results.filter((r) => r.error).length,
      p50ms: p(0.5),
      p95ms: p(0.95),
      avgProducts: Math.round(
        results.reduce((sum, r) => sum + r.count, 0) / RUNS,
      ),
    },
    null,
    2,
  ),
);
