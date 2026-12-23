// Renders poster.html to ../poster.png (2160x4320, a 1:2 image).  node poster/build.mjs
import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { chromium } from 'playwright-core';
const here = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1080, height: 2160 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(path.join(here, 'poster.html')).href, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(here, '..', 'poster.png') });
const fit = await page.evaluate(() => ({ hero: document.querySelector('.hero').offsetHeight, overflow: document.querySelector('main').getBoundingClientRect().bottom - 2160, wide: Math.max(...[...document.querySelectorAll('pre, footer, .code header')].map((e) => e.scrollWidth - e.clientWidth)), fonts: [...document.fonts].filter((f) => f.status === 'loaded').length }));
console.log(JSON.stringify(fit)); await browser.close();
