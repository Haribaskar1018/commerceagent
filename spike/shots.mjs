// Visual review harness: capture the running app at desktop, tablet, mobile.
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://localhost:3000';
const out = 'out';

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

const browser = await chromium.launch();
for (const vp of viewports) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 2,
    locale: 'en-IN',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(500);

  await page.screenshot({ path: `${out}/${vp.name}-full.png`, fullPage: true });
  await page.screenshot({ path: `${out}/${vp.name}-hero.png`, fullPage: false });

  // Section shots at desktop
  if (vp.name === 'desktop') {
    for (const sel of ['#product', '#how', '#pricing', '#faq']) {
      const el = await page.$(sel);
      if (el) await el.screenshot({ path: `${out}/section-${sel.slice(1)}.png` });
    }
  }

  console.log(JSON.stringify({ vp: vp.name, errors: errors.slice(0, 5) }));
  await context.close();
}

await browser.close();
