import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const host = '127.0.0.1';
const port = Number(process.env.LOCAL_PORT || 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('LOCAL_PORT deve ser uma porta entre 1 e 65535.');
}

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const allowedRootFiles = new Set([
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/service-worker.js'
]);
const allowedDirectories = ['/assets/', '/css/', '/js/'];
const app = express();

app.disable('x-powered-by');
app.use((req, res, next) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return res.sendStatus(400);
  }

  const segments = pathname.split(/[\\/]+/);
  if (segments.some(segment => segment === '.' || segment === '..' || segment.startsWith('.'))) {
    return res.sendStatus(404);
  }

  const allowed = allowedRootFiles.has(pathname) ||
    allowedDirectories.some(directory => pathname.startsWith(directory));
  if (!allowed) return res.sendStatus(404);
  next();
});

app.use(express.static(projectRoot, {
  dotfiles: 'deny',
  fallthrough: false,
  index: 'index.html',
  setHeaders(res, filePath) {
    res.setHeader('Cache-Control', 'no-store');
    if (filePath.endsWith('.webmanifest')) res.type('application/manifest+json');
  }
}));

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 404 || error.status === 403) return res.sendStatus(error.status);
  console.error('Falha ao servir a aplicação local:', error);
  return res.sendStatus(500);
});

const server = app.listen(port, host, () => {
  console.log(`SMUPLOC local disponível em http://${host}:${port}`);
  console.log('Modo de demonstração local; não autentica nem sincroniza com a SMUP.');
});

server.on('error', error => {
  console.error('Não foi possível iniciar o servidor local:', error);
  process.exitCode = 1;
});
