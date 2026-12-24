// Em produção, frontend e API são servidos pela mesma origem do Web Service.
// O Static Site antigo não possui backend e mantém o leitor desativado.
(() => {
  const localHost = ['localhost', '127.0.0.1'].includes(location.hostname);
  const legacyStaticHost = location.hostname === 'smuploc-piloto.onrender.com';
  window.SMUPLOC_READER_CONFIG = Object.freeze({
    apiBaseUrl: localHost ? 'http://localhost:10000' : (legacyStaticHost ? '' : location.origin)
  });
})();
