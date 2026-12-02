const PWAModule = {
  deferredPrompt: null,
  async init() {
    this.atualizarStatus();
    window.addEventListener("online", () => this.atualizarStatus());
    window.addEventListener("offline", () => this.atualizarStatus());
    window.addEventListener("beforeinstallprompt", event => {
      event.preventDefault();
      this.deferredPrompt = event;
      const button = document.getElementById("pwa-install-button");
      if (button) button.hidden = false;
    });
    window.addEventListener("appinstalled", () => {
      this.deferredPrompt = null;
      const button = document.getElementById("pwa-install-button");
      if (button) button.hidden = true;
      this.setStatus("SMUPLOC instalado neste dispositivo.");
    });
    document.getElementById("pwa-install-button")?.addEventListener("click", () => this.instalar());
    document.getElementById("pwa-cache-externals-button")?.addEventListener("click", () => this.prepararRecursosExternos());
    navigator.serviceWorker?.addEventListener("message", event => {
      if (event.data && event.data.type === "EXTERNAL_CACHE_COMPLETE") {
        this.setStatus("Recursos de câmera/QR preparados: " + event.data.saved + " armazenado(s), " + event.data.failed + " indisponível(is).");
      }
    });
    if ("serviceWorker" in navigator && window.isSecureContext) {
      try {
        const registration = await navigator.serviceWorker.register(
          new URL("service-worker.js", document.baseURI),
          { scope: new URL("./", document.baseURI).pathname }
        );
        this.registration = registration;
        const preload = document.getElementById("pwa-cache-externals-button");
        if (preload) preload.disabled = false;
        registration.addEventListener("updatefound", () => this.setStatus("Atualização do SMUPLOC encontrada. Ela será aplicada após o ciclo seguro do navegador."));
      } catch (error) {
        this.setStatus("Não foi possível ativar o modo offline: " + (error.message || "falha ao registrar o service worker."));
      }
    } else {
      this.setStatus("Modo instalável/offline exige HTTPS ou localhost e suporte a Service Worker.");
    }
  },
  atualizarStatus() {
    const label = navigator.onLine ? "Conexão disponível" : "Sem internet · modo local";
    this.setStatus(label);
    const mini = document.getElementById("pwa-mini-status");
    if (mini) mini.textContent = navigator.onLine ? "ONLINE" : "OFFLINE";
  },
  async prepararRecursosExternos() {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    const button = document.getElementById("pwa-cache-externals-button");
    if (button) button.disabled = true;
    try {
      const registration = this.registration || await navigator.serviceWorker.ready;
      const worker = registration.active || navigator.serviceWorker.controller;
      if (!worker) throw new Error("Service Worker ainda não está ativo. Reabra o SMUPLOC e tente novamente.");
      worker.postMessage({ type: "CACHE_EXTERNAL_RESOURCES" });
      this.setStatus("Baixando e guardando bibliotecas de câmera e QR para uso offline…");
    } catch (error) {
      this.setStatus(error.message || "Não foi possível preparar as bibliotecas externas.");
    } finally {
      if (button) button.disabled = false;
    }
  },
  setStatus(message) {
    const element = document.getElementById("pwa-status");
    if (element) element.textContent = message;
  },
  async instalar() {
    if (!this.deferredPrompt) return;
    this.deferredPrompt.prompt();
    await this.deferredPrompt.userChoice.catch(() => null);
    this.deferredPrompt = null;
    const button = document.getElementById("pwa-install-button");
    if (button) button.hidden = true;
  }
};
document.addEventListener("DOMContentLoaded", () => PWAModule.init());
