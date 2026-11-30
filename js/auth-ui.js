/**
 * Autenticação federada SMUP.
 * O SMUP/Telegram autentica a pessoa; o SMUP é a fonte de perfil, hierarquia e permissões.
 * O navegador recebe apenas um código temporário e troca esse código por sessão no backend.
 */
const AuthUI = {
  usuario: null,
  modoLocal: false,

  mensagem(texto, erro = false) {
    const el = document.getElementById('auth-message');
    if (!el) return;
    el.textContent = texto;
    el.dataset.state = erro ? 'error' : 'info';
  },

  init() {
    const gate = document.getElementById('auth-gate');
    if (!gate) return;
    document.getElementById('auth-smup-login')?.addEventListener('click', () => this.entrarComSmup());
    const config = window.SMUPLOC_CONFIG || {};
    const demoButton = document.getElementById('auth-local-demo');
    if (demoButton) {
      demoButton.hidden = config.allowLocalDemo !== true;
      demoButton.style.display = config.allowLocalDemo === true ? '' : 'none';
      if (config.allowLocalDemo === true) demoButton.addEventListener('click', () => this.entrarLocal());
    }
    document.getElementById('auth-logout')?.addEventListener('click', () => this.sair());
    this.alternar('login');
    gate.hidden = false;
    document.body.classList.add('auth-locked');
    this.processarRetornoSmup();
    const status = document.getElementById('auth-api-status');
    if (status) status.textContent = config.smupLoginUrl && config.smupApiBaseUrl
      ? 'Autenticação SMUP preparada'
      : 'Aguardando configuração da integração SMUP';
    if (config.smupApiBaseUrl && this.tokenPresente()) this.restaurarSessao(config.smupApiBaseUrl);
  },

  alternar(tela) {
    document.querySelectorAll('[data-auth-view]').forEach(el => { el.hidden = el.dataset.authView !== tela; });
    this.mensagem('');
  },

  tokenPresente() {
    try { return !!sessionStorage.getItem('smuploc_api_token'); } catch (_) { return false; }
  },

  async entrarComSmup() {
    const config = window.SMUPLOC_CONFIG || {};
    if (!config.smupLoginUrl || !config.smupApiBaseUrl) {
      return this.mensagem('A integração oficial ainda aguarda a URL de autenticação do SMUP e a URL da API de troca de código. Nenhuma credencial foi solicitada ou armazenada.', true);
    }
    try {
      if (!window.isSecureContext && !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) throw new Error('A autenticação exige uma conexão segura.');
      if (!window.crypto || typeof window.crypto.getRandomValues !== 'function') throw new Error('Este navegador não oferece geração criptográfica segura.');
      const bytes = new Uint8Array(32);
      window.crypto.getRandomValues(bytes);
      const state = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem('smuploc_smup_oauth_state', state);
      const retorno = new URL(window.location.href);
      retorno.search = '';
      retorno.hash = '';
      const destino = new URL(config.smupLoginUrl);
      const apiUrl = new URL(config.smupApiBaseUrl);
      const localHosts = ['localhost', '127.0.0.1', '[::1]'];
      if (destino.protocol !== 'https:' && !(destino.protocol === 'http:' && localHosts.includes(destino.hostname))) throw new Error('A URL de autenticação do SMUP deve usar HTTPS.');
      if (apiUrl.protocol !== 'https:' && !(apiUrl.protocol === 'http:' && localHosts.includes(apiUrl.hostname))) throw new Error('A API de autenticação deve usar HTTPS.');
      destino.searchParams.set('client', 'smuploc');
      destino.searchParams.set('redirect_uri', retorno.toString());
      destino.searchParams.set('state', state);
      window.location.assign(destino.toString());
    } catch (error) {
      this.mensagem(error.message || 'Não foi possível iniciar a autenticação do SMUP. Verifique a configuração da integração.', true);
    }
  },

  async processarRetornoSmup() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('smup_code');
    if (!code) return;
    const stateRecebido = params.get('state');
    let stateEsperado = null;
    try {
      stateEsperado = sessionStorage.getItem('smuploc_smup_oauth_state');
      sessionStorage.removeItem('smuploc_smup_oauth_state');
    } catch (_) {}
    window.history.replaceState({}, document.title, window.location.pathname);
    if (!stateEsperado || !stateRecebido || stateRecebido !== stateEsperado) {
      return this.mensagem('Retorno de autenticação inválido ou expirado. Inicie o acesso novamente.', true);
    }
    const config = window.SMUPLOC_CONFIG || {};
    const base = String(config.smupApiBaseUrl || '').replace(/\/+$/, '');
    if (!base) return this.mensagem('A API do SMUP ainda não está configurada.', true);
    try {
      const response = await fetch(base + '/api/auth/smup/exchange', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, redirectUri: window.location.origin + window.location.pathname })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.token || !data.user) throw new Error(data.error || 'O SMUP não confirmou a autenticação.');
      const role = String(data.user.role || data.user.perfil || '').toLowerCase();
      const roleMap = { admin: 'admin', administrador: 'admin', manager: 'gestor', gestor: 'gestor', technician: 'tecnico', tecnico: 'tecnico', client: 'cliente', cliente: 'cliente' };
      if (!roleMap[role]) throw new Error('O SMUP autenticou a conta, mas retornou um perfil ainda não reconhecido pelo SMUPLOC.');
      sessionStorage.setItem('smuploc_api_token', data.token);
      if (window.SmupLocApi) {
        SmupLocApi.token = data.token;
        SmupLocApi.baseUrl = base;
      }
      this.ativarSessao({ ...data.user, role, permissions: data.permissions || data.user.permissions || [], hierarchy: data.hierarchy || data.user.hierarchy || null }, false);
    } catch (error) {
      this.mensagem(error.message || 'Falha ao concluir a autenticação federada.', true);
    }
  },

  async restaurarSessao(base) {
    try {
      const token = sessionStorage.getItem('smuploc_api_token');
      const response = await fetch(String(base).replace(/\/+$/, '') + '/api/me', {
        headers: { Authorization: 'Bearer ' + token }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.user) throw new Error('Sessão expirada.');
      const role = String(data.user.role || data.user.perfil || '').toLowerCase();
      if (!['admin','administrador','manager','gestor','technician','tecnico','client','cliente'].includes(role)) throw new Error('Perfil não reconhecido.');
      if (window.SmupLocApi) { SmupLocApi.token = token; SmupLocApi.baseUrl = String(base).replace(/\/+$/, ''); }
      this.ativarSessao({ ...data.user, role, permissions: data.permissions || data.user.permissions || [], hierarchy: data.hierarchy || data.user.hierarchy || null }, false);
    } catch (_) {
      try { sessionStorage.removeItem('smuploc_api_token'); } catch (e) {}
    }
  },

  entrarLocal() {
    if ((window.SMUPLOC_CONFIG || {}).allowLocalDemo !== true) {
      return this.mensagem('A demonstração local está desabilitada neste ambiente. Entre pelo fluxo oficial do SMUP/Telegram.', true);
    }
    this.modoLocal = true;
    this.ativarSessao({ name: 'Demonstração local', role: 'client', permissions: [] }, true);
  },

  ativarSessao(usuario, local) {
    this.usuario = usuario;
    this.modoLocal = local;
    document.body.classList.toggle('smuploc-demo-session', !!local);
    const role = String(usuario.role || '').toLowerCase();
    const papel = local ? 'cliente' : ({ admin: 'admin', administrador: 'admin', manager: 'gestor', gestor: 'gestor', technician: 'tecnico', tecnico: 'tecnico', client: 'cliente', cliente: 'cliente' }[role]);
    if (!papel) return this.mensagem('Perfil não autorizado ou não reconhecido. Solicite ao gestor do SMUP a revisão do seu acesso.', true);
    if (window.State) State.setPerfil(papel);
    document.getElementById('auth-gate').hidden = true;
    document.body.classList.remove('auth-locked');
    document.getElementById('auth-session-label').textContent = local
      ? 'Modo demonstração'
      : (usuario.name || usuario.username || usuario.email || 'Usuário');
    document.getElementById('auth-session-actions').hidden = false;
    const selector = document.getElementById('perfil-select');
    if (selector) selector.disabled = true;
  },

  sair() {
    try {
      sessionStorage.removeItem('smuploc_api_token');
      sessionStorage.removeItem('smuploc_smup_oauth_state');
    } catch (_) {}
    if (window.SmupLocApi) SmupLocApi.logout();
    this.usuario = null;
    this.modoLocal = false;
    document.body.classList.remove('smuploc-demo-session');
    document.getElementById('auth-session-actions').hidden = true;
    document.getElementById('auth-gate').hidden = false;
    document.body.classList.add('auth-locked');
    this.alternar('login');
  }
};
document.addEventListener('DOMContentLoaded', () => AuthUI.init());
