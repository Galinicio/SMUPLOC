import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { constants } from 'node:fs';

test('manifesto PWA informa nome, escopo, modo standalone e ícone', async () => {
  const raw = await readFile(new URL('../../manifest.webmanifest', import.meta.url), 'utf8');
  const manifest = JSON.parse(raw);
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some(icon => icon.src === './assets/pwa-icon.svg'));
});

test('service worker guarda o shell mas sempre ignora respostas da API', async () => {
  const worker = await readFile(new URL('../../service-worker.js', import.meta.url), 'utf8');
  assert.match(worker, /cache\.addAll\(SHELL\.map\(appUrl\)\)/);
  assert.match(worker, /url\.pathname\.startsWith\("\/api\/"\)/);
  assert.match(worker, /appRelativePath\.startsWith\("api\/"\)\) return fetch\(request\)/);
  assert.match(worker, /offline\.html/);
  assert.match(worker, /skipWaiting/);
  assert.match(worker, /new URL\(path, APP_SCOPE\)\.href/);
});

test('interface inclui tarefas, check-in QR, exportação e registro do service worker', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const pwa = await readFile(new URL('../../js/pwa.js', import.meta.url), 'utf8');
  for (const id of ['offline-task-form', 'offline-task-list', 'offline-checkin-button', 'offline-checkout-button', 'offline-report-button', 'offline-sync-button']) {
    assert.ok(html.includes('id="' + id + '"'), 'Controle ausente: ' + id);
  }
  assert.ok(html.includes('manifest.webmanifest'));
  assert.match(pwa, /new URL\("service-worker\.js", document\.baseURI\)/);
  assert.match(pwa, /new URL\("\.\/", document\.baseURI\)\.pathname/);
});

test('sintaxe do Service Worker é válida e todos os recursos do shell existem', async () => {
  const worker = await readFile(new URL('../../service-worker.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(worker), 'service-worker.js');
  const shellMatch = worker.match(/const SHELL = \[([\s\S]*?)\];/);
  assert.ok(shellMatch, 'lista SHELL não encontrada');
  const resources = Array.from(shellMatch[1].matchAll(/"([^"]+)"/g), match => match[1]);
  assert.ok(resources.includes('.'), 'raiz da aplicação precisa estar no cache');
  const projectRoot = new URL('../../', import.meta.url);
  for (const resource of resources) {
    await access(new URL(resource, projectRoot), constants.R_OK);
  }
});

test('o cache não inclui respostas autenticadas nem endpoints da API', async () => {
  const worker = await readFile(new URL('../../service-worker.js', import.meta.url), 'utf8');
  assert.match(worker, /url\.pathname === "\/api" \|\| url\.pathname\.startsWith\("\/api\/"\)/);
  assert.match(worker, /appRelativePath === "api" \|\| appRelativePath\.startsWith\("api\/"\)/);
  assert.doesNotMatch(worker, /cache\.put\(request, response\.clone\(\)\)[\s\S]{0,80}\/api\//);
});


test('bibliotecas externas opcionais não bloqueiam a inicialização do aplicativo', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const loader = await readFile(new URL('../../js/dependency-loader.js', import.meta.url), 'utf8');
  const tags = Array.from(html.matchAll(/<script\b([^>]*)>/g), match => match[1]);
  const remoteScripts = tags.filter(attrs => /src=["']https?:\/\//i.test(attrs));
  assert.equal(remoteScripts.length, 0, 'CDNs não devem participar da fila crítica de scripts');
  assert.ok(html.indexOf('js/dependency-loader.js') < html.indexOf('js/api-client.js'), 'carregador deve vir antes dos módulos');
  for (const name of ['aframe', 'mindar', 'jsqr', 'qrcode', 'pdfjs', 'leaflet']) {
    assert.match(loader, new RegExp(name + ':\\s*\\{'), 'dependência sem definição: ' + name);
  }
  assert.match(loader, /DEFAULT_TIMEOUT = 15000/);
  assert.match(loader, /script\.async = true/);
  assert.match(loader, /pending\.delete\(name\)/, 'falha deve permitir nova tentativa');
});
