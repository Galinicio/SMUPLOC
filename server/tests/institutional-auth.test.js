import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');

test('recursos locais continuam bloqueados até autorização institucional completa', () => {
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
      ['GET', '/api/me'],
      ['GET', '/api/environments'],
      ['POST', '/api/environments'],
      ['GET', '/api/environments/room/assets'],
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
    assert.equal(forged.status, 401);
    assert.equal((await forged.json()).code, 'SMUP_LOGIN_REQUIRED');

    const smupSession = await fetch(base + '/api/smup/session');
    assert.equal(smupSession.status, 401);
    assert.equal((await smupSession.json()).code, 'SMUP_LOGIN_REQUIRED');

    const readerPage = await fetch(base + '/reader.html');
    assert.equal(readerPage.status, 200);
    assert.match(await readerPage.text(), /Escanear QR Code/);
    const privateServerSource = await fetch(base + '/server/index.js');
    assert.equal(privateServerSource.status, 404);

    const invalidSmupLogin = await fetch(base + '/api/smup/session', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
    });
    assert.equal(invalidSmupLogin.status, 400);

    const login = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
    });
    assert.equal(login.status, 410);
    assert.equal((await login.json()).code, 'LOCAL_AUTH_DISABLED');
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});


test('sessão individual SMUP protege consultas e filtra campos sensíveis', async () => {
  process.env.NODE_ENV = 'test';
  const { app } = await import('../index.js');
  const originalFetch = globalThis.fetch;
  const upstreamCalls = [];
  globalThis.fetch = async (url, options = {}) => {
    if (String(url).startsWith('https://smupweb.com.br/smupweb/')) {
      upstreamCalls.push({ url: String(url), options });
      if (String(url).endsWith('/app/user/login')) {
        return new Response(JSON.stringify({ success: true, data: { TOKEN_SESSION: 'upstream-secret-token' } }), { status: 200 });
      }
      if (String(url).endsWith('/app/object/getObjs')) {
        return new Response(JSON.stringify({ success: true, data: [
          { ID_OBJ: 77, NAME_OBJ: 'Objeto permitido', CPF_OBJ: 'nao-deve-sair', PHONE_OBJ: 'nao-deve-sair' }
        ] }), { status: 200 });
      }
      if (String(url).endsWith('/app/object/getObjData')) {
        return new Response(JSON.stringify({ success: true, data: {
          '1': { icon: 'thermometer', symbol: '°C', description: 'Temperatura', current: 4.2, isOnline: true, lastAtt: 'agora', min: 0, max: 10, mean: 5, color: '#045c94', colorEvt: [] }
        } }), { status: 200 });
      }
    }
    return originalFetch(url, options);
  };
  const server = await new Promise(resolve => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const login = await fetch(base + '/api/smup/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'pilot-user', password: 'private-password' })
    });
    assert.equal(login.status, 200);
    const loginBody = await login.json();
    assert.equal(loginBody.authenticated, true);
    assert.equal(loginBody.objectCount, 1);
    assert.doesNotMatch(JSON.stringify(loginBody), /upstream-secret-token|private-password/);
    const cookie = login.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie);
    assert.match(login.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(login.headers.get('set-cookie'), /SameSite=Strict/i);

    const objectsResponse = await fetch(base + '/api/smup/objects', { headers: { Cookie: cookie } });
    assert.equal(objectsResponse.status, 200);
    const objectsBody = await objectsResponse.json();
    assert.equal(objectsBody.items[0].ID_OBJ, 77);
    assert.doesNotMatch(JSON.stringify(objectsBody), /CPF_OBJ|PHONE_OBJ|nao-deve-sair/);

    const dataResponse = await fetch(base + '/api/smup/objects/77/data', { headers: { Cookie: cookie } });
    assert.equal(dataResponse.status, 200);
    const dataBody = await dataResponse.json();
    assert.equal(dataBody.sensors.length, 1);
    assert.equal(dataBody.sensors[0].current, 4.2);
    assert.equal(dataBody.sensors[0].description, 'Temperatura');
    assert.equal(dataBody.sensors[0].symbol, '°C');
    assert.equal(dataBody.sensors[0].min, 0);
    assert.equal(dataBody.sensors[0].max, 10);
    assert.equal(dataBody.sensors[0].mean, 5);

    const forbidden = await fetch(base + '/api/smup/objects/78/data', { headers: { Cookie: cookie } });
    assert.equal(forbidden.status, 404);
    assert.equal((await forbidden.json()).code, 'SMUP_OBJECT_NOT_IN_ACCOUNT');
    assert.equal(upstreamCalls.filter(call => call.url.endsWith('/app/object/getObjData')).length, 1);

    const logout = await fetch(base + '/api/smup/session', { method: 'DELETE', headers: { Cookie: cookie } });
    assert.equal(logout.status, 204);
    const afterLogout = await fetch(base + '/api/smup/objects', { headers: { Cookie: cookie } });
    assert.equal(afterLogout.status, 401);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
