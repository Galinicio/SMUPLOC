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


test('todas as rotas de dados permanecem bloqueadas sem identidade institucional', async () => {
  process.env.NODE_ENV = 'test';
  const { app } = await import('../index.js');
  const server = await new Promise(resolve => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const cases = [
      ['GET', '/api/smup/status'],
      ['GET', '/api/smup/objects'],
      ['GET', '/api/smup/objects/1/data'],
      ['GET', '/api/smup/objects/1/history?dateInit=10&dateEnd=20'],
      ['GET', '/api/me'],
      ['GET', '/api/environments'],
      ['POST', '/api/environments'],
      ['GET', '/api/environments/room/assets'],
      ['GET', '/api/environments/room/map'],
      ['PUT', '/api/environments/room/map'],
      ['GET', '/api/environments/room/map'],
      ['PUT', '/api/environments/room/map'],
      ['POST', '/api/assets'],
      ['PATCH', '/api/assets/a1'],
      ['DELETE', '/api/assets/a1'],
      ['GET', '/api/offline/records?environmentId=room'],
      ['POST', '/api/offline/sync']
    ];
    for (const [method, path] of cases) {
      const response = await fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'GET' ? undefined : '{}'
      });
      assert.equal(response.status, 503, method + ' ' + path + ' must fail closed');
      const body = await response.json();
      assert.equal(body.code, 'INSTITUTIONAL_AUTH_PENDING');
    }
    const forged = await fetch(base + '/api/smup/objects', {
      headers: { Authorization: 'Bearer forged-local-token' }
    });
    assert.equal(forged.status, 503);
    assert.equal((await forged.json()).code, 'INSTITUTIONAL_AUTH_PENDING');

    const login = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
    });
    assert.equal(login.status, 410);
    assert.equal((await login.json()).code, 'LOCAL_AUTH_DISABLED');
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
