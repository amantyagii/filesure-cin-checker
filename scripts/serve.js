import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

// Development server only; the deployed page needs static hosting.
const publicFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/src/validator.js', ['src/validator.js', 'text/javascript; charset=utf-8']],
  ['/src/codes.js', ['src/codes.js', 'text/javascript; charset=utf-8']],
  ['/SOURCES.md', ['SOURCES.md', 'text/plain; charset=utf-8']]
]);
const port = Number(process.env.PORT || 8000);
const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const pathname = req.url.split('?')[0];
  const file = publicFiles.get(pathname);
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    return;
  }
  try {
    const data = await readFile(new URL('../' + file[0], import.meta.url));
    res.writeHead(200, { 'Content-Type': file[1], 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' }).end('Unable to read page file');
  }
});
server.listen(port, '127.0.0.1', () => {
  console.log(`CIN Checker: http://localhost:${server.address().port}`);
});
