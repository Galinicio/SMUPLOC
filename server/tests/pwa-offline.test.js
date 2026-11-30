import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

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
