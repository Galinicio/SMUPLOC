const API_BASE = 'https://smupweb.com.br/smupweb';

export function createSmupUserClient({ fetchImpl = fetch, baseUrl = API_BASE, timeoutMs = 15000 } = {}) {
  let token = null;
  let authenticated = false;
  let credentials = null;

  async function authenticate(username, password) {
    if (authenticated) throw new Error('Esta sessão já foi autenticada.');
    if (typeof username !== 'string' || !username.trim() ||
        typeof password !== 'string' || !password) {
      const error = new Error('Informe usuário e senha institucionais.');
      error.code = 'SMUP_INVALID_CREDENTIALS';
      throw error;
    }

    credentials = { username: username.trim(), password };
    try {
      const response = await fetchImpl(baseUrl + '/app/user/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          USER_NAME_ACC: credentials.username,
          PASSWORD: credentials.password
        }),
        signal: AbortSignal.timeout(timeoutMs)
      });
      const body = await response.json().catch(() => ({}));
      const nextToken = body?.data?.TOKEN_SESSION;
      if (!response.ok || body?.success !== true || typeof nextToken !== 'string' || !nextToken) {
        const error = new Error('A SMUP não aceitou a autenticação.');
        error.code = 'SMUP_LOGIN_REJECTED';
        error.status = response.status;
        throw error;
      }
      token = nextToken;
      authenticated = true;
      return true;
    } finally {
      // A senha e o usuário deixam de ser retidos pelo cliente assim que o login termina.
      credentials = null;
    }
  }

  async function post(path, payload) {
    if (!authenticated || !token) {
      const error = new Error('A sessão institucional não está ativa.');
      error.code = 'SMUP_SESSION_EXPIRED';
      throw error;
    }
    const response = await fetchImpl(baseUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs)
    });
    const body = await response.json().catch(() => ({}));
    if (response.status === 401) {
      logout();
      const error = new Error('A sessão da SMUP expirou ou foi revogada. Entre novamente.');
      error.code = 'SMUP_SESSION_EXPIRED';
      error.status = 401;
      throw error;
    }
    if (!response.ok || body?.success !== true) {
      const error = new Error('A SMUP não concluiu a consulta solicitada.');
      error.code = response.status === 403 ? 'SMUP_ACCESS_DENIED' : 'SMUP_UPSTREAM_ERROR';
      error.status = response.status;
      throw error;
    }
    return body.data;
  }

  function requireObjectId(id) {
    if (!Number.isSafeInteger(id) || id <= 0) throw new TypeError('ID_OBJ deve ser um inteiro positivo.');
    return id;
  }

  function logout() {
    token = null;
    credentials = null;
    authenticated = false;
  }

  return {
    authenticate,
    isAuthenticated: () => authenticated && Boolean(token),
    listObjects: () => post('/app/object/getObjs', {}),
    getObjectData: id => post('/app/object/getObjData', { ID_OBJ: requireObjectId(id) }),
    logout
  };
}
