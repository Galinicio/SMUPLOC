import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../../js/offline-core.js', import.meta.url), 'utf8');
const context = {};
vm.runInNewContext(source + ';globalThis.__core = OfflineCore;', context);
const core = context.__core;

test('normaliza tarefa local com workspace e ambiente definidos', () => {
  const result = core.normalizeTask({
    title: ' Verificar sensor da CAF ',
    notes: 'Temperatura e etiqueta',
    checklist: [{ id: 'a', label: ' Conferir QR ', done: true }]
  }, { workspaceKey: 'org:o1:user:u1', actorId: 'u1', environmentId: 'caf-terreo' },
  '2026-11-30T12:00:00.000Z', () => 'task-1');
  assert.equal(result.ok, true);
  assert.equal(result.task.id, 'task-1');
  assert.equal(result.task.title, 'Verificar sensor da CAF');
  assert.equal(result.task.environmentId, 'caf-terreo');
  assert.equal(result.task.checklist[0].done, true);
  assert.equal(result.task.remoteVersion, 0);
});

test('não cria tarefa sem título ou ambiente e limita checklist', () => {
  assert.equal(core.normalizeTask({ title: '   ' }, { environmentId: 'env' }).ok, false);
  assert.equal(core.normalizeTask({ title: 'Tarefa' }, {}).ok, false);
  const checklist = Array.from({ length: 80 }, (_, i) => ({ id: String(i), label: 'Item ' + i }));
  const result = core.normalizeTask({ title: 'Tarefa', checklist }, { environmentId: 'env' });
  assert.equal(result.task.checklist.length, 60);
});

test('normaliza status inválido para aberto e remove caracteres de controle', () => {
  const result = core.normalizeTask({
    title: 'Tarefa\u0000 de campo',
    status: 'unknown',
    notes: 'Linha\u0007 segura'
  }, { environmentId: 'env', workspaceKey: 'local' });
  assert.equal(result.task.status, 'open');
  assert.equal(result.task.title, 'Tarefa de campo');
  assert.equal(result.task.notes, 'Linha segura');
});

test('cria operações apenas para entidades permitidas e preserva versão esperada', () => {
  const operation = core.createOperation(
    'maintenance-task', 'task-1', 3, { id: 'task-1' },
    { workspaceKey: 'workspace', actorId: 'user-1' }, () => 'op-1'
  );
  assert.equal(operation.id, 'op-1');
  assert.equal(operation.expectedVersion, 3);
  assert.equal(operation.status, 'pending');
  assert.throws(() => core.createOperation('user', 'u1', 0, {}, {}, () => 'x'));
});

test('converte snapshot remoto em tarefa sincronizada', () => {
  const item = core.resolveServerTask({
    recordId: 'task-remote', version: 4,
    payload: { id: 'task-remote', title: 'Revisar freezer', environmentId: 'env-1', status: 'open' }
  });
  assert.equal(item.remoteVersion, 4);
  assert.equal(item.syncStatus, 'synced');
  assert.equal(item.title, 'Revisar freezer');
});

test('fotos da criação de tarefa e de tarefa existente usam campos independentes', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const ops = await readFile(new URL('../../js/offline-ops.js', import.meta.url), 'utf8');
  assert.ok(html.includes('id="offline-new-task-evidence"'));
  assert.ok(html.includes('id="offline-evidence-input"'));
  assert.ok(html.includes('id="offline-evidence-attach-button"'));
  assert.match(ops, /offline-new-task-evidence/);
  assert.match(ops, /offline-evidence-attach-button/);
  assert.doesNotMatch(ops, /offline-evidence-input.*addEventListener\("change"/);
});

test('sessão API valida issuer, audience e algoritmo do JWT', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(source, /issuer: 'smuploc-api'/);
  assert.match(source, /audience: 'smuploc-client'/);
  assert.match(source, /algorithms: \['HS256'\]/);
});

test('fila de sincronização reenvia operações idempotentes antes de baixar snapshot', async () => {
  const source = await readFile(new URL('../../js/offline-ops.js', import.meta.url), 'utf8');
  const start = source.indexOf('async sincronizar()');
  const end = source.indexOf('async integrarSnapshot(', start);
  const body = source.slice(start, end);
  assert.ok(body.indexOf('sincronizarOperacoesOffline') < body.indexOf('listarOperacoesOffline'));
  assert.match(source, /item\.status === "pending"\)\.length/);
});
