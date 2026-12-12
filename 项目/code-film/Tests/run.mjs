import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { openBrowser } from '../../../motion-libs/exporter/chromium.mjs';
import { serve, root } from '../Preview/server.mjs';

const out = join(root, 'out');
await mkdir(out, { recursive: true });
const dir = await mkdtemp(join(out, 'test-'));
const settings = join(dir, 'overrides.json');
await writeFile(settings, '{}');
const server = await serve({ settings, editable: true });
let browser;
try {
  browser = await openBrowser();
  const size = { width: 1280, height: 780 };
  const page = await browser.openScene(server.origin + '/Tests/page.html?dir=/out/' + basename(dir), size);
  await writeFile(join(dir, 'preview.png'), await page.frame(-1));
  await writeFile(join(dir, 'overview.png'), await page.frame(-2));
  assert.equal(JSON.parse(await readFile(settings)).detail.rx, 13);
  const a = await page.frame(1);
  const b = await page.frame(4.3);
  assert(!a.equals(b), 'test motion did not render');
  const repeat = await page.frame(1);
  await writeFile(join(dir, 'a.png'), a);
  await writeFile(join(dir, 'b.png'), b);
  await writeFile(join(dir, 'repeat.png'), repeat);
  console.log('PNG channel differences', await page.inspect(-3));
  const capture = await browser.openScene(server.origin + '/?capture', size);
  assert.equal((await capture.inspect(3)).camera.rx, 13);
  assert((await capture.frame(3)).equals(await capture.frame(0)), 'guides leaked into the empty stage');
  console.log('PASS  timeline / cursors / projection / optics / playback / save / capture / seek');
  console.log(dir);
} finally {
  await browser?.close();
  server.close();
}
