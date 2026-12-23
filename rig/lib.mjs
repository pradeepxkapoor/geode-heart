import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process'; import { chromium } from 'playwright-core';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm' };
export const args = () => Object.fromEntries(process.argv.slice(2).map((s) => { const i = s.indexOf('='); return i < 0 ? [s, '1'] : [s.slice(0, i), s.slice(i + 1)]; }));
export function ffmpeg() { return process.env.FFMPEG || execFileSync('python', ['-c', 'import imageio_ffmpeg as i; print(i.get_ffmpeg_exe())'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
export const freeGB = () => { const s = fs.statfsSync(ROOT); return s.bavail * s.bsize / 1e9; };
export function serve(onPost) {
  const srv = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST') return onPost ? onPost(req, res, url) : (res.writeHead(405), res.end());
    const f = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));
    if (!f.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
    fs.stat(f, (e, st) => { if (e || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res); });
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ srv, port: srv.address().port })));
}
export async function open({ width, height, query = '', onPost } = {}) {
  const { srv, port } = await serve(onPost);
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--force_high_performance_gpu', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-webgpu', '--enable-features=WebGPU', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--js-flags=--max-old-space-size=6144'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  let fail; const failed = new Promise((_, no) => { fail = no; }); failed.catch(() => {});
  page.on('console', (m) => { const t = m.text(); if (!/GPU stall|GL Driver Message/.test(t)) console.log(`[${m.type()}]`, t.slice(0, 3000)); });
  page.on('pageerror', (e) => { console.log('[pageerror]', e.stack || e.message); fail(new Error('page error')); });
  page.on('crash', () => fail(new Error('page crashed')));
  const close = async () => { await browser.close().catch(() => {}); srv.close(); srv.closeAllConnections?.(); };
  try {
    await page.goto(`http://localhost:${port}/src/index.html?capture=1&w=${width}&h=${height}&${query}`);
    await Promise.race([page.waitForFunction('window.film && window.film.ready === true', null, { timeout: 240000 }), failed]);
  } catch (e) { await close(); throw e; }
  return { page, close, failed, port };
}
// One GPU. Long jobs take the lock; a lock whose owner process died is ignored.
const LOCK = path.join(ROOT, 'rig', 'gpu.lock'); const alive = (p) => { try { process.kill(p, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export async function gpuLock(who) {
  for (let said = 0; ; ) {
    try { fs.writeFileSync(LOCK, JSON.stringify({ pid: process.pid, who, at: new Date().toISOString() }), { flag: 'wx' }); break; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    let o = null; try { o = JSON.parse(fs.readFileSync(LOCK, 'utf8')); } catch {}
    if (o && !alive(o.pid)) { try { fs.unlinkSync(LOCK); } catch {} continue; }
    if (!(said++ % 20)) console.log(`waiting for the GPU: ${o?.who} has it since ${o?.at}`);
    await new Promise((r) => setTimeout(r, 3000));
  }
  const free = () => { try { if (JSON.parse(fs.readFileSync(LOCK, 'utf8')).pid === process.pid) fs.unlinkSync(LOCK); } catch {} };
  process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1)); return free;
}
