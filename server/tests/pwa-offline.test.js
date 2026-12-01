import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { constants } from 'node:fs';

test('manifesto PWA informa nome, escopo, modo standalone e ícone', async () => {
  const raw = await readFile(new URL('../../manifest.webmanifest', import.meta.url), 'utf8');
  const manifest = JSON.parse(raw);
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some(icon => icon.src === '/assets/pwa-icon.svg'));
});

test('service worker guarda o shell mas sempre ignora respostas da API', async () => {
  const worker = await readFile(new URL('../../service-worker.js', import.meta.url), 'utf8');
  assert.match(worker, /cache\.addAll\(SHELL\)/);
  assert.match(worker, /url\.pathname\.startsWith\("\/api\/"\)\) return fetch\(request\)/);
  assert.match(worker, /offline\.html/);
  assert.match(worker, /skipWaiting/);
});

test('interface inclui tarefas, check-in QR, exportação e registro do service worker', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const pwa = await readFile(new URL('../../js/pwa.js', import.meta.url), 'utf8');
  for (const id of ['offline-task-form', 'offline-task-list', 'offline-checkin-button', 'offline-checkout-button', 'offline-report-button', 'offline-sync-button']) {
    assert.ok(html.includes('id="' + id + '"'), 'Controle ausente: ' + id);
  }
  assert.ok(html.includes('manifest.webmanifest'));
  assert.match(pwa, /serviceWorker\.register/);
});

test('sintaxe do Service Worker é válida e todos os recursos do shell existem', async () => {
  const worker = await readFile(new URL('../../service-worker.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(worker), 'service-worker.js');
  const shellMatch = worker.match(/const SHELL = \[([\s\S]*?)\];/);
  assert.ok(shellMatch, 'lista SHELL não encontrada');
  const resources = Array.from(shellMatch[1].matchAll(/"([^"]+)"/g), match => match[1]);
  assert.ok(resources.includes('/'), 'raiz da aplicação precisa estar no cache');
  for (const resource of resources.filter(item => item !== '/')) {
    await access(new URL('../../' + resource.replace(/^\//, ''), import.meta.url), constants.R_OK);
  }
});

test('o cache não inclui respostas autenticadas nem endpoints da API', async () => {
  const worker = await readFile(new URL('../../service-worker.js', import.meta.url), 'utf8');
  assert.match(worker, /if \(url\.pathname\.startsWith\("\/api\/"\)\) return fetch\(request\)/);
  assert.doesNotMatch(worker, /cache\.put\(request, response\.clone\(\)\)[\s\S]{0,80}\/api\//);
});


test('scripts do aplicativo não bloqueiam a análise inicial do HTML', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const tags = Array.from(html.matchAll(/<script\\b([^>]*)>/g), match => match[1]);
  const external = tags.filter(attrs => /\\bsrc=/.test(attrs));
  assert.ok(external.length > 0, 'scripts externos devem existir');
  for (const attrs of external) assert.match(attrs, /\\bdefer\\b/, 'script sem defer: ' + attrs);
  const ordered = [
    'aframe.io/releases/1.4.0/aframe.min.js',
    'mind-ar@1.2.2/dist/mindar-image-aframe.prod.js',
    'jsqr@1.4.0/dist/jsQR.js',
    'qrcodejs/1.0.0/qrcode.min.js',
    'pdf.js/3.11.174/pdf.min.js'
  ].map(url => html.indexOf(url));
  assert.ok(ordered.every((position, index) => position >= 0 && (index === 0 || position > ordered[index - 1])), 'bibliotecas externas devem manter a ordem de dependência');
});
