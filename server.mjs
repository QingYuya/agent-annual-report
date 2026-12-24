import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanAgentUsage } from './src/scanners.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function sendFile(res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
}

export function createAppServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === '/api/rescan') {
      const agent = url.searchParams.get('agent') || 'auto';
      const report = scanAgentUsage(agent);
      const outPath = path.join(__dirname, 'data', 'agy-2026-report.json');
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(report));
      return;
    }

    if (pathname.startsWith('/vendor/three/')) {
      const rel = pathname.replace(/^\/vendor\/three\//, '');
      const target = path.resolve(__dirname, 'node_modules', 'three', rel);
      if (!target.startsWith(path.resolve(__dirname, 'node_modules', 'three'))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      sendFile(res, target);
      return;
    }

    if (pathname.startsWith('/vendor/gsap/')) {
      const rel = pathname.replace(/^\/vendor\/gsap\//, '');
      const target = path.resolve(__dirname, 'node_modules', 'gsap', rel);
      if (!target.startsWith(path.resolve(__dirname, 'node_modules', 'gsap'))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      sendFile(res, target);
      return;
    }

    if (pathname.startsWith('/data/')) {
      const rel = pathname.replace(/^\/data\//, '');
      const target = path.resolve(__dirname, 'data', rel);
      if (!target.startsWith(path.resolve(__dirname, 'data'))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(target) && rel === 'agy-2026-report.json') {
        const demoFallback = path.resolve(__dirname, 'data', 'demo-2026-report.json');
        sendFile(res, demoFallback);
        return;
      }
      sendFile(res, target);
      return;
    }

    const relPublic = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const target = path.resolve(__dirname, 'public', relPublic);
    if (!target.startsWith(path.resolve(__dirname, 'public'))) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    sendFile(res, target);
  });
}

export function startServer({ port = Number(process.env.PORT || 4176), autoPort = false } = {}) {
  return new Promise((resolve, reject) => {
    let currentPort = port;
    const maxAttempts = autoPort ? 20 : 1;
    let attempts = 0;

    const tryListen = () => {
      attempts++;
      const server = createAppServer();
      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE' && attempts < maxAttempts) {
          currentPort++;
          tryListen();
        } else {
          reject(err);
        }
      });
      server.listen(currentPort, '127.0.0.1', () => {
        const baseUrl = `http://127.0.0.1:${currentPort}`;
        console.log(`AGENT LAND 2026 Server running at:`);
        console.log(`  Annual Report : ${baseUrl}/index.html`);
        console.log(`  Persona Cards : ${baseUrl}/personas.html`);
        console.log(`  3D Showcase   : ${baseUrl}/showcase.html`);
        resolve({ server, port: currentPort, baseUrl });
      });
    };

    tryListen();
  });
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  await startServer({ port: Number(process.env.PORT || 4176), autoPort: false });
}
