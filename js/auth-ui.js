/**
 * A autenticação real começa no canal oficial da SMUP.
 * Esta interface só valida uma sessão existente ou abre a demonstração local.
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
  init() {
    const gate = document.getElementById('auth-gate');
    if (!gate) return;
    const config = window.SMUPLOC_CONFIG || {};
    const api = String(config.apiBaseUrl || '').trim();
    const status = document.getElementById('auth-api-status');
    const localDemo = document.getElementById('auth-local-demo');
    const demoNote = document.getElementById('auth-demo-note');
    const providerNote = document.getElementById('auth-provider-note');
    const eyebrow = document.getElementById('auth-eyebrow');
    const title = document.getElementById('auth-title');
    const intro = document.getElementById('auth-intro');
    const footerLabel = document.getElementById('auth-footer-label');
    if (status) status.textContent = api ? 'API configurada · acesso SMUP pendente' : 'Demonstração temporária · sem API';
    if (localDemo) localDemo.hidden = !!api;
    if (demoNote) demoNote.hidden = !!api;
    if (providerNote) providerNote.hidden = !api;
    if (eyebrow) eyebrow.textContent = api ? 'ACESSO INSTITUCIONAL' : 'MODO DEMONSTRAÇÃO';
    if (title) title.textContent = api ? 'Acesso pela SMUP' : 'Conheça o SMUPLOC';
    if (intro) intro.textContent = api
      ? 'A autenticação será iniciada pelo aplicativo SMUP ou pelo bot oficial, conforme o fluxo definido pela SMUP.'
      : 'Explore a interface em modo demonstração, sem criar uma conta.';
    if (footerLabel) footerLabel.textContent = api ? 'SMUPLOC · Integração pendente' : 'SMUPLOC · Demonstração pública';
    localDemo?.addEventListener('click', () => this.entrarLocal());
    document.getElementById('auth-logout')?.addEventListener('click', () => this.sair());
    this.mensagem('');
    if (!api) {
      this.entrarLocal();
      return;
    }

    gate.hidden = false;
    document.body.classList.add('auth-locked');
    window.addEventListener("online", () => {
      if (this.offlineOnly && this.tokenPresente()) this.restaurarSessao(api);
    });
    if (this.tokenPresente()) this.restaurarSessao(api);
  },
  tokenPresente() { try { return !!sessionStorage.getItem('smuploc_api_token'); } catch (_) { return false; } },
  async restaurarSessao(api) {
    try {
      const token = sessionStorage.getItem('smuploc_api_token');
      const response = await fetch(api.replace(/\/+$/, '') + '/api/me', { headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        this.sair();
        this.mensagem('Sessão expirada ou revogada. Inicie novamente pelo canal oficial da SMUP.', true);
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
  entrarLocal() {
    if (String((window.SMUPLOC_CONFIG || {}).apiBaseUrl || '').trim()) {
      return this.mensagem('A demonstração fica indisponível enquanto a API estiver configurada.', true);
    }
    this.modoLocal = true;
    this.ativarSessao({ name: 'Demonstração sem login', role: 'client' }, true);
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
    if (!local && typeof CameraAccessModule !== 'undefined') CameraAccessModule.mostrar();
    document.getElementById('auth-session-label').textContent = local
      ? 'Modo demonstração'
      : (this.offlineOnly ? 'Sessão offline limitada · ' : '') + (usuario.name || usuario.username || usuario.email || 'Usuário');
    // A sessão local de demonstração não precisa de uma barra flutuante com botão Sair.
    // O controle de saída continua disponível para sessões autenticadas reais.
    document.getElementById('auth-session-actions').hidden = !!local;
    const accessStatus = document.getElementById('perfil-acoes');
    if (accessStatus) accessStatus.textContent = local
      ? 'Demonstração local · dados salvos neste dispositivo'
      : 'Acesso controlado pela conta autenticada';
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
    this.mensagem('');
  }
};
document.addEventListener('DOMContentLoaded', () => AuthUI.init());
