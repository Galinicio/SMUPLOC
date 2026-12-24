import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

async function arquivosJs(diretorio) {
  const encontrados = [];
  for (const item of await readdir(diretorio, { withFileTypes: true })) {
    const completo = path.join(diretorio, item.name);
    if (item.isDirectory()) encontrados.push(...await arquivosJs(completo));
    else if (item.isFile() && item.name.endsWith('.js')) encontrados.push(completo);
  }
  return encontrados;
}

test('todos os módulos JavaScript do navegador mantêm sintaxe válida', async () => {
  const files = await arquivosJs(fileURLToPath(new URL('../../js', import.meta.url)));
  assert.ok(files.length > 0, 'nenhum módulo JavaScript encontrado');
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    if (/^\\s*(?:import|export)\\s/m.test(source)) {
      assert.match(source, /from ['"]https:\\/\\//, path.relative(process.cwd(), file));
      continue; // módulos ES são verificados pelo node --check no pipeline.
    }
    assert.doesNotThrow(() => new Function(source), path.relative(process.cwd(), file));
  }
});

test('reboot carrega os novos modulos locais e nao ativa QR legado', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('css/reboot.css'));
  assert.ok(html.includes('js/reboot-app.js'));
  assert.ok(html.includes('equipment-grid'));
  assert.doesNotMatch(html, /js\/qr-scanner\.js|js\/device-signatures\.js/);
});


test('desenho de paredes bloqueia arraste de ativos nos eventos de ponteiro', async () => {
  const app = await readFile(new URL('../../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /IndoorRouting\.ativo\s*&&\s*IndoorRouting\.registrarToque\(evento\)/);
  assert.match(app, /MinimapModule\.bloquearArraste\s*=\s*true/);
});

test('carregador de dependências mantém sintaxe válida e possui timeout/repetição', async () => {
  const loader = await readFile(new URL('../../js/dependency-loader.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(loader));
  assert.match(loader, /setTimeout/);
  assert.match(loader, /script\.async = true/);
  assert.match(loader, /pending\.delete\(name\)/);
});


test('navegação principal usa ferramentas de operação e pesquisa global sem apagar módulos locais', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const search = await readFile(new URL('../../js/global-search.js', import.meta.url), 'utf8');
  assert.match(html, /id="global-search-input"/);
  assert.match(html, /js\/global-search\.js/);
  assert.match(html, /href="reader\.html"/);
  assert.match(html, /data-view="inventario"/);
  assert.match(html, /data-view="tarefas"/);
  assert.doesNotMatch(html.match(/<nav class="nav-list"[\s\S]*?<\/nav>/)?.[0] || '', /data-view="ambientes"|data-view="equipamentos"|data-view="mapa"/);
  assert.match(search, /Exportar backup local/);
  assert.match(search, /Mapa 2D legado/);
  assert.match(search, /Ctrl\+K|ctrlKey/);
});


test('chamados locais oferecem os três estados solicitados sem alegar compartilhamento', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../../js/reboot-app.js', import.meta.url), 'utf8');
  assert.match(html, /data-filter="open"/);
  assert.match(html, /data-filter="pending"/);
  assert.match(html, /data-filter="done"/);
  assert.match(html, /value="aberto"/);
  assert.match(html, /value="pendente"/);
  assert.match(html, /value="concluido"/);
  assert.match(app, /data-task-status/);
  assert.match(app, /registro local deste dispositivo/);
});
