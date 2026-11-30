import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../../js/auth-ui.js', import.meta.url), 'utf8');
const config = fs.readFileSync(new URL('../../js/config.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const server = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');

test('autenticação real começa no fluxo SMUP e valida state antes da troca do código', () => {
  assert.match(source, /entrarComSmup/);
  assert.match(source, /smuploc_smup_oauth_state/);
  assert.match(source, /stateRecebido !== stateEsperado/);
  assert.match(source, /api\/auth\/smup\/exchange/);
  assert.doesNotMatch(source, /auth\/bootstrap\/send-code|auth\/first-access/);
});

test('SMUPLOC não oferece login independente nem cadastro de administrador', () => {
  assert.match(html, /auth-smup-login/);
  assert.doesNotMatch(html, /auth-login-form|auth-first-access-form|auth-admin-email|auth-new-password/);
  assert.doesNotMatch(source, /auth\/auth\/login|auth\/first-access/);
});

test('demonstração local só pode ser habilitada em localhost', () => {
  assert.match(config, /allowLocalDemo: \['localhost', '127\.0\.0\.1', '\[::1\]'\]/);
  assert.match(source, /allowLocalDemo !== true/);
  assert.match(source, /allowLocalDemo !== true/);
});

test('não existe fallback inseguro para geração do state', () => {
  assert.match(source, /crypto\.getRandomValues/);
  assert.doesNotMatch(source, /Math\.random\(\).*state/);
});

test('backend bloqueia login local e cadastro de usuários', () => {
  assert.match(server, /api\/auth\/login',[\s\S]*?status\(410\)/);
  assert.match(server, /api\/users',[\s\S]*?status\(410\)/);
  assert.doesNotMatch(server, /BOOTSTRAP_ADMIN_EMAIL|BOOTSTRAP_ADMIN_PASSWORD|bcrypt\.compare/);
});

test('API exige permissões explícitas emitidas no token SMUP', () => {
  assert.match(server, /Array\.isArray\(payload\.permissions\)/);
  assert.match(server, /payload\.permissions\.includes\(permission\)/);
  assert.match(server, /auth\(\['environment\.read'\]\)/);
  assert.match(server, /auth\(\['asset\.delete'\]\)/);
});
