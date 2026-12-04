import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../../js/auth-ui.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

test('frontend não oferece login avulso e aguarda o fluxo oficial da SMUP', () => {
  assert.doesNotMatch(html, /auth-login-form|auth-username|auth-password/);
  assert.match(html, /aplicativo SMUP ou bot oficial/);
  assert.doesNotMatch(html, /auth-first-access-form|auth-admin-email|auth-email-code|auth-show-first/);
  assert.doesNotMatch(source, /auth\/bootstrap\/send-code|auth\/first-access|auth\/login|primeiroAcesso|enviarCodigo/);
});

test('demonstração sem login não oferece bootstrap administrativo', () => {
  assert.match(html, /id="auth-local-demo"/);
  assert.doesNotMatch(html, /placeholder="admin"|Configurar administrador|Ativar administrador/);
  assert.doesNotMatch(source, /password\s*[:=]\s*['"]admin['"]/i);
  assert.match(source, /apiBaseUrl/);
});

function createAuthUI(apiBaseUrl = '') {
  const elements = new Map();
  const getElement = id => {
    if (!elements.has(id)) elements.set(id, {
      hidden: false,
      textContent: '',
      dataset: {},
      addEventListener() {}
    });
    return elements.get(id);
  };
  const sandbox = {
    window: {
      SMUPLOC_CONFIG: apiBaseUrl ? { apiBaseUrl } : {},
      addEventListener() {}
    },
    document: {
      getElementById: getElement,
      querySelectorAll: () => [],
      addEventListener() {},
      body: { classList: { add() {}, remove() {}, toggle() {} } }
    },
    sessionStorage: { getItem: () => null, removeItem() {} }
  };
  vm.runInNewContext(`${source}\nglobalThis.authUIUnderTest = AuthUI;`, sandbox);
  sandbox.authUIUnderTest.init();
  return { authUI: sandbox.authUIUnderTest, elements };
}

test('sem API, demonstração entra sem login e informa que os dados são locais', () => {
  const { authUI, elements } = createAuthUI();
  assert.equal(elements.has('auth-login-form'), false);
  assert.equal(elements.get('auth-local-demo').hidden, false);
  assert.equal(elements.get('auth-demo-note').hidden, false);
  assert.equal(elements.get('auth-provider-note').hidden, true);

  assert.doesNotThrow(() => authUI.entrarLocal());
  assert.equal(authUI.modoLocal, true);
  assert.equal(authUI.usuario.name, 'Demonstração sem login');
});

test('com API configurada, aguarda a autenticação SMUP e bloqueia a demonstração', () => {
  const { authUI, elements } = createAuthUI('https://api.example.test');
  assert.equal(elements.has('auth-login-form'), false);
  assert.equal(elements.get('auth-local-demo').hidden, true);
  assert.equal(elements.get('auth-demo-note').hidden, true);
  assert.equal(elements.get('auth-provider-note').hidden, false);

  authUI.entrarLocal();
  assert.equal(authUI.modoLocal, false);
  assert.match(elements.get('auth-message').textContent, /API estiver configurada/);
});
