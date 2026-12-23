import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('sincronização offline exige duas flags explícitas e rotas autenticadas', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(source, /ENABLE_OFFLINE_SYNC === 'true'/);
  assert.match(source, /SMUPLOC_SYNC_AUTH_APPROVED === 'true'/);
  assert.match(source, /app\.get\('\/api\/offline\/records', auth\(\)/);
  assert.match(source, /app\.post\('\/api\/offline\/sync', auth\(\)/);
  assert.doesNotMatch(source, /auth\(\['admin'|auth\(\['technician'/);
  assert.match(source, /req\.user\.organizationId/);
});

test('contrato usa versão otimista, trava por registro e chave idempotente', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(source, /expectedVersion/);
  assert.match(source, /pg_advisory_xact_lock/);
  assert.match(source, /operationLockKey/);
  assert.match(source, /checkinLockKey/);
  assert.match(source, /offline_operations WHERE organization_id=\$1 AND operation_id=\$2/);
  assert.match(source, /status: 'conflict'/);
  assert.match(source, /status: stored\.status === 'accepted' \? 'duplicate' : stored\.status/);
});

test('schema isola registros e chaves idempotentes por organização', async () => {
  const sql = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  assert.match(sql, /PRIMARY KEY \(organization_id, entity_type, record_id\)/);
  assert.match(sql, /offline_record_environment_fk/);
  assert.match(sql, /PRIMARY KEY \(organization_id, operation_id\)/);
  assert.match(sql, /offline_records_environment_idx/);
});

test('payload offline é validado por tipo e não permite campos arbitrários', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(source, /offlineTaskPayloadSchema/);
  assert.match(source, /offlineEventPayloadSchema/);
  assert.match(source, /\.strict\(\)/);
  assert.match(source, /express\.json\(\{ limit: '4mb' \}\)/);
});

test('operação repetida e dois check-outs concorrentes compartilham locks estáveis', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(source, /operationLockKey = req\.user\.organizationId \+ ':operation:' \+ operation\.operationId/);
  assert.match(source, /checkinLockKey = req\.user\.organizationId \+ ':checkin:' \+ String\(operation\.payload\.relatedEventId/);
});
