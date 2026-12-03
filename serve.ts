// AMBERPIER 静态开发服务器（仅使用 Node 22+ 标准库，零外部依赖）
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = resolve(fileURLToPath(new URL('./game', import.meta.url)));

function parseListenPort(argv: string[]): number {
  const flagIdx = argv.indexOf('--port');
  if (flagIdx === -1) return 8080;
  const raw = Number(argv[flagIdx + 1]);
  return Number.isInteger(raw) && raw > 0 && raw < 65536 ? raw : 8080;
}

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

const port = parseListenPort(process.argv.slice(2));

createServer((req, res) => {
  const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
  let reqPath: string;
  try {
    reqPath = decodeURIComponent(reqUrl.pathname);
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end('Bad request');
    return;
  }

  if (reqPath.endsWith('/')) reqPath += 'index.html';
  const targetFile = resolve(join(gameRoot, normalize(reqPath)));

  // 防止路径穿越读取 game/ 之外的文件
  if (targetFile !== gameRoot && !targetFile.startsWith(gameRoot + sep)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' }).end('Forbidden');
    return;
  }

  let fileSize = 0;
  try {
    const info = statSync(targetFile);
    if (!info.isFile()) throw new Error('Not a regular file');
    fileSize = info.size;
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }

  const contentType = MIME_MAP[extname(targetFile).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'content-type': contentType,
    'content-length': fileSize,
    'cache-control': 'no-store',
  });
  createReadStream(targetFile).pipe(res);
}).listen(port, '127.0.0.1', () => {
  console.log(`AMBERPIER serving game/ at http://127.0.0.1:${port}`);
});
