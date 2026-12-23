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

test('interface mantém tarefas locais e não anuncia check-in ou sincronização desativados', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const pwa = await readFile(new URL('../../js/pwa.js', import.meta.url), 'utf8');
  for (const id of ['offline-task-form', 'offline-task-list']) {
    assert.ok(html.includes('id="' + id + '"'), 'Controle ausente: ' + id);
  }
  for (const id of ['offline-checkin-button', 'offline-checkout-button', 'offline-report-button', 'offline-sync-button']) {
    assert.ok(!html.includes('id="' + id + '"'), 'Controle legado ainda presente: ' + id);
  }
  assert.ok(html.includes('manifest.webmanifest'));
  assert.ok(pwa.includes('new URL("service-worker.js", document.baseURI)'));
  assert.ok(pwa.includes('new URL("./", document.baseURI).pathname'));
});

test('sintaxe do Service Worker é válida e todos os recursos do shell existem', async () => {
  const worker = await readFile(new URL('../../service-worker.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(worker), 'service-worker.js');
  const shellMatch = worker.match(/const SHELL = \[([\s\S]*?)\];/);
  assert.ok(shellMatch, 'lista SHELL não encontrada');
  const resources = Array.from(shellMatch[1].matchAll(/"([^"]+)"/g), match => match[1]);
  assert.ok(resources.includes('.'), 'raiz da aplicação precisa estar no cache');
  assert.ok(resources.includes('js/indoor-map-editor.js'));
  assert.ok(resources.includes('js/qr-object-resolver.js'));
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
  const tags = Array.from(html.matchAll(/<script\b([^>]*)>/g), match => match[1]);
  const remoteScripts = tags.filter(attrs => /src=["']https?:\/\//i.test(attrs));
  assert.equal(remoteScripts.length, 0, 'CDNs não devem participar da fila crítica de scripts');
  assert.ok(html.includes('js/reboot-app.js'));
  assert.ok(html.includes('js/pwa.js'));
});
