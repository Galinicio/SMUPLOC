import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../../js/auth-ui.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

test('frontend reboot opera em demonstracao local sem carregar autenticao antiga', () => {
  assert.match(html, /Demonstracao ficticia/);
  assert.match(html, /cadastros demonstrativos locais|Demonstracao ficticia/i);
  assert.doesNotMatch(html, /auth-gate|auth-local-demo|auth-login-form|auth-username|auth-password/);
  assert.doesNotMatch(html, /auth-first-access-form|auth-admin-email|auth-email-code|auth-show-first/);
  assert.doesNotMatch(html, /js\/auth-ui\.js/);
  assert.doesNotMatch(source, /auth\/bootstrap\/send-code|auth\/first-access|auth\/login|primeiroAcesso|enviarCodigo/);
});

test('demonstracao local nao oferece bootstrap administrativo nem acesso remoto', () => {
  assert.match(html, /id="equipment-grid"/);
  assert.doesNotMatch(html, /placeholder="admin"|Configurar administrador|Ativar administrador/);
  assert.doesNotMatch(html, /api-client\.js|auth-ui\.js/);
  assert.doesNotMatch(source, /password\s*[:=]\s*['"]admin['"]/i);
  assert.match(source, /apiBaseUrl/);
});

function createAuthUI(apiBaseUrl = '') {
  const elements = new Map();
  let cameraAccessPrompted = false;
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
    CameraAccessModule: { mostrar() { cameraAccessPrompted = true; } },
    sessionStorage: { getItem: () => null, removeItem() {} }
  };
  vm.runInNewContext(`${source}\nglobalThis.authUIUnderTest = AuthUI;`, sandbox);
  sandbox.authUIUnderTest.init();
  return { authUI: sandbox.authUIUnderTest, elements, cameraAccessPrompted: () => cameraAccessPrompted };
}

test('sem API, abre direto na demonstração local sem bloquear com gate ou câmera', () => {
  const { authUI, elements, cameraAccessPrompted } = createAuthUI();
  assert.equal(elements.has('auth-login-form'), false);
  assert.equal(elements.get('auth-local-demo').hidden, false);
  assert.equal(elements.get('auth-demo-note').hidden, false);
  assert.equal(elements.get('auth-provider-note').hidden, true);
  assert.equal(elements.get('auth-gate').hidden, true);
  assert.equal(authUI.modoLocal, true);
  assert.equal(authUI.usuario.name, 'Demonstração sem login');
  assert.equal(elements.get('perfil-acoes').textContent, 'Demonstração local · dados salvos neste dispositivo');
  assert.equal(cameraAccessPrompted(), false);
});

test('com API configurada, aguarda a autenticação SMUP e bloqueia a demonstração', () => {
  const { authUI, elements } = createAuthUI('https://api.example.test');
  assert.equal(elements.has('auth-login-form'), false);
  assert.equal(elements.get('auth-local-demo').hidden, true);
  assert.equal(elements.get('auth-demo-note').hidden, true);
  assert.equal(elements.get('auth-provider-note').hidden, false);
  assert.equal(elements.get('auth-gate').hidden, false);
  assert.equal(authUI.modoLocal, false);

  authUI.entrarLocal();
  assert.equal(authUI.modoLocal, false);
  assert.match(elements.get('auth-message').textContent, /API estiver configurada/);
});
