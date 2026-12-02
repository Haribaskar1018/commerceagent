// Phase 0 feasibility spike: can a scripted Chromium session search Flipkart
// and extract accurate product data without being blocked?
import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const url =
  process.argv[2] ||
  'https://www.flipkart.com/search?q=wireless+headphones+under+2000';

const outDir = 'out';
await fs.mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  locale: 'en-IN',
  timezoneId: 'Asia/Kolkata',
  viewport: { width: 1366, height: 900 },
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});

const page = await context.newPage();
const started = Date.now();
let status = null;
let navError = null;

try {
  const response = await page.goto(url, {
    waitUntil: 'domcontentloaded',
    timeout: 45000,
  });
  status = response?.status() ?? null;
  await page.waitForTimeout(2500);
} catch (error) {
  navError = String(error);
}

const title = navError ? null : await page.title();
const html = navError ? '' : await page.content();
if (html) await fs.writeFile(`${outDir}/search.html`, html, 'utf8');
if (!navError) {
  await page
    .screenshot({ path: `${outDir}/search.png`, fullPage: false })
    .catch(() => {});
}

const bodyText = navError
  ? ''
  : await page.evaluate(() => document.body.innerText.slice(0, 3000));

const blocked = /access denied|are you a robot|captcha|unusual traffic|verify you are human/i.test(
  bodyText,
);

const products = navError
  ? []
  : await page.evaluate(() => {
      const seen = new Set();
      const items = [];
      const anchors = Array.from(document.querySelectorAll('a[href*="/p/"]'));

      for (const anchor of anchors) {
        const href = anchor.getAttribute('href') || '';
        const key = href.split('?')[0];
        if (!key || seen.has(key)) continue;

        const card =
          anchor.closest('div[data-id]') ||
          anchor.closest('[data-id]') ||
          anchor.parentElement?.parentElement;
        if (!card) continue;

        const text = (card.innerText || '').replace(/\s+/g, ' ').trim();
        const priceMatch = text.match(/₹\s?([\d,]+)/);
        const img = card.querySelector('img');
        if (!priceMatch || !img) continue;

        const titled = card.querySelector('a[title]');
        const title =
          titled?.getAttribute('title') ||
          anchor.getAttribute('title') ||
          text.split('₹')[0].trim();

        if (!title || title.length < 8) continue;

        seen.add(key);
        items.push({
          title: title.slice(0, 140),
          price: Number(priceMatch[1].replace(/,/g, '')),
          image: (img.getAttribute('src') || '').slice(0, 160),
          url: `https://www.flipkart.com${key}`,
        });
      }
      return items.slice(0, 40);
    });

const report = {
  url,
  status,
  title,
  blocked,
  navError,
  elapsedMs: Date.now() - started,
  productCount: products.length,
  sample: products.slice(0, 5),
  bodyStart: bodyText.slice(0, 300),
};

await fs.writeFile(`${outDir}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
