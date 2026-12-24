import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const reader = await readFile(new URL('../../js/smup-reader.js', import.meta.url), 'utf8');
const page = await readFile(new URL('../../reader.html', import.meta.url), 'utf8');
const config = await readFile(new URL('../../js/smup-reader-config.js', import.meta.url), 'utf8');

test('leitor usa cookie HttpOnly e nunca guarda credenciais ou TOKEN_SESSION no navegador', () => {
  assert.match(reader, /credentials:\s*'include'/);
  assert.doesNotMatch(reader, /localStorage|sessionStorage|TOKEN_SESSION|Authorization\s*:/);
  assert.match(reader, /password.*value\s*=\s*''/);
});

test('leitor só consulta ID_OBJ explícito e rejeita associação aproximada', () => {
  assert.match(reader, /SmupQrResolver\.resolveObjectId/);
  assert.match(reader, /ID_OBJ/);
  assert.match(reader, /não faremos associação por aproximação/i);
});

test('câmera só é solicitada após clique e exige contexto seguro', () => {
  assert.match(reader, /camera-start.*addEventListener\('click', startCamera\)/);
  assert.match(reader, /window\.isSecureContext/);
  assert.match(reader, /loadJsQr/);
  assert.match(reader, /window\.jsQR/);
  assert.match(reader, /facingMode:\s*\{\s*ideal:\s*'environment'\s*\}/);
});

test('página do leitor informa somente leitura e configura backend sem segredos', () => {
  assert.match(page, /CONSULTA SEGURA · SOMENTE LEITURA/);
  assert.match(page, /js\/smup-reader-config\.js/);
  assert.match(config, /apiBaseUrl/);
  assert.doesNotMatch(config, /PASSWORD|TOKEN_SESSION|SECRET/i);
});
