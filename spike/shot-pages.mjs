import { chromium } from "playwright";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
for (const [name, url] of [["pricing","/pricing"],["terms","/legal/terms"]]) {
  await p.goto("http://localhost:3000" + url, { waitUntil: "networkidle" });
  await p.screenshot({ path: `out/page-${name}.png`, fullPage: true });
}
await b.close();
