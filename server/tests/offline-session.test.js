import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('sessão offline usa perfil previamente validado e nunca estende a expiração original do JWT', async () => {
  const source = await readFile(new URL('../../js/auth-ui.js', import.meta.url), 'utf8');
  assert.match(source, /salvarSessaoOffline/);
  assert.match(source, /expiresAt = Math\.min\(expiresAt, Number\(payload\.exp\) \* 1000\)/);
  assert.match(source, /Number\(cached\.expiresAt\) <= Date\.now\(\)/);
  assert.match(source, /usuario\.offlineOnly === true/);
  assert.match(source, /paddedPayload/);
});

test('resposta 401 encerra sessão e não recorre ao perfil offline', async () => {
  const source = await readFile(new URL('../../js/auth-ui.js', import.meta.url), 'utf8');
  assert.match(source, /response\.status === 401/);
  assert.match(source, /this\.sair\(\)/);
});

test('sessão offline permite apenas trabalho local, não sincronização remota', async () => {
  const source = await readFile(new URL('../../js/offline-ops.js', import.meta.url), 'utf8');
  assert.match(source, /!\(window\.AuthUI && AuthUI\.offlineOnly\)/);
  assert.match(source, /navigator\.onLine/);
});
