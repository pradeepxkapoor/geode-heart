// Video:  node rig/render.mjs out=out/x.mp4 [w=1080 h=1920 fps=60 from=0 to=DURATION crf=14 audio=path.wav lock=1]
// Stills: node rig/render.mjs stills=1,5.5,12 out=out/stills [w=540 h=960]   (writes PNGs and sheet.jpg, in one pass)
// The page is always stepped from frame 0, one step() per output frame at `fps`, so simulations are exact. from= steps silently up to there.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { args, open, ffmpeg, gpuLock, freeGB, ROOT } from './lib.mjs';
process.chdir(ROOT); const A = args(), W = +(A.w || 1080), H = +(A.h || 1920), FPS = +(A.fps || 60), FF = ffmpeg(), stills = A.stills?.split(',').map(Number).sort((a, b) => a - b);
if (!A.out) throw new Error('out= is required'); if (freeGB() < 3) throw new Error(`only ${freeGB().toFixed(1)} GB of disk left`);
const heavy = A.lock === '1' || (!stills && A.lock !== '0' && W * H > 700000); const free = heavy ? await gpuLock('geode-heart') : () => {};
let sink = null; const onPost = (req, res) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => { Promise.resolve(sink(Buffer.concat(c))).then(() => { res.writeHead(200); res.end(); }, (e) => { res.writeHead(500); res.end(String(e)); }); }); };
const { page, close, failed } = await open({ width: W, height: H, onPost, query: A.query || '' });
const dur = await page.evaluate('window.film.duration'), to = Math.min(dur, +(A.to || dur)), from = +(A.from || 0);
await page.evaluate(() => { let cv, g; window.__grab = async () => { const s = window.film.canvas, W = s.width, H = s.height; if (!cv) { cv = new OffscreenCanvas(W, H); g = cv.getContext('2d', { willReadFrequently: true, alpha: false }); } g.drawImage(s, 0, 0); const r = await fetch('/frame', { method: 'POST', body: g.getImageData(0, 0, W, H).data }); if (!r.ok) throw new Error(await r.text()); };
  window.__run = async (a, b, fps, want) => { for (let i = a; i < b; i++) { await window.film.step(i, 1 / fps); if (want === true || want.includes(i)) { await window.film.render(i / fps); await window.__grab(); } } }; });
const sz = await page.evaluate('[window.film.canvas.width, window.film.canvas.height]'); if (sz[0] !== W || sz[1] !== H) { await close(); throw new Error(`canvas is ${sz}, expected ${W}x${H}`); }
const T0 = Date.now(), chunk = Math.max(1, Math.round(FPS / 2)); let err = null;
const run = async (a, b, want) => { for (let i = a; i < b; i += chunk) { await Promise.race([page.evaluate(([a, b, f, w]) => window.__run(a, b, f, w), [i, Math.min(b, i + chunk), FPS, want]), failed]); if ((i - a) % (FPS * 5) < chunk && !stills) console.log(`t=${(i / FPS).toFixed(1)}s  ${((Date.now() - T0) / 1000).toFixed(0)}s elapsed`); } };
try {
  if (stills) {
    fs.mkdirSync(A.out, { recursive: true }); const fr = stills.map((t) => Math.min(Math.round(t * FPS), Math.round(dur * FPS) - 1)); let k = 0; const names = [];
    sink = (b) => new Promise((ok, no) => { const f = path.join(A.out, `s_${stills[k].toFixed(2).padStart(6, '0')}.png`); names.push(f); k++; const p = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-frames:v', '1', f], { stdio: ['pipe', 'inherit', 'inherit'] }); p.on('close', (c) => c ? no(new Error('png')) : ok()); p.stdin.end(b); });
    await run(0, fr.at(-1) + 1, fr); const n = names.length, cols = Math.min(n, +(A.cols || 6)), rows = Math.ceil(n / cols), tw = +(A.tile || 300), th = Math.round(tw * H / W / 2) * 2;
    if (n > 1) { const inp = names.flatMap((f) => ['-i', f]); const fl = names.map((_, i) => `[${i}]scale=${tw}:${th}:flags=lanczos[a${i}]`).join(';') + ';' + names.map((_, i) => `[a${i}]`).join('') + `xstack=inputs=${n}:fill=black:layout=` + names.map((_, i) => `${(i % cols) * tw}_${Math.floor(i / cols) * th}`).join('|');
      await new Promise((ok) => spawn(FF, ['-y', '-loglevel', 'error', ...inp, '-filter_complex', fl, '-frames:v', '1', '-q:v', '3', path.join(A.out, 'sheet.jpg')], { stdio: ['ignore', 'inherit', 'inherit'] }).on('close', ok)); console.log('sheet', path.join(A.out, 'sheet.jpg'), `${cols}x${rows}`); }
    console.log(names.join('\n'));
  } else {
    fs.mkdirSync(path.dirname(A.out), { recursive: true }); const part = A.out + '.part.mp4', aud = A.audio ? ['-ss', String(from), '-i', A.audio] : [];
    const ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', ...aud, '-map', '0:v', ...(A.audio ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '320k', '-shortest'] : []), '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv', '-c:v', 'libx264', '-preset', A.preset || 'medium', '-crf', String(A.crf || 14), '-g', String(FPS), '-movflags', '+faststart', part], { stdio: ['pipe', 'inherit', 'inherit'] });
    const end = new Promise((ok, no) => ff.on('close', (c) => c ? no(new Error('ffmpeg ' + c)) : ok())); end.catch(() => {}); ff.stdin.on('error', (e) => { err = e; });
    sink = (b) => { if (err) throw err; if (!ff.stdin.write(b)) return Promise.race([new Promise((r) => ff.stdin.once('drain', r)), end]); };
    const a = Math.round(from * FPS), b = Math.round(to * FPS); if (a) await page.evaluate(([a, f]) => window.__run(0, a, f, []), [a, FPS]); await run(a, b, true); ff.stdin.end(); await end; fs.renameSync(part, A.out);
    console.log(`${A.out}  ${b - a} frames  ${((Date.now() - T0) / (b - a)).toFixed(0)} ms/frame  ${(fs.statSync(A.out).size / 1e6).toFixed(1)} MB`);
  }
} finally { await close(); free(); } process.exit(0);
