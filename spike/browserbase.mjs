// Phase 0 decisive test: same Flipkart search inside a Browserbase cloud
// browser, configured the way v1 will actually run:
//   - ap-southeast-1 (Singapore) for acceptable India latency
//   - built-in residential proxy geo-targeted to IN
//   - images/fonts/media blocked (protects the $12/GB proxy budget)
//   - bandwidth measured so we can price a run
import 'node:process';
import { writeFile, mkdir } from 'node:fs/promises';
import Browserbase from '@browserbasehq/sdk';
import { chromium } from 'playwright-core';

const API_KEY = process.env.BROWSERBASE_API_KEY;

if (!API_KEY) {
  console.error(
    'Missing BROWSERBASE_API_KEY.\n' +
      'Create spike/.env from .env.example, then run:\n' +
      '  node --env-file=.env browserbase.mjs',
  );
  process.exit(1);
}

const URL =
  process.argv[2] ||
  'https://www.flipkart.com/search?q=wireless+headphones+under+2000';

const REGION = process.env.BROWSERBASE_REGION || 'ap-southeast-1';
const GEO = process.env.BROWSERBASE_GEO || 'IN';
const USE_PROXY = process.env.BROWSERBASE_PROXY !== 'false';
const BLOCK_MEDIA = process.env.BLOCK_MEDIA !== 'false';

const outDir = 'out';
await mkdir(outDir, { recursive: true });

const bb = new Browserbase({ apiKey: API_KEY });

const session = await bb.sessions.create({
  region: REGION,
  ...(USE_PROXY
    ? { proxies: [{ type: 'browserbase', geolocation: { country: GEO } }] }
    : {}),
  browserSettings: {
    viewport: { width: 1366, height: 900 },
    locale: 'en-IN',
    timezone: 'Asia/Kolkata',
  },
});

console.log(
  JSON.stringify({
    sessionId: session.id,
    region: REGION,
    geo: USE_PROXY ? GEO : 'none',
    blockMedia: BLOCK_MEDIA,
    liveView: `https://browserbase.com/sessions/${session.id}`,
  }),
);

const started = Date.now();
const browser = await chromium.connectOverCDP(session.connectUrl);
const context = browser.contexts()[0] ?? (await browser.newContext());
const page = context.pages()[0] ?? (await context.newPage());

let bytes = 0;
page.on('response', (response) => {
  const length = Number(response.headers()['content-length'] || 0);
  if (Number.isFinite(length)) bytes += length;
});

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

if (BLOCK_MEDIA) {
  await context.route('**/*', (route) => {
    const type = route.request().resourceType();
    if (type === 'image') {
      // Fulfil with a 1x1 pixel: the page runs its lazy-load logic and writes
      // the real CDN URL onto the element, but we never pay for the bytes.
      return route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: PIXEL,
      });
    }
    if (type === 'media' || type === 'font') return route.abort();
    return route.continue();
  });
}

let status = null;
let blocked = false;
let products = [];
let bodyStart = '';
let error = null;

try {
  const response = await page.goto(URL, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  status = response?.status() ?? null;
  await page.waitForTimeout(3000);

  const bodyText = await page.evaluate(() =>
    document.body.innerText.slice(0, 3000),
  );
  bodyStart = bodyText.slice(0, 400);
  blocked = /access denied|are you a robot|captcha|unusual traffic|verify you are human/i.test(
    bodyText,
  );

  await page
    .screenshot({ path: `${outDir}/bb-search.png`, fullPage: false })
    .catch(() => {});
  await writeFile(`${outDir}/bb-search.html`, await page.content(), 'utf8');

  products = await page.evaluate(() => {
    const seen = new Set();
    const items = [];
    for (const anchor of document.querySelectorAll('a[href*="/p/"]')) {
      const key = (anchor.getAttribute('href') || '').split('?')[0];
      if (!key || seen.has(key)) continue;
      const card =
        anchor.closest('div[data-id]') ||
        anchor.closest('[data-id]') ||
        anchor.parentElement?.parentElement;
      if (!card) continue;
      const text = (card.innerText || '').replace(/\s+/g, ' ');
      const price = text.match(/₹\s?([\d,]+)/);
      const img = card.querySelector('img');
      if (!price || !img) continue;
      const title =
        card.querySelector('a[title]')?.getAttribute('title') ||
        text.split('₹')[0].trim();
      if (!title || title.length < 8) continue;

      // Flipkart lazy-loads: with images blocked, img.src stays a placeholder
      // and the real CDN URL lives in srcset.
      const srcset = img.getAttribute('srcset') || '';
      let image =
        srcset
          .split(',')
          .map((entry) => entry.trim().split(/\s+/)[0])
          .filter(Boolean)
          .at(-1) || img.getAttribute('src') || '';
      if (image.startsWith('//')) image = `https:${image}`;
      if (/placeholder/i.test(image)) image = '';

      seen.add(key);
      items.push({
        title: title.slice(0, 140),
        price: Number(price[1].replace(/,/g, '')),
        image: image.slice(0, 200),
        url: `https://www.flipkart.com${key}`,
        sponsored: /sponsored/i.test(text),
      });
    }
    return items.slice(0, 40);
  });
} catch (caught) {
  error = String(caught).slice(0, 400);
}

const report = {
  url: URL,
  sessionId: session.id,
  region: REGION,
  geo: USE_PROXY ? GEO : 'none',
  blockMedia: BLOCK_MEDIA,
  status,
  blocked,
  error,
  elapsedMs: Date.now() - started,
  transferMB: Number((bytes / 1_000_000).toFixed(3)),
  proxyCostINR: Number(((bytes / 1e9) * 1000).toFixed(3)),
  productCount: products.length,
  sample: products.slice(0, 5),
  bodyStart,
};

await writeFile(`${outDir}/bb-report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close().catch(() => {});
await bb.sessions
  .update(session.id, { status: 'REQUEST_RELEASE' })
  .catch(() => {});
