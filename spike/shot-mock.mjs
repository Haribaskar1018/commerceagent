import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
await p.goto("http://localhost:3000", { waitUntil: "networkidle" });
await p.locator(".glass").first().screenshot({ path: "out/mock.png" });
await b.close();
