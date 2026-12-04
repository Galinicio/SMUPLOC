import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../../js/api-client.js', import.meta.url), 'utf8');

test('cliente API fica desativado quando não há URL configurada', () => {
  const store = new Map();
  const context = {
    window: { SMUPLOC_CONFIG: {} },
    sessionStorage: {
      getItem: key => store.get(key) || null,
      setItem: (key, value) => store.set(key, value),
      removeItem: key => store.delete(key)
    }
  };
  vm.runInNewContext(source + String.fromCharCode(10) + 'globalThis.__api = SmupLocApi;', context);
  assert.equal(context.__api.configurado(), false);
  assert.equal(context.__api.autenticado(), false);
  assert.equal(typeof context.__api.login, 'undefined');
  assert.doesNotMatch(source, /\/api\/auth\/login/);
});

test('cliente API restaura o token da sessão oficial e limpa ao sair', () => {
  const store = new Map();
  store.set('smuploc_api_token', 'token-oficial');
  const context = {
    window: { SMUPLOC_CONFIG: { apiBaseUrl: 'https://api.example.test/' } },
    sessionStorage: {
      getItem: key => store.get(key) || null,
      setItem: (key, value) => store.set(key, value),
      removeItem: key => store.delete(key)
    }
  };
  vm.runInNewContext(source + String.fromCharCode(10) + 'globalThis.__api = SmupLocApi;', context);
  assert.equal(context.__api.token, 'token-oficial');
  context.__api.logout();
  assert.equal(store.has('smuploc_api_token'), false);
});
