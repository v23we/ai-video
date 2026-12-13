import { createServer } from 'node:http';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { validate } from '../Tune/index.js';
import { shots } from '../Shots/index.js';

export const root = fileURLToPath(new URL('../', import.meta.url));
const library = resolve(root, '../../motion-libs');
const mime = { '.otf':'font/otf', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

export async function serve({ port = 0, editable = false, settings = join(root, 'Tune/overrides.json') } = {}) {
  let origin;
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    const fail = code => { res.writeHead(code); res.end(); };
    try {
      if ('http://' + req.headers.host !== origin) return fail(403);
      const path = decodeURIComponent(new URL(req.url, origin).pathname);
      if (req.method === 'PUT' && path === '/Tune/overrides.json' && editable) {
        if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return fail(403);
        let body = '';
        for await (const chunk of req.setEncoding('utf8')) {
          body += chunk;
          if (body.length > 16777216) return fail(413);
        }
        const edits = validate(JSON.parse(body), shots);
        const temp = settings + '.' + randomUUID() + '.tmp';
        await writeFile(temp, JSON.stringify(edits, null, 2) + '\n', { flag: 'wx' });
        await rename(temp, settings);
        res.writeHead(204);
        return res.end();
      }
      if (req.method !== 'GET') return fail(405);
      if (path.startsWith('/Tests/') && settings === join(root, 'Tune/overrides.json')) return fail(404);
      const lib = path.startsWith('/lib/');
      const base = lib ? library : resolve(root);
      const name = path === '/' ? 'index.html' : path.slice(lib ? 5 : 1);
      const file = resolve(base, name);
      const ext = extname(file);
      if (!file.startsWith(base + sep) || !mime[ext] || (lib && ext !== '.js' && name !== 'motion-curve-editor/motion-curve-editor.css')) return fail(404);
      const content = await readFile(path === '/Tune/overrides.json' ? settings : file);
      res.writeHead(200, { 'Content-Type': mime[ext] });
      res.end(content);
    } catch (err) {
      if (err.code === 'ENOENT') return fail(404);
      console.warn(err.message);
      fail(400);
    }
  });
  await new Promise((ok, reject) => server.once('error', reject).listen(port, '127.0.0.1', ok));
  origin = 'http://127.0.0.1:' + server.address().port;
  return { origin, close: () => server.close() };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { origin } = await serve({ port: Number(process.env.PORT ?? 3476), editable: true });
  console.log('预览 ' + origin + '/  ·  Ctrl+C 停止');
}
