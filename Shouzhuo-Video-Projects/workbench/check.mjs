import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PassThrough, Readable } from 'node:stream';
import test from 'node:test';
import vm from 'node:vm';
import { EDIT_FORMAT, readEdits, readManifest, resolveClips } from './project-format.mjs';
import { builtIns, importedData, readBuiltIn } from './project-loader.mjs';
import { handleRequest } from './server.mjs';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');

async function recreate(edits) {
  const view = vm.createContext({ URLSearchParams, structuredClone });
  view.window = view;
  view.location = { hash: edits ? '#' + new URLSearchParams({ 'motion-tune': JSON.stringify(edits) }) : '' };
  const files = ['config', 'motion', 'tune', 'timeline', 'workbench-tune', 'story'];
  // Only story data is executed here. Image sizes are read by media.js in the browser.
  view.propAspect = () => 1;
  for (const base of files) vm.runInContext(await read(`../02-recreation-film/${base}.js`), view, { filename: base });
  view.animationReady = Promise.resolve({ duration: view.STORY.F.end / view.M.FPS, seek: time => time });
  return view;
}

test('native motion edits rebuild timing, cuts, curves and downstream cues', async () => {
  const base = await recreate();
  const edited = await recreate({
    events: { tilt: { durationFrames: 65, bezier: [0, 0, 1, 1] }, out: { durationFrames: 35 }, pan: { durationFrames: 20 } },
    enter: { settle: 62 }
  });
  assert.equal(edited.workbenchTuneError, undefined);
  assert.equal(edited.TUNE.global.enter.settle, 62);
  assert.equal(edited.STORY.TL.tilt.dur, 65);
  assert.equal(edited.STORY.TL.out.dur, 35);
  assert.ok(Math.abs(edited.STORY.CURVE('tilt')(0.3) - 0.3) < 1e-6);
  assert.equal(edited.STORY.TL.arrowIn.f0, base.STORY.TL.arrowIn.f0 + 5);
  const data = await readBuiltIn(builtIns[0], edited);
  assert.equal(data.clips.length, 83);
  assert.equal(data.shots.length, 10);
  assert.equal(data.shots[1].start, (base.STORY.SHOTS[1].from + 5) / 30);
  assert.ok(data.clips.find(c => c.id === 'type').keyframes.length > 3);
  const invalid = await recreate({ events: { end: { offset: -1200 } }, enter: {} });
  assert.match(invalid.workbenchTuneError, /超出范围/);
  assert.equal(invalid.STORY.F.end, base.STORY.F.end);
});

test('imported projects receive the edited data and render a changed frame', async () => {
  const raw = JSON.parse(await read('./examples/card-study/motion.project.json'));
  const project = readManifest(raw);
  const bridge = await read('./examples/card-study/motion-bridge.js');
  const render = await read('./examples/card-study/animation.js');
  const card = { style: {} };
  let listener;
  let answer;
  const parent = { postMessage(reply) { answer = reply; } };
  const view = vm.createContext({
    parent, document: { querySelector: id => id === '#card' ? card : { style: { setProperty() {} } } },
    innerWidth: 960, innerHeight: 540,
    addEventListener(type, fn) { if (type === 'message') listener = fn; }
  });
  view.window = view;
  vm.runInContext(bridge, view);
  vm.runInContext(render, view);
  const channel = { async send(action, value) {
    await listener({ source: parent, origin: 'http://127.0.0.1:3000',
      data: { type: 'motion-workbench/v1', id: action, action, value } });
    assert.equal(answer.id, action);
    assert.equal(answer.error, undefined);
  } };
  await channel.send('hello');
  const base = readEdits({ format: EDIT_FORMAT, projectId: project.id }, project.id);
  const config = readEdits({
    ...base, events: { 'card-slide': { startFrame: 45, durationFrames: 30, bezier: [0, 0, 1, 1], params: { distance: 290 } } }
  }, project.id);
  const original = importedData(project, channel, base);
  const edited = importedData(project, channel, config);
  await original.configure();
  await original.seek(2);
  const originalFrame = card.style.transform;
  await edited.configure();
  await edited.seek(2);
  assert.match(card.style.transform, /^translate\(145(?:\.0+)?px|^translate\(144\.999/);
  assert.notEqual(card.style.transform, originalFrame);
  await edited.seek(4.6);
  assert.ok(card.style.opacity < 1);
  await edited.seek(0);
  assert.equal(card.style.opacity, 0);
  assert.deepEqual(resolveClips(project, JSON.parse(JSON.stringify(config))), edited.clips);
  assert.throws(() => readManifest({ ...raw, entry: '../index.html' }));
  assert.throws(() => readEdits(config, 'other-project'));
});

async function request(method, url, headers = {}, body = '') {
  const req = Object.assign(Readable.from(body ? [Buffer.from(body)] : []), { method, url, headers });
  const res = new PassThrough();
  res.headers = {};
  res.setHeader = (name, value) => { res.headers[name] = value; };
  res.writeHead = (status, fields) => {
    res.status = status;
    res.headersSent = true;
    Object.assign(res.headers, fields);
    return res;
  };
  const response = [];
  res.on('data', chunk => response.push(chunk));
  await handleRequest(req, res);
  return { status: res.status, headers: res.headers, body: Buffer.concat(response).toString('utf8') };
}

test('workspace server stages a local folder and serves isolated HTML and assets', async () => {
  const secured = { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', 'x-motion-import': '1' };
  assert.equal((await request('GET', '/workbench/')).status, 200);
  assert.equal((await request('GET', '/%ZZ')).status, 400);
  assert.equal((await request('GET', '/%2e%2e/README.md')).status, 404);
  assert.equal((await request('POST', '/api/import', { ...secured, origin: 'null' })).status, 403);
  const result = await request('POST', '/api/import', secured);
  const { id } = JSON.parse(result.body);
  const html = '<!doctype html><title>Example</title>';
  const stage = (name, contents) => request('PUT', `/api/import/${id}/${name}`, {
    ...secured, 'content-length': Buffer.byteLength(contents)
  }, contents);
  assert.equal((await stage('index.html', html)).status, 204);
  assert.equal((await stage('assets/%E5%9B%BE%E5%B1%82.js', 'const value = 42;')).status, 204);
  const page = await request('GET', `/imports/${id}/index.html`);
  assert.equal(page.body, html);
  assert.equal(page.headers['Content-Security-Policy'], 'sandbox allow-scripts');
  assert.equal(page.headers['Access-Control-Allow-Origin'], '*');
  assert.equal((await request('GET', `/imports/${id}/assets/%E5%9B%BE%E5%B1%82.js`)).status, 200);
  const partial = await request('GET', `/imports/${id}/index.html`, { range: 'bytes=0-2' });
  assert.equal(partial.status, 206);
  assert.equal(partial.body, '<!d');
  assert.equal((await request('DELETE', `/api/import/${id}`, secured)).status, 204);
  assert.equal((await request('GET', `/imports/${id}/index.html`)).status, 404);
});
