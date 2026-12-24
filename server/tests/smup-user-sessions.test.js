import test from 'node:test';
import assert from 'node:assert/strict';
import { createSmupUserSessionStore, readCookie, SMUP_SESSION_COOKIE } from '../smup-user-sessions.js';

test('sessão usa identificador opaco, expira e encerra o cliente', () => {
  let now = 1000;
  let loggedOut = false;
  const store = createSmupUserSessionStore({ ttlMs: 100, now: () => now });
  const created = store.create({ logout: () => { loggedOut = true; } });
  assert.equal(created.id.length >= 40, true);
  assert.ok(store.get(created.id));
  now = 1200;
  assert.equal(store.get(created.id), null);
  assert.equal(loggedOut, true);
});

test('logout remove sessão e encerra token em memória', () => {
  let loggedOut = false;
  const store = createSmupUserSessionStore();
  const { id } = store.create({ logout: () => { loggedOut = true; } });
  assert.equal(store.destroy(id), true);
  assert.equal(store.get(id), null);
  assert.equal(loggedOut, true);
});

test('leitor de cookie encontra somente o cookie esperado', () => {
  assert.equal(readCookie('a=1; ' + SMUP_SESSION_COOKIE + '=abc%2F123', SMUP_SESSION_COOKIE), 'abc/123');
  assert.equal(readCookie('a=1', SMUP_SESSION_COOKIE), null);
});


test('sessão padrão tem validade absoluta de três horas', () => {
  let now = 5000;
  let loggedOut = false;
  const store = createSmupUserSessionStore({ now: () => now });
  const created = store.create({ logout: () => { loggedOut = true; } });
  assert.equal(created.expiresAt - now, 3 * 60 * 60 * 1000);
  now += 3 * 60 * 60 * 1000 + 1;
  assert.equal(store.get(created.id), null);
  assert.equal(loggedOut, true);
});
