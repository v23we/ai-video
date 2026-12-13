import { timing } from '../Tune/astra.js';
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
  const edits=JSON.parse(await readFile(settings));
  assert.equal(edits.$camera.tracks.rx[0].value,13);
  const a = await page.frame(1);
  const b = await page.frame(4.3);
  assert(!a.equals(b), 'test motion did not render');
  const repeat = await page.frame(1);
  await writeFile(join(dir, 'a.png'), a);
  await writeFile(join(dir, 'b.png'), b);
  await writeFile(join(dir, 'repeat.png'), repeat);
  console.log('PNG channel differences', await page.inspect(-3));
  const capture = await browser.openScene(server.origin + '/?capture', {width:960,height:720});
  assert.equal((await capture.inspect(timing.type+.5)).camera.rx, 13);
  const preview=await browser.openScene(server.origin+'/?t=0',size);
  for(const t of [0,2.4,6.7,timing.type,timing.push-.02,timing.push,timing.push+.4,timing.close,timing.hold]){
    const display=await preview.inspect(t), output=await capture.inspect(t);
    assert.deepEqual(output.camera,display.camera,'preview and output framing '+t);
    assert.deepEqual(output.corners,display.corners,'projection '+t);
  }
  const first=await capture.frame(0);
  const finish=await capture.frame(timing.hold);
  assert(!finish.equals(first), 'empty brand');
  assert(finish.equals(await capture.frame(timing.hold+1.45)), 'hold drift');
  const assembled=await capture.frame(timing.type-.1);
  assert(!assembled.equals(first), 'empty assembly');
  assert.equal((await capture.inspect(timing.push+.4)).samples,6);
  assert.equal((await capture.inspect(timing.close+.5)).shot,'send');
  await writeFile(join(dir,'assembly.png'),assembled);
  await writeFile(join(dir,'returned.png'),await capture.frame(timing.type-.1));
  console.log('Assembly pixel check',await page.inspect(-4));
  assert(first.equals(await capture.frame(0)), 'residue on replay');
  console.log('PASS  timeline / cursors / projection / optics / playback / save / capture / seek');
  console.log(dir);
} finally {
  await browser?.close();
  server.close();
}
