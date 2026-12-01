/**
 * SMUPLOC Auth UI — interface preparada para API.
 * Sem API configurada, somente modo local de demonstração (perfil cliente).
 * Verificação de e-mail e autenticação dependem exclusivamente da API; nenhum código é validado no navegador.
 */
const AuthUI = {
  usuario: null,
  modoLocal: false,
  offlineOnly: false,
  salvarSessaoOffline(usuario, expiresIn = 28800, token = null) {
    try {
      const duration = Math.max(60, Math.min(28800, Number(expiresIn) || 28800));
      let expiresAt = Date.now() + duration * 1000;
      try {
        const encodedPayload = String(token || "").split(".")[1];
        if (!encodedPayload) throw new Error("Token ausente.");
        const normalizedPayload = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
        const paddedPayload = normalizedPayload + "=".repeat((4 - normalizedPayload.length % 4) % 4);
        const payload = JSON.parse(atob(paddedPayload));
        if (Number.isFinite(Number(payload.exp))) expiresAt = Math.min(expiresAt, Number(payload.exp) * 1000);
      } catch (_) {}
      sessionStorage.setItem("smuploc_offline_session", JSON.stringify({
        user: {
          id: usuario.id,
          organizationId: usuario.organizationId || usuario.organization_id || "",
          role: usuario.role,
          name: usuario.name || usuario.displayName || usuario.email || "Usuário"
        },
        expiresAt
      }));
    } catch (_) {}
  },
  lerSessaoOffline() {
    try {
      const cached = JSON.parse(sessionStorage.getItem("smuploc_offline_session") || "null");
      if (!cached || !cached.user || !cached.user.id || Number(cached.expiresAt) <= Date.now()) return null;
      return cached;
    } catch (_) { return null; }
  },
  mensagem(texto, erro = false) {
    const el = document.getElementById('auth-message');
    if (!el) return;
    el.textContent = texto;
    el.dataset.state = erro ? 'error' : 'info';
  },
  alternar(tela) {
    document.querySelectorAll('[data-auth-view]').forEach(el => { el.hidden = el.dataset.authView !== tela; });
    this.mensagem('');
  },
  init() {
    const gate = document.getElementById('auth-gate');
    if (!gate) return;
    const config = window.SMUPLOC_CONFIG || {};
    const api = String(config.apiBaseUrl || '').trim();
    const status = document.getElementById('auth-api-status');
    if (status) status.textContent = api ? 'API configurada · aguardando autenticação' : 'Modo protegido · API ainda não conectada';
    document.getElementById('auth-login-form')?.addEventListener('submit', e => this.entrar(e));
    document.getElementById('auth-local-demo')?.addEventListener('click', () => this.entrarLocal());
    document.getElementById('auth-logout')?.addEventListener('click', () => this.sair());
    this.alternar('login');
    gate.hidden = false;
    document.body.classList.add('auth-locked');
    if (api) window.addEventListener("online", () => {
      if (this.offlineOnly && this.tokenPresente()) this.restaurarSessao(api);
    });
    if (api && this.tokenPresente()) this.restaurarSessao(api);
  },
  tokenPresente() { try { return !!sessionStorage.getItem('smuploc_api_token'); } catch (_) { return false; } },
  async restaurarSessao(api) {
    try {
      const token = sessionStorage.getItem('smuploc_api_token');
      const response = await fetch(api.replace(/\/+$/, '') + '/api/me', { headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        this.sair();
        this.mensagem('Sessão expirada ou revogada. Entre novamente quando houver conexão.', true);
        return;
      }
      if (!response.ok || !data.user) throw new Error('A API não confirmou a sessão.');
      if (window.SmupLocApi) { SmupLocApi.token = token; SmupLocApi.baseUrl = api.replace(/\/+$/, ''); }
      this.salvarSessaoOffline(data.user, 28800, token);
      this.ativarSessao(data.user, false);
    } catch (error) {
      const cached = this.lerSessaoOffline();
      const networkUnavailable = typeof navigator !== "undefined" && navigator.onLine === false;
      if ((networkUnavailable || error instanceof TypeError) && cached) {
        this.ativarSessao({ ...cached.user, offlineOnly: true }, false);
        this.mensagem("Sessão offline limitada · é possível consultar e registrar trabalho local até a validade da sessão anterior.");
        return;
      }
      if (!cached || Number(cached.expiresAt) <= Date.now()) {
        try {
          sessionStorage.removeItem('smuploc_api_token');
          sessionStorage.removeItem('smuploc_offline_session');
        } catch (_) {}
      }
    }
  },
  async entrar(evento) {
    evento.preventDefault();
    const api = String((window.SMUPLOC_CONFIG || {}).apiBaseUrl || '').trim().replace(/\/+$/, '');
    if (!api) return this.mensagem('A autenticação real será liberada quando a API HTTPS estiver publicada. Use a demonstração local apenas para testar a interface.', true);
    const username = document.getElementById('auth-username').value.trim();
    const password = document.getElementById('auth-password').value;
    if (!username || !password) return this.mensagem('Informe usuário e senha.', true);
    try {
      const response = await fetch(api + '/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.token || !data.user) throw new Error(data.error || 'Não foi possível autenticar.');
      sessionStorage.setItem('smuploc_api_token', data.token);
      this.salvarSessaoOffline(data.user, data.expiresIn || 28800, data.token);
      if (window.SmupLocApi) { SmupLocApi.token = data.token; SmupLocApi.baseUrl = api; }
      this.ativarSessao(data.user, false);
    } catch (error) { this.mensagem(error.message || 'Falha de conexão com a API.', true); }
  },
  entrarLocal() {
    this.modoLocal = true;
    this.ativarSessao({ name: 'Demonstração local', role: 'client' }, true);
  },
  ativarSessao(usuario, local) {
    this.usuario = usuario;
    this.modoLocal = local;
    this.offlineOnly = !local && usuario.offlineOnly === true;
    if (typeof OfflineOps !== 'undefined') OfflineOps.ativarContexto(usuario, local);
    document.body.classList.toggle('smuploc-demo-session', !!local);
    const papel = local ? 'cliente' : ({ admin: 'admin', technician: 'tecnico', client: 'cliente' }[usuario.role] || 'cliente');
    if (window.State) State.setPerfil(papel);
    document.getElementById('auth-gate').hidden = true;
    document.body.classList.remove('auth-locked');
    // A câmera só é solicitada depois que o usuário entra no SMUPLOC.
    if (typeof CameraAccessModule !== 'undefined') CameraAccessModule.mostrar();
    document.getElementById('auth-session-label').textContent = local
      ? 'Modo demonstração'
      : (this.offlineOnly ? 'Sessão offline limitada · ' : '') + (usuario.name || usuario.username || usuario.email || 'Usuário');
    // A sessão local de demonstração não precisa de uma barra flutuante com botão Sair.
    // O controle de saída continua disponível para sessões autenticadas reais.
    document.getElementById('auth-session-actions').hidden = !!local;
    const selector = document.getElementById('perfil-select');
    if (selector) selector.disabled = true;
  },
  sair() {
    if (typeof OfflineOps !== 'undefined') OfflineOps.bloquear();
    this.offlineOnly = false;
    try {
      sessionStorage.removeItem('smuploc_api_token');
      sessionStorage.removeItem('smuploc_offline_session');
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
