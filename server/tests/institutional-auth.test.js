import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');

test('backend permanece fechado até autenticação institucional oficial', () => {
  assert.match(source, /INSTITUTIONAL_AUTH_PENDING/);
  assert.match(source, /LOCAL_AUTH_DISABLED/);
  assert.match(source, /status\(503\)/);
  assert.match(source, /status\(410\)/);
});

test('backend não cria administrador nem autentica por senha local', () => {
  assert.doesNotMatch(source, /BOOTSTRAP_ADMIN_EMAIL|BOOTSTRAP_ADMIN_PASSWORD/);
  assert.doesNotMatch(source, /bcrypt\.compare|jwt\.sign|jwt\.verify/);
  assert.doesNotMatch(source, /import bcrypt/);
  assert.doesNotMatch(source, /import jwt/);
});

test('servidor pode iniciar sem banco enquanto os recursos protegidos seguem bloqueados', () => {
  assert.match(source, /const pool = databaseUrl \? new Pool/);
  assert.match(source, /database: 'not-configured'/);
});
