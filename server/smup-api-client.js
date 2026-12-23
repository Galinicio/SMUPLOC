const API_BASE = 'https://smupweb.com.br/smupweb';

export function createSmupApiClient({
  username = process.env.SMUP_API_USERNAME,
  password = process.env.SMUP_API_PASSWORD,
  fetchImpl = fetch,
  baseUrl = API_BASE,
  timeoutMs = 15000
} = {}) {
  let token = null;
  let tokenAt = 0;
  let loginPromise = null;

  async function login(force = false) {
    if (!username || !password) {
      const error = new Error('Integração smuP não configurada no servidor.');
      error.code = 'SMUP_NOT_CONFIGURED';
      throw error;
    }
    if (!force && token && Date.now() - tokenAt < 5 * 60 * 1000) return token;
    if (loginPromise) return loginPromise;
    loginPromise = (async () => {
      const response = await fetchImpl(baseUrl + '/app/user/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ USER_NAME_ACC: username, PASSWORD: password }),
        signal: AbortSignal.timeout(timeoutMs)
      });
      const body = await response.json().catch(() => ({}));
      const nextToken = body?.data?.TOKEN_SESSION;
      if (!response.ok || body?.success !== true || typeof nextToken !== 'string' || !nextToken) {
        const error = new Error('Não foi possível autenticar na API smuP.');
        error.code = 'SMUP_AUTH_FAILED';
        throw error;
      }
      token = nextToken;
      tokenAt = Date.now();
      return token;
    })();
    try { return await loginPromise; }
    finally { loginPromise = null; }
  }

  async function post(path, payload, retried = false) {
    const bearer = await login();
    const response = await fetchImpl(baseUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + bearer },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs)
    });
    const body = await response.json().catch(() => ({}));
    if (response.status === 401 && !retried) {
      token = null;
      tokenAt = 0;
      await login(true);
      return post(path, payload, true);
    }
    if (!response.ok || body?.success !== true) {
      const error = new Error('A API smuP não conseguiu concluir a consulta solicitada.');
      error.code = response.status === 401 ? 'SMUP_AUTH_FAILED' : 'SMUP_UPSTREAM_ERROR';
      error.status = response.status;
      throw error;
    }
    return body.data;
  }

  return {
    configured: () => Boolean(username && password),
    listObjects: () => post('/app/object/getObjs', {}),
    getObjectData: id => post('/app/object/getObjData', { ID_OBJ: id }),
    getObjectHistory: (id, dateInit, dateEnd) =>
      post('/app/object/getAllObjData', { ID_OBJ: id, DATE_INIT: dateInit, DATE_END: dateEnd })
  };
}
