import test from 'node:test';
import assert from 'node:assert/strict';
import { createSmupUserClient } from '../smup-user-client.js';

test('autentica com credencial individual e usa o token somente no servidor', async () => {
  const calls = [];
  const client = createSmupUserClient({
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith('/app/user/login')) {
        return new Response(JSON.stringify({ success: true, data: { TOKEN_SESSION: 'private-token' } }), { status: 200 });
      }
      return new Response(JSON.stringify({ success: true, data: [{ ID_OBJ: 7 }] }), { status: 200 });
    }
  });
  await client.authenticate('funcionario', 'senha-nao-persistida');
  const objects = await client.listObjects();
  assert.equal(objects[0].ID_OBJ, 7);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.headers.Authorization, 'Bearer private-token');
  assert.equal(JSON.parse(calls[0].options.body).USER_NAME_ACC, 'funcionario');
  assert.equal(client.isAuthenticated(), true);
});

test('consulta getObjData envia somente o ID_OBJ validado', async () => {
  let requestBody;
  const client = createSmupUserClient({
    fetchImpl: async (url, options) => {
      if (url.endsWith('/app/user/login')) {
        return new Response(JSON.stringify({ success: true, data: { TOKEN_SESSION: 'token' } }), { status: 200 });
      }
      requestBody = JSON.parse(options.body);
      return new Response(JSON.stringify({ success: true, data: [{ description: 'Sensor', current: 4.2 }] }), { status: 200 });
    }
  });
  await client.authenticate('u', 'p');
  const data = await client.getObjectData(7);
  assert.deepEqual(requestBody, { ID_OBJ: 7 });
  assert.equal(data[0].current, 4.2);
  assert.throws(() => client.getObjectData(0), /ID_OBJ/);
});

test('token recusado invalida a sessão e exige novo login', async () => {
  const client = createSmupUserClient({
    fetchImpl: async url => url.endsWith('/app/user/login')
      ? new Response(JSON.stringify({ success: true, data: { TOKEN_SESSION: 'token' } }), { status: 200 })
      : new Response('{}', { status: 401 })
  });
  await client.authenticate('u', 'p');
  await assert.rejects(client.listObjects(), error => error.code === 'SMUP_SESSION_EXPIRED');
  assert.equal(client.isAuthenticated(), false);
});

test('não autentica se a API não devolver TOKEN_SESSION', async () => {
  const client = createSmupUserClient({
    fetchImpl: async () => new Response(JSON.stringify({ success: true, data: {} }), { status: 200 })
  });
  await assert.rejects(client.authenticate('u', 'p'), error => error.code === 'SMUP_LOGIN_REJECTED');
  assert.equal(client.isAuthenticated(), false);
});
