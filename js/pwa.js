const PwaStatus = {
  async init() {
    const status = document.getElementById("pwa-status");
    const updateStatus = () => {
      status.textContent = navigator.onLine
        ? "Dados ficticios neste dispositivo"
        : "Sem internet · dados locais";
    };
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);

    if (!("serviceWorker" in navigator) || !window.isSecureContext) {
      status.textContent = "Dados locais · PWA requer HTTPS ou localhost";
      return;
    }

    try {
      await navigator.serviceWorker.register(new URL("service-worker.js", document.baseURI), {
        scope: new URL("./", document.baseURI).pathname
      });
      updateStatus();
    } catch (error) {
      status.textContent = "PWA offline indisponivel: " + error.message;
    }
  }
};

document.addEventListener("DOMContentLoaded", () => PwaStatus.init());
