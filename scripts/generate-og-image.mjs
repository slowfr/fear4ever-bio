import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_PATH = resolve(ROOT, 'public/og-image.png');
const WIDTH = 1200;
const HEIGHT = 630;

const barlowCondensed900 = readFileSync(
  resolve(ROOT, 'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-normal.woff2'),
).toString('base64');

const barlow600 = readFileSync(
  resolve(ROOT, 'node_modules/@fontsource/barlow/files/barlow-latin-600-normal.woff2'),
).toString('base64');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <style>
      @font-face {
        font-family: 'Barlow Condensed';
        font-style: normal;
        font-weight: 900;
        src: url(data:font/woff2;base64,${barlowCondensed900}) format('woff2');
      }
      @font-face {
        font-family: 'Barlow';
        font-style: normal;
        font-weight: 600;
        src: url(data:font/woff2;base64,${barlow600}) format('woff2');
      }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        overflow: hidden;
        background: #0A0A0F;
        color: #F4F1EA;
      }
      .frame {
        position: relative;
        width: 100%;
        height: 100%;
        padding: 72px 84px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        border: 3px solid #14141C;
      }
      .accent-bar {
        position: absolute;
        top: 0;
        right: 0;
        width: 18px;
        height: 100%;
        background: #FF2D87;
      }
      .title {
        font-family: 'Barlow Condensed', sans-serif;
        font-weight: 900;
        font-size: 214px;
        line-height: 0.84;
        letter-spacing: -0.01em;
        text-transform: uppercase;
      }
      .title .two {
        color: #FF2D87;
      }
      .strip {
        display: inline-flex;
        align-self: flex-start;
        background: #FF2D87;
        color: #0A0A0F;
        font-family: 'Barlow', sans-serif;
        font-weight: 600;
        font-size: 26px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        padding: 10px 18px;
      }
    </style>
  </head>
  <body>
    <main class="frame">
      <div class="accent-bar"></div>
      <div class="title">
        <div>VIX</div>
        <div><span class="two">2</span>POWERED</div>
      </div>
      <div class="strip">slowframes</div>
    </main>
  </body>
</html>`;

function runCli(args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn('playwright-cli', args, { cwd: ROOT, stdio: 'inherit' });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`playwright-cli ${args[0]} exited with code ${code}`));
    });
  });
}

mkdirSync(resolve(ROOT, 'public'), { recursive: true });
mkdirSync(resolve(ROOT, '.playwright-cli'), { recursive: true });

const tmpShot = resolve(ROOT, '.playwright-cli/og-image-tmp.png');
rmSync(tmpShot, { force: true });

const server = createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});

await new Promise((resolvePromise) => server.listen(0, '127.0.0.1', resolvePromise));
const addr = server.address();
const url = `http://127.0.0.1:${addr.port}/`;

try {
  await runCli(['open', '--browser=chromium', url]);
  await runCli(['resize', String(WIDTH), String(HEIGHT)]);
  await runCli([
    'run-code',
    `async (page) => { await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: ".playwright-cli/og-image-tmp.png" }); }`,
  ]);
  writeFileSync(OUT_PATH, readFileSync(tmpShot));
  console.log(`Generated ${OUT_PATH} (${WIDTH}x${HEIGHT})`);
} finally {
  try {
    await runCli(['close']);
  } catch {
    // Browser may already be closed.
  }
  rmSync(tmpShot, { force: true });
  server.close();
}
