import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const roteiro = await readFile(new URL('../../js/tutorial-testes-guiados.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
const worker = await readFile(new URL('../../service-worker.js', import.meta.url), 'utf8');

test('roteiro guiado possui etapas de mapa, busca, operação offline e validação em celular', () => {
  for (const id of [
    'mapa-externo', 'mapa-interno', 'configuracoes', 'ambientes',
    'abrir-busca', 'pesquisar', 'operacao-offline', 'salvar-tarefa',
    'teste-sem-internet', 'teste-camera-qr', 'teste-mobile'
  ]) assert.ok(roteiro.includes("id:'" + id + "'"), 'Etapa ausente: ' + id);
});

test('roteiro registra progresso, permite marcar bloqueios e exporta relatório', () => {
  assert.match(roteiro, /localStorage\.setItem/);
  assert.match(roteiro, /nao-testado/);
  assert.match(roteiro, /relatorio-testes-smuploc\.json/);
  assert.match(roteiro, /geradoEm/);
  assert.match(roteiro, /registrarAcaoDetectada/);
});

test('interface reboot nao carrega o roteiro legado como parte do produto', () => {
  assert.ok(html.includes('css/reboot.css'));
  assert.ok(html.includes('js/reboot-app.js'));
  assert.ok(!html.includes('css/test-walkthrough.css'));
  assert.ok(!html.includes('js/tutorial-testes-guiados.js'));
});

test('service worker inclui somente os recursos ativos do reboot no shell', () => {
  assert.ok(worker.includes('"css/reboot.css"'));
  assert.ok(worker.includes('"js/reboot-app.js"'));
  assert.ok(!worker.includes('"css/test-walkthrough.css"'));
  assert.ok(!worker.includes('"js/tutorial-testes-guiados.js"'));
});
