import test from 'node:test';
import assert from 'node:assert/strict';
import { createSmupApiClient } from '../smup-api-client.js';

test('cliente smuP autentica no servidor e lista objetos com Bearer token', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith('/app/user/login')) return new Response(JSON.stringify({ success: true, data: { TOKEN_SESSION: 'jwt-secret-test' } }), { status: 200 });
    return new Response(JSON.stringify({ success: true, data: [{ ID_OBJ: 12, NAME_OBJ: 'Objeto teste' }] }), { status: 200 });
  };
  const client = createSmupApiClient({ username: 'test-user', password: 'test-password', fetchImpl });
  const objects = await client.listObjects();
  assert.equal(objects[0].ID_OBJ, 12);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url.endsWith('/app/user/login'), true);
  assert.equal(JSON.parse(calls[0].options.body).USER_NAME_ACC, 'test-user');
  assert.equal(calls[1].options.headers.Authorization, 'Bearer jwt-secret-test');
  assert.deepEqual(JSON.parse(calls[1].options.body), {});
});

test('cliente smuP envia ID_OBJ e timestamps para resumo e histórico', async () => {
  const bodies = [];
  const fetchImpl = async (url, options) => {
    if (url.endsWith('/app/user/login')) return new Response(JSON.stringify({ success: true, data: { TOKEN_SESSION: 'token' } }), { status: 200 });
    bodies.push(JSON.parse(options.body));
    return new Response(JSON.stringify({ success: true, data: {} }), { status: 200 });
  };
  const client = createSmupApiClient({ username: 'u', password: 'p', fetchImpl });
  await client.getObjectData(55);
  await client.getObjectHistory(55, 1700000000, 1700003600);
  assert.deepEqual(bodies, [
    { ID_OBJ: 55 },
    { ID_OBJ: 55, DATE_INIT: 1700000000, DATE_END: 1700003600 }
  ]);
});

test('cliente smuP não funciona sem credenciais no servidor', async () => {
  const client = createSmupApiClient({ username: '', password: '', fetchImpl: async () => { throw new Error('não deveria chamar'); } });
  assert.equal(client.configured(), false);
  await assert.rejects(client.listObjects(), error => error.code === 'SMUP_NOT_CONFIGURED');
});
