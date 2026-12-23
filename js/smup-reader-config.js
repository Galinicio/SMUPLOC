// URL pública do backend: preencher somente depois que o serviço API for criado no Render.
// Este arquivo nunca deve conter senha, TOKEN_SESSION ou qualquer outro segredo.
(() => {
  const localHost = ['localhost', '127.0.0.1'].includes(location.hostname);
  window.SMUPLOC_READER_CONFIG = Object.freeze({
    apiBaseUrl: localHost ? 'http://localhost:10000' : ''
  });
})();
