// Renders winners.html into a 10-second 1920x1080 video (and a still image).
// Needs: Node.js, Playwright (npm i playwright && npx playwright install chromium) and ffmpeg.
// Usage: node render.js        -> winners.mp4, winners.png
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
(async () => {
  const dir = path.join(__dirname, 'frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('file://' + path.join(__dirname, 'winners.html')); await p.waitForTimeout(500);
  for (let i = 0; i < 300; i++) {            // 10 s at 30 fps, the page is driven frame by frame
    await p.evaluate(t => render(t), i / 30);
    await p.screenshot({ path: path.join(dir, 'f' + String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 88 });
  }
  await p.screenshot({ path: path.join(__dirname, 'winners.png') });
  await b.close();
  execSync(`ffmpeg -y -loglevel error -framerate 30 -i "${dir}/f%04d.jpg" -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -movflags +faststart "${path.join(__dirname, 'winners.mp4')}"`);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('Done: winners.mp4 and winners.png');
})();
