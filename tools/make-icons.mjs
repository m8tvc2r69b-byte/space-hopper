// Renders the PNG icons using the in-game hopper drawing code.
// Needs a static server on the repo root:  python3 -m http.server 8765
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { writeFileSync } from 'node:fs';

const base = process.argv[2] || 'http://localhost:8765';
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(base + '/tools/icon.html');
await page.waitForFunction(() => window.ready);
const out = [
  ['icons/icon-192.png', 192, false],
  ['icons/icon-512.png', 512, false],
  ['icons/icon-maskable-512.png', 512, true],
  ['icons/apple-touch-icon.png', 180, false],
];
for (const [file, size, mask] of out) {
  const url = await page.evaluate(([s, m]) => window.makeIcon(s, m), [size, mask]);
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', file);
}
await browser.close();
