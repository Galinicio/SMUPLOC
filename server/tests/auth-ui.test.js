import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../../js/auth-ui.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

test('primeiro acesso direciona ao suporte interno da SMUP', () => {
  assert.match(html, /Primeiro acesso\? Entre em contato com o suporte interno da SMUP\./);
  assert.doesNotMatch(html, /auth-first-access-form|auth-admin-email|auth-email-code|auth-show-first/);
  assert.doesNotMatch(source, /auth\/bootstrap\/send-code|auth\/first-access|primeiroAcesso|enviarCodigo/);
});

test('login usa credenciais autorizadas e não oferece bootstrap administrativo', () => {
  assert.match(html, /id="auth-login-form"/);
  assert.match(html, /Identificação de acesso/);
  assert.match(html, /Senha da conta autorizada/);
  assert.doesNotMatch(html, /placeholder="admin"|Configurar administrador|Ativar administrador/);
  assert.doesNotMatch(source, /password\s*[:=]\s*['"]admin['"]/i);
  assert.match(source, /apiBaseUrl/);
  assert.match(source, /api\/auth\/login/);
});
