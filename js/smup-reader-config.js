// URL pública do backend: preencher somente depois que o serviço API for criado no Render.
// Este arquivo contém apenas configuração pública de endereço; não coloque dados de autenticação aqui.
(() => {
  const localHost = ['localhost', '127.0.0.1'].includes(location.hostname);
  const legacyStaticHost = location.hostname === 'smuploc-piloto.onrender.com';
  window.SMUPLOC_READER_CONFIG = Object.freeze({
    apiBaseUrl: localHost ? 'http://localhost:10000' : (legacyStaticHost ? '' : location.origin)
  });
})();
